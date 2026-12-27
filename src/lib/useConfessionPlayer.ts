import { useEffect, useRef, useState } from 'react';
import { unlockAudioElement, isUnlockClip } from './audioUnlock';
import { backgroundPlayer, buildMixMp3, downloadBlob, loadMixSettings, saveMixSettings, safeFileName, MixSettings } from './audioMix';
import { asVoiceStyle, VoiceStyle } from './voiceStyle';
import { addActivity } from './activity';
import { addSaidToday, Confession, confessionName, getSaidToday } from './confessionsStore';

/** speaking = the voice; waiting = the quiet between repeats (or the listener's turn). */
export type Phase = 'idle' | 'loading' | 'speaking' | 'waiting';
export type Problem = 'no-voice' | 'failed' | 'download' | null;

export const MAX_REPEATS = 100;

// Spoken audio per voice, style and text, so a confession is generated once and then repeated locally.
const audioCache = new Map<string, string>();

function getVoice() {
  const provider = (import.meta.env.DEV && localStorage.getItem('faithcom-dev-provider')) || 'fish';
  return provider === 'fish'
    ? { provider, voiceId: localStorage.getItem('faithcom-fish-voice-id'), endpoint: '/api/voice/generate-fish' }
    : { provider, voiceId: localStorage.getItem('faithcom-voice-id'), endpoint: '/api/voice/generate' };
}

const audioKey = (c: Confession, style: VoiceStyle) => {
  const { provider, voiceId } = getVoice();
  return `${provider}|${voiceId}|${style}|${c.text}`;
};

async function getAudio(c: Confession, style: VoiceStyle): Promise<string> {
  const key = audioKey(c, style);
  const saved = audioCache.get(key);
  if (saved) return saved;
  const { voiceId, endpoint } = getVoice();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceId, text: c.text, contentId: c.id, style }),
  });
  if (!res.ok) throw new Error('Failed to generate TTS');
  const src = (await res.json()).audioBase64 as string;
  audioCache.set(key, src);
  return src;
}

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
  const [progress, setProgress] = useState(0); // 0..1 through the current repeat
  const [done, setDone] = useState(0);
  const [saidToday, setSaidToday] = useState(getSaidToday);

  const [repeatCount, setRepeats] = useStored('faithcom-confession-repeats', 3, (r) => Number(r) || 3);
  const [untilStopped, setUntilStopped] = useState(false);
  const [pauseSeconds, setPauseSeconds] = useStored('faithcom-confession-pause', 1.5, Number);
  const [myTurn, setMyTurn] = useStored('faithcom-confession-my-turn', false, (r) => r === 'true');
  const [speed, setSpeed] = useStored('faithcom-playback-speed', 1, (r) => Number(r) || 1);
  const [style, setStyleValue] = useStored<VoiceStyle>('faithcom-confession-style', 'meditative', asVoiceStyle);
  const [mix, setMix] = useState<MixSettings>(loadMixSettings);
  const [sleepSeconds, setSleepSeconds] = useState<number | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const playing = phase === 'speaking' || phase === 'waiting';

  // Timers and audio events read the latest settings from here.
  const now = useRef({ repeatCount, untilStopped, pauseSeconds, myTurn, speed, active });
  now.current = { repeatCount, untilStopped, pauseSeconds, myTurn, speed, active };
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

  /** Speak a confession from the start. Must run inside a tap for iOS audio rules. */
  const start = async (c: Confession, withStyle: VoiceStyle = style) => {
    pause();
    const generation = generationRef.current;
    setActive(c);
    setDoneBoth(0);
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
      const src = await getAudio(c, withStyle);
      const audio = audioRef.current;
      if (generation !== generationRef.current || !audio) return; // something else was chosen meanwhile
      audio.src = src;
      loadedRef.current = audioKey(c, withStyle);
      await say();
    } catch (e) {
      if (generation !== generationRef.current) return;
      console.error(e);
      setPhase('idle');
      setProblem('failed');
    }
  };

  const toggle = () => {
    if (!active) return;
    if (playing || phase === 'loading') return pause();
    if (loadedRef.current !== audioKey(active, style)) return void start(active);
    setProblem(null);
    backgroundPlayer.unlock();
    if (!untilStopped && doneRef.current >= repeatCount) setDoneBoth(0); // finished: a fresh round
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
    if (active && (playing || phase === 'loading')) start(active, next); // hear the new style right away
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
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (!again) return setPhase('idle');
      setProgress(0);
      audio.currentTime = 0;
      say();
    }, quiet * 1000);
  };

  const download = async () => {
    if (!active || downloadStatus !== null) return;
    if (!getVoice().voiceId) return setProblem('no-voice');
    setProblem(null);
    try {
      setDownloadStatus('Preparing');
      const src = await getAudio(active, style);
      const gap = myTurn ? (await lengthOf(src)) + 1 : pauseSeconds;
      const blob = await buildMixMp3(new Array(repeatCount).fill(src), gap, mix, (p) => setDownloadStatus(`${Math.round(p * 100)}%`));
      downloadBlob(blob, `${safeFileName(confessionName(active))}-x${repeatCount}.mp3`);
    } catch (e) {
      console.error(e);
      setProblem('download');
    } finally {
      setDownloadStatus(null);
    }
  };

  return {
    audioProps: { ref: audioRef, onTimeUpdate, onEnded },
    active, phase, playing, problem, progress, done, saidToday,
    open, start, toggle, stop, download, downloadStatus,
    repeatCount, setRepeatCount, untilStopped, setUntilStopped,
    pauseSeconds, setPauseSeconds, myTurn, setMyTurn,
    speed, setSpeed, style, setStyle, mix, setMix, sleepSeconds, setSleepSeconds,
  };
}

export type ConfessionPlayerState = ReturnType<typeof useConfessionPlayer>;
