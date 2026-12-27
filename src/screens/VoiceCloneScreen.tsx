import { useState, useRef, useEffect } from 'react';
import { X, Mic, Square, Loader2, Check, RotateCcw, Play, Pause, Lock, ChevronRight, ChevronLeft } from 'lucide-react';
import { ScreenType } from '../types';
import { cleanVoice } from '../lib/cleanVoice';
import { encodeWav } from '../lib/wav';
import { apiUrl } from '../lib/api';

interface VoiceCloneScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const PASSAGES = [
  {
    "title": "Passage 1: Psalm 23:1-3",
    "text": "The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul."
  },
  {
    "title": "Passage 2: Matthew 11:28-29",
    "text": "Come to me, all you who are weary and burdened, and I will give you rest. Take my yoke upon you and learn from me, for I am gentle and humble in heart."
  }
];

const QUIET_RMS = 0.01; // below this the microphone is effectively hearing nothing
const BAR_SHAPE = [0.45, 0.8, 1, 0.7, 0.45];
const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Decode whatever the browser recorded, clean it, and re-encode it as mono WAV, which Fish Audio accepts. */
async function tidyRecording(blob: Blob): Promise<{ blob: Blob; knocks: number }> {
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    const mono = new Float32Array(audio.length);
    for (let ch = 0; ch < audio.numberOfChannels; ch++) {
      const data = audio.getChannelData(ch);
      for (let i = 0; i < mono.length; i++) mono[i] += data[i] / audio.numberOfChannels;
    }
    const { samples, knocks } = cleanVoice(mono, audio.sampleRate);
    return { blob: new Blob([encodeWav([samples], audio.sampleRate)], { type: 'audio/wav' }), knocks };
  } finally {
    ctx.close();
  }
}

export function VoiceCloneScreen({ onNavigate }: VoiceCloneScreenProps) {
  const [currentPassage, setCurrentPassage] = useState(0);
  const [recordings, setRecordings] = useState<(Blob | null)[]>(Array(PASSAGES.length).fill(null));
  
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Dev-only toggle for testing providers. Production builds always use Fish Audio.
  const [provider, setProvider] = useState(
    import.meta.env.DEV ? localStorage.getItem('faithcom-dev-provider') || 'fish' : 'fish'
  );
  const toggleProvider = () => {
    const next = provider === 'elevenlabs' ? 'fish' : 'elevenlabs';
    setProvider(next);
    localStorage.setItem('faithcom-dev-provider', next);
  };
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const currentRecording = recordings[currentPassage];

  // What the microphone is hearing right now, so the user can see that it works.
  const [level, setLevel] = useState(0); // 0..1
  const [seconds, setSeconds] = useState(0);
  const [heardVoice, setHeardVoice] = useState(true);
  const [micName, setMicName] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isTidying, setIsTidying] = useState(false);
  const [knocks, setKnocks] = useState<number[]>(Array(PASSAGES.length).fill(0)); // taken out of each recording
  const stopMeterRef = useRef<(() => boolean) | null>(null); // returns whether a voice was heard
  const discardRef = useRef(false); // reset pressed while recording
  const playWhenReadyRef = useRef(false); // play pressed while recording
  const leftScreenRef = useRef(false);

  const startMeter = (stream: MediaStream) => {
    const startedAt = Date.now();
    let ctx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    try {
      ctx = new AudioContext();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(analyser);
      ctx.resume().catch(() => {});
    } catch (e) {
      console.warn('Microphone level meter unavailable:', e); // recording still works without it
      analyser = null;
    }
    const samples = new Float32Array(2048);
    let heard = false;
    // Only judge silence once the meter has really been listening: on a busy device it can start late.
    const listenedFor = () => (ctx && analyser ? ctx.currentTime : 0);
    setHeardVoice(true);
    const timer = setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      setSeconds(elapsed);
      if (!analyser) return;
      analyser.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
      setLevel(Math.min(1, rms * 8));
      if (rms > QUIET_RMS) heard = true;
      setHeardVoice(heard || listenedFor() < 3);
    }, 80);
    stopMeterRef.current = () => {
      clearInterval(timer);
      heard = heard || listenedFor() < 1;
      ctx?.close().catch(() => {});
      setLevel(0);
      setHeardVoice(heard);
      stopMeterRef.current = null;
      return heard;
    };
  };

  // Leaving the screen must always switch the microphone off.
  useEffect(() => {
    leftScreenRef.current = false;
    return () => {
      leftScreenRef.current = true;
      discardRef.current = true;
      stopMeterRef.current?.();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      recorder?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // One preview player at a time: the play button toggles play/pause instead of
  // starting another overlapping copy on every press.
  const previewRef = useRef<HTMLAudioElement | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  // Stop the preview when the recording changes (new take, reset, other passage) or on leaving.
  useEffect(() => {
    if (currentRecording && playWhenReadyRef.current) {
      playWhenReadyRef.current = false;
      togglePreview();
    }
    return () => {
      const audio = previewRef.current;
      if (audio) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
        previewRef.current = null;
      }
      setIsPreviewing(false);
    };
  }, [currentRecording]);

  const togglePreview = () => {
    if (isRecording && !currentRecording) {
      // Pressed while still recording: finish the recording, then play it.
      playWhenReadyRef.current = true;
      stopRecording();
      return;
    }
    if (!currentRecording) return;
    let audio = previewRef.current;
    if (!audio) {
      audio = new Audio(URL.createObjectURL(currentRecording));
      audio.onended = () => setIsPreviewing(false);
      audio.onpause = () => setIsPreviewing(false);
      audio.onplay = () => setIsPreviewing(true);
      previewRef.current = audio;
    }
    if (audio.paused) {
      audio.play().catch((e) => {
        setIsPreviewing(false);
        if (e?.name === 'AbortError') return; // paused again before it started
        console.error('Could not play the recording:', e);
        setMessage('Could not play this recording. Press reset and record again.');
      });
    } else {
      audio.pause();
    }
  };

  const startRecording = async () => {
    if (isStarting) return;
    setMessage(null);
    setIsStarting(true);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (leftScreenRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const micStream = stream;
      const mediaRecorder = new MediaRecorder(micStream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      discardRef.current = false;
      playWhenReadyRef.current = false;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      // Runs on the stop button, and also if the microphone is unplugged or turned off.
      mediaRecorder.onstop = async () => {
        micStream.getTracks().forEach((track) => track.stop());
        const heard = stopMeterRef.current?.() ?? true;
        setIsRecording(false);
        if (discardRef.current) return;
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        if (audioBlob.size === 0) {
          playWhenReadyRef.current = false;
          setMessage('Nothing was recorded. Check your microphone and try again.');
          return;
        }
        // Clean it now rather than when sending, so that Play lets you hear exactly what will be copied
        let recording: Blob;
        let removed = 0;
        setIsTidying(true);
        try {
          ({ blob: recording, knocks: removed } = await tidyRecording(audioBlob));
        } catch (e) {
          console.error('Could not read the recording:', e);
          playWhenReadyRef.current = false;
          if (!leftScreenRef.current) setMessage('Could not read this recording. Please record it again.');
          return;
        } finally {
          setIsTidying(false);
        }
        if (discardRef.current) return;
        setKnocks((prev) => prev.map((k, i) => (i === currentPassage ? removed : k)));
        if (!heard) setMessage('This recording sounds silent. Check your microphone, then press reset and try again.');
        setRecordings(prev => {
          const next = [...prev];
          next[currentPassage] = recording;
          return next;
        });
      };

      mediaRecorder.start();
      setMicName(micStream.getAudioTracks()[0]?.label ?? '');
      setSeconds(0);
      setIsRecording(true);
      startMeter(micStream);

      setRecordings(prev => {
        const next = [...prev];
        next[currentPassage] = null;
        return next;
      });
    } catch (error: any) {
      console.error('Error accessing microphone:', error);
      stream?.getTracks().forEach((track) => track.stop());
      setMessage(
        error?.name === 'NotAllowedError'
          ? 'The microphone is blocked. Allow it from the icon beside the web address, then try again.'
          : error?.name === 'NotFoundError'
            ? 'No microphone was found. Connect one and try again.'
            : 'Could not start the microphone. Close other apps that use it and try again.'
      );
    } finally {
      setIsStarting(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop(); // the rest happens in onstop
  };

  const resetRecording = () => {
    setMessage(null);
    if (isRecording) {
      discardRef.current = true;
      stopRecording();
    }
    setSeconds(0);
    setRecordings(prev => {
      const next = [...prev];
      next[currentPassage] = null;
      return next;
    });
  };

  const status = message
    ? message
    : isStarting
      ? 'Allow the microphone if your browser asks…'
      : isRecording
        ? heardVoice
          ? 'Recording. Press the red square when you finish.'
          : "We can't hear you. Speak louder or check your microphone."
        : isTidying
          ? 'Cleaning your recording…'
          : currentRecording
          ? knocks[currentPassage] > 0
            ? `We removed ${knocks[currentPassage]} ${knocks[currentPassage] === 1 ? 'knock' : 'knocks'}. Press play to check. If you still hear any, reset and try again.`
            : 'Recorded. Press play to listen, or reset to try again.'
          : 'Press the microphone to start recording.';
  const statusIsProblem = !!message || (isRecording && !heardVoice);
  const allRecorded = recordings.every(r => r !== null);

  const uploadVoice = async () => {
    if (!allRecorded) return;

    setIsUploading(true);
    const formData = new FormData();
    
    try {
      for (const [index, blob] of recordings.entries()) {
        if (!blob) continue;
        formData.append('audios', blob, `voice_sample_${index}.wav`);
      }

      const endpoint = provider === 'fish' ? '/api/voice/clone-fish' : '/api/voice/clone';
      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let errMsg = 'Failed to upload voice';
        try {
           const errData = await response.json();
           if (errData.error) errMsg = errData.error;
        } catch (e) {}
        throw new Error(errMsg);
      }

      const data = await response.json();
      if (data.voice_id) {
        if (provider === 'fish') {
          localStorage.setItem('faithcom-fish-voice-id', data.voice_id);
        } else {
          localStorage.setItem('faithcom-voice-id', data.voice_id);
        }
        setUploadSuccess(true);
        setTimeout(() => {
          onNavigate('home');
        }, 1500);
      }
    } catch (error: any) {
      console.error('Error uploading voice:', error);
      alert(error.message || 'Failed to clone voice. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const nextPassage = () => {
    if (currentPassage < PASSAGES.length - 1) {
      setMessage(null);
      setCurrentPassage(c => c + 1);
    }
  };

  const prevPassage = () => {
    if (currentPassage > 0) {
      setMessage(null);
      setCurrentPassage(c => c - 1);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col">
      <header className="flex justify-between items-center p-6 relative">
        <button onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:text-white z-10">
          <X className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold absolute left-0 right-0 text-center">Faithcom</h1>
        {import.meta.env.DEV ? (
          <button
            type="button"
            onClick={toggleProvider}
            className="text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-white px-2 py-1 rounded z-10"
          >
            {provider === 'fish' ? 'Fish Audio' : 'ElevenLabs'}
          </button>
        ) : (
          <span className="w-6 h-6" aria-hidden="true" />
        )}
      </header>
      <main className="flex-1 px-6 flex flex-col items-center pb-8 overflow-y-auto">
        <h2 className="text-4xl font-serif text-brand-light-text dark:text-white text-center leading-tight mb-4 mt-2">
          Your Voice,<br />Immortalized
        </h2>
        <p className="text-brand-text-muted text-center text-sm mb-8 max-w-sm">
          Read two short passages aloud. It takes about 30 seconds. Read slowly and calmly in a quiet place, pausing between phrases, the way you want to hear scripture read. Keep your phone or laptop still and your hands off the table: your reading voice copies every sound it hears.
        </p>
        
        {/* Progress indicator */}
        <div className="flex gap-2 mb-6">
          {PASSAGES.map((_, idx) => (
            <div key={idx} className={`h-1 w-12 rounded-full transition-colors ${idx === currentPassage ? 'bg-brand-gold' : recordings[idx] ? 'bg-brand-gold/40' : 'bg-slate-200 dark:bg-slate-800'}`}></div>
          ))}
        </div>

        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 p-8 rounded-3xl flex flex-col items-center relative overflow-hidden mb-6">
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-32 h-32 bg-brand-gold/10 blur-[40px] rounded-full pointer-events-none"></div>
          
          <div className="w-full flex items-center justify-between mb-6">
            <button 
              onClick={prevPassage} 
              disabled={currentPassage === 0 || isRecording || isStarting || isTidying} 
              className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30 transition-colors p-1"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <p className="text-xs font-bold tracking-widest uppercase text-brand-gold">{PASSAGES[currentPassage].title}</p>
            <button 
              onClick={nextPassage} 
              disabled={currentPassage === PASSAGES.length - 1 || isRecording || isStarting || isTidying} 
              className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30 transition-colors p-1"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          
          <p className="text-lg font-serif italic text-brand-light-text dark:text-white text-center leading-relaxed mb-10 min-h-[120px] flex items-center justify-center">
            "{PASSAGES[currentPassage].text}"
          </p>
          
          {/* These bars follow the microphone: flat means it hears nothing */}
          <div className={`flex items-center gap-1 mb-3 h-8 ${isRecording ? '' : 'opacity-50'}`} aria-hidden="true">
            {BAR_SHAPE.map((shape, i) => (
              <div
                key={i}
                className="w-1 bg-brand-gold rounded-full transition-[height] duration-75"
                style={{ height: `${isRecording ? 4 + 28 * shape * level : 6}px` }}
              ></div>
            ))}
          </div>
          <p className="text-sm font-medium text-brand-light-text dark:text-white tabular-nums h-5" data-testid="record-time">
            {isRecording ? formatTime(seconds) : ''}
          </p>
          <p role="status" className={`text-sm text-center mb-1 ${statusIsProblem ? 'text-red-600 dark:text-red-400' : 'text-brand-text-muted'}`}>
            {status}
          </p>
          <p className="text-xs text-brand-text-muted text-center mb-6 min-h-4">
            {isRecording && micName ? `Using: ${micName}` : ''}
          </p>
          <div className="flex items-center gap-6">
            <button 
              onClick={resetRecording}
              disabled={!isRecording && !currentRecording}
              aria-label="Reset recording"
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-text-muted hover:text-brand-light-text dark:hover:text-white hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            
            <button 
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!!currentRecording || isStarting || isTidying}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              className={`w-20 h-20 rounded-full border ${isRecording ? 'border-red-500/50' : 'border-slate-600'} flex items-center justify-center relative group disabled:opacity-50`}
            >
              {isRecording && <div className="absolute inset-0 rounded-full border border-red-500/20 scale-110 animate-pulse"></div>}
              <div className="w-16 h-16 rounded-full border border-slate-500 flex items-center justify-center">
                {isRecording ? (
                  <div className="w-6 h-6 rounded-sm bg-[#e88989] group-hover:bg-red-400 transition-colors flex items-center justify-center">
                    <Square className="w-3 h-3 text-brand-light-text dark:text-white fill-current" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-slate-200 dark:group-hover:bg-slate-700 transition-colors flex items-center justify-center">
                    <Mic className="w-5 h-5 text-brand-light-text dark:text-white" />
                  </div>
                )}
              </div>
            </button>

            <button 
              onClick={togglePreview}
              disabled={!isRecording && !currentRecording}
              aria-label={isPreviewing ? 'Pause recording' : 'Play recording'}
              className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-text-muted hover:text-brand-light-text dark:hover:text-white hover:border-slate-500 transition-colors disabled:opacity-50"
            >
              {isPreviewing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-1" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md flex items-center gap-3 bg-brand-light-surface dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 p-4 rounded-xl mb-6">
          <Lock className="text-brand-text-muted w-4 h-4 flex-shrink-0" />
          <p className="text-xs text-brand-text-muted leading-relaxed">
            Your voice data is securely encrypted and used only to create your private reading voice.
          </p>
        </div>

        {currentPassage < PASSAGES.length - 1 ? (
           <button 
             onClick={nextPassage}
             disabled={!currentRecording || isRecording}
             className="w-full max-w-md bg-brand-light-surface dark:bg-slate-800 border border-brand-gold text-brand-gold font-medium py-4 rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
           >
             Next Passage <ChevronRight className="w-5 h-5" />
           </button>
        ) : (
          <button 
            onClick={uploadVoice}
            disabled={!allRecorded || isUploading || uploadSuccess}
            className="w-full max-w-md bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-4 rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:hover:bg-brand-gold"
          >
            {isUploading ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Cloning Voice...</>
            ) : uploadSuccess ? (
              <><Check className="w-5 h-5" /> Voice Cloned!</>
            ) : (
              'Submit & Clone My Voice'
            )}
          </button>
        )}
      </main>
    </div>
  );
}
