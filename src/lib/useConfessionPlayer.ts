import { problemText } from './api';
import { useEffect, useRef, useState } from 'react';
import { unlockAudioElement, isUnlockClip } from './audioUnlock';
import { backgroundPlayer, buildMixMp3, downloadBlob, loadMixSettings, saveMixSettings, safeFileName, MixSettings } from './audioMix';
import { asVoiceStyle, buildUpDelivery, Delivery, VoiceStyle } from './voiceStyle';
import { addActivity } from './activity';
import { getVoiceAudio } from './offline';
import { addSaidToday, Confession, confessionName, getSaidToday } from './confessionsStore';

/** speaking = the voice; waiting = the quiet between repeats (or the listener's turn). */
export type Phase = 'idle' | 'loading' | 'speaking' | 'waiting';
export type Problem = 'no-voice' | 'failed' | 'download' | null;

export const MAX_REPEATS = 100;

// Spoken audio per voice, style and text, so a confession is generated once and then repeated locally.
// Holding the request itself means two askers share one.
const audioCache = new Map<string, Promise<string>>();

function getVoice() {
  const provider = (import.meta.env.DEV && localStorage.getItem('faithcom-dev-provider')) || 'fish';
  return provider === 'fish'
    ? { provider, voiceId: localStorage.getItem('faithcom-fish-voice-id'), endpoint: '/api/voice/generate-fish' }
    : { provider, voiceId: localStorage.getItem('faithcom-voice-id'), endpoint: '/api/voice/generate' };
}

const audioKey = (c: Confession, style: Delivery) => {
  const { provider, voiceId } = getVoice();
  return `${provider}|${voiceId}|${style}|${c.text}`;
};

function getAudio(c: Confession, style: Delivery): Promise<string> {
  const key = audioKey(c, style);
  const saved = audioCache.get(key);
  if (saved) return saved;
  const request = generate(c, style);
  request.catch(() => audioCache.delete(key)); // let a later attempt try again
  audioCache.set(key, request);
  return request;
}

function generate(c: Confession, style: Delivery): Promise<string> {
  const { voiceId, endpoint } = getVoice();
  return getVoiceAudio({ endpoint, voiceId, text: c.text, contentId: c.id, style });
}

/** After the saved recordings are deleted, so that the next play saves again. */
export const forgetConfessionAudio = () => audioCache.clear();

const lengthOf = (src: string) =>
  new Promise<number>((resolve, reject) => {
    const audio = new Audio();
    audio.onloadedmetadata = () => resolve(audio.duration);
    audio.onerror = () => reject(new Error('Could not read the audio length'));
    audio.src = src;
  });

function useStored<T>(key: string, fallback: T, parse: (raw: string) => T) {
  const [value, setValue] = useState<T>(() => {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : parse(raw);
  });
  useEffect(() => localStorage.setItem(key, String(value)), [key, value]);
  return [value, setValue] as const;
}

export function useConfessionPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [active, setActive] = useState<Confession | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [problem, setProblem] = useState<Problem>(null);
  const [reason, setReason] = useState(''); // what went wrong, when the voice server could tell
  const [progress, setProgress] = useState(0); // 0..1 through the current repeat
  const [done, setDone] = useState(0);
  const [saidToday, setSaidToday] = useState(getSaidToday);

  const [repeatCount, setRepeats] = useStored('faithcom-confession-repeats', 3, (r) => Number(r) || 3);
  const [untilStopped, setUntilStopped] = useState(false);
  const [pauseSeconds, setPauseSeconds] = useStored('faithcom-confession-pause', 1.5, Number);
  const [myTurn, setMyTurn] = useStored('faithcom-confession-my-turn', false, (r) => r === 'true');
  const [buildUp, setBuildUp] = useStored('faithcom-confession-build-up', false, (r) => r === 'true');
  const [speed, setSpeed] = useStored('faithcom-playback-speed', 1, (r) => Number(r) || 1);
  const [style, setStyleValue] = useStored<VoiceStyle>('faithcom-confession-style', 'meditative', asVoiceStyle);
  const [mix, setMix] = useState<MixSettings>(loadMixSettings);
  const [sleepSeconds, setSleepSeconds] = useState<number | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const playing = phase === 'speaking' || phase === 'waiting';

  // Timers and audio events read the latest settings from here.
  const now = useRef({ repeatCount, untilStopped, pauseSeconds, myTurn, speed, active, style, buildUp });
  now.current = { repeatCount, untilStopped, pauseSeconds, myTurn, speed, active, style, buildUp };

  /** How the repeat after `done` of them should be said. */
  const deliveryAt = (done: number): Delivery => {
    const s = now.current;
    return s.buildUp ? buildUpDelivery(done, s.untilStopped ? null : s.repeatCount) : s.style;
  };
  const doneRef = useRef(0);
  const generationRef = useRef(0); // only the latest request may start playing
  const loadedRef = useRef<string | null>(null); // which recording the <audio> element holds
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setDoneBoth = (n: number) => {
    doneRef.current = n;
    setDone(n);
  };
  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  useEffect(() => {
    saveMixSettings(mix);
    backgroundPlayer.update(mix, playing); // keeps going through repeats and pauses
  }, [mix, playing]);

  useEffect(() => backgroundPlayer.setVoiceVolume(audioRef.current, mix.voiceVolume), [mix.voiceVolume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => () => {
    generationRef.current++;
    clearTimer();
    backgroundPlayer.stop();
  }, []);

  const pause = () => {
    generationRef.current++;
    clearTimer();
    audioRef.current?.pause();
    setPhase('idle');
  };

  const counting = playing && sleepSeconds !== null;
  useEffect(() => {
    if (!counting) return;
    const interval = setInterval(() => setSleepSeconds((s) => (s === null ? null : s - 1)), 1000);
    return () => clearInterval(interval);
  }, [counting]);
  useEffect(() => {
    if (sleepSeconds !== null && sleepSeconds <= 0) {
      pause();
      setSleepSeconds(null);
    }
  }, [sleepSeconds]);

  const say = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    const generation = generationRef.current;
    audio.playbackRate = now.current.speed;
    setPhase('speaking');
    try {
      await audio.play();
    } catch (e: any) {
      if (generation !== generationRef.current || e?.name === 'AbortError') return;
      setPhase('idle');
      if (e?.name !== 'NotAllowedError') setProblem('failed'); // not allowed: one more tap on play starts it
    }
  };

  /** Show a confession without speaking it. */
  const open = (c: Confession) => {
    if (c.id === active?.id && c.text === active.text) return;
    pause();
    setActive(c);
    setDoneBoth(0);
    setProgress(0);
    setProblem(null);
  };

  /** Speak a confession, from its first repeat unless some are `done`. Must run inside a tap for iOS audio rules. */
  const start = async (c: Confession, done = 0, delivery = deliveryAt(done)) => {
    pause();
    const generation = generationRef.current;
    setActive(c);
    setDoneBoth(done);
    setProgress(0);
    setProblem(null);
    if (!getVoice().voiceId) {
      setProblem('no-voice');
      return;
    }
    backgroundPlayer.unlock();
    unlockAudioElement(audioRef.current); // a silent clip inside this tap lets iOS play the real one later
    loadedRef.current = null;
    setPhase('loading');
    try {
      const src = await getAudio(c, delivery);
      const audio = audioRef.current;
      if (generation !== generationRef.current || !audio) return; // something else was chosen meanwhile
      audio.src = src;
      loadedRef.current = audioKey(c, delivery);
      await say();
      if (now.current.buildUp) prepareNext(c, done);
    } catch (e) {
      if (generation !== generationRef.current) return;
      console.error(e);
      setPhase('idle');
      setReason(problemText(e, ''));
      setProblem('failed');
    }
  };

  // Get the next, more intense recording ready while this one is still speaking
  const prepareNext = (c: Confession, done: number) => {
    const s = now.current;
    const ahead = [1, 2, 3].filter((n) => s.untilStopped || done + n < s.repeatCount).map((n) => deliveryAt(done + n));
    const next = ahead.find((x) => x !== deliveryAt(done));
    if (next) getAudio(c, next).catch(() => {}); // a failure only matters if it is still missing when needed
  };

  const toggle = () => {
    if (!active) return;
    if (playing || phase === 'loading') return pause();
    const finished = !untilStopped && doneRef.current >= repeatCount;
    const done = finished ? 0 : doneRef.current; // finished: a fresh round
    if (loadedRef.current !== audioKey(active, deliveryAt(done))) return void start(active, done);
    setProblem(null);
    backgroundPlayer.unlock();
    setDoneBoth(done);
    say();
  };

  const stop = () => {
    pause();
    setActive(null);
    setDoneBoth(0);
    setProgress(0);
    setProblem(null);
  };

  const setStyle = (next: VoiceStyle) => {
    setStyleValue(next);
    setBuildUp(false); // choosing one style means keeping to it
    now.current.style = next;
    now.current.buildUp = false;
    if (active && (playing || phase === 'loading')) start(active); // hear the new style right away
  };

  const setRepeatCount = (n: number) => setRepeats(Math.min(MAX_REPEATS, Math.max(1, Math.round(n) || 1)));

  const onTimeUpdate = () => {
    const audio = audioRef.current;
    if (audio && !isUnlockClip(audio) && audio.duration > 0) setProgress(Math.min(1, audio.currentTime / audio.duration));
  };

  const onEnded = () => {
    const audio = audioRef.current;
    const { active: current, ...s } = now.current;
    if (!audio || !current || isUnlockClip(audio)) return;
    const count = doneRef.current + 1;
    setDoneBoth(count);
    addActivity('confessions'); // before the daily count, which seeds it on first use
    setSaidToday(addSaidToday(current.id));
    const again = s.untilStopped || count < s.repeatCount;
    if (!again && !s.myTurn) {
      setPhase('idle');
      return;
    }
    // "My turn" leaves as long as the voice took, plus a breath, for the listener to say it.
    const quiet = s.myTurn ? audio.duration / s.speed + 1 : s.pauseSeconds;
    setPhase('waiting');
    const generation = generationRef.current;
    timerRef.current = setTimeout(async () => {
      timerRef.current = null;
      if (!again) return setPhase('idle');
      const delivery = deliveryAt(count);
      const key = audioKey(current, delivery);
      if (loadedRef.current !== key) {
        try {
          const src = await getAudio(current, delivery);
          if (generation !== generationRef.current) return; // paused or changed meanwhile
          audio.src = src;
          loadedRef.current = key;
        } catch (e) {
          if (generation !== generationRef.current) return;
          console.error('Carrying on with the recording already loaded', e);
        }
      }
      setProgress(0);
      audio.currentTime = 0;
      say();
      if (now.current.buildUp) prepareNext(current, count);
    }, quiet * 1000);
  };

  const download = async () => {
    if (!active || downloadStatus !== null) return;
    if (!getVoice().voiceId) return setProblem('no-voice');
    setProblem(null);
    try {
      setDownloadStatus('Preparing');
      const sources: string[] = [];
      for (let i = 0; i < repeatCount; i++) sources.push(await getAudio(active, buildUp ? buildUpDelivery(i, repeatCount) : style));
      const gap = myTurn ? Math.max(...(await Promise.all([...new Set(sources)].map(lengthOf)))) / speed + 1 : pauseSeconds;
      const blob = await buildMixMp3(sources, gap, speed, mix, (p) => setDownloadStatus(`${Math.round(p * 100)}%`));
      downloadBlob(blob, `${safeFileName(confessionName(active))}-x${repeatCount}.mp3`);
    } catch (e) {
      console.error(e);
      setReason(problemText(e, ''));
      setProblem('download');
    } finally {
      setDownloadStatus(null);
    }
  };

  return {
    audioProps: { ref: audioRef, onTimeUpdate, onEnded },
    active, phase, playing, problem, reason, progress, done, saidToday,
    open, start, toggle, stop, download, downloadStatus,
    repeatCount, setRepeatCount, untilStopped, setUntilStopped,
    pauseSeconds, setPauseSeconds, myTurn, setMyTurn, buildUp, setBuildUp,
    speed, setSpeed, style, setStyle, mix, setMix, sleepSeconds, setSleepSeconds,
  };
}

export type ConfessionPlayerState = ReturnType<typeof useConfessionPlayer>;
