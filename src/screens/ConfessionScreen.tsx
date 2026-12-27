import { useState, useEffect, useRef } from 'react';
import { Menu, UserCircle, Play, Pause, RotateCcw, RotateCw, Repeat, MoreHorizontal, Moon, X, Volume2, Plus, Loader2, Music, Minus } from 'lucide-react';
import { ScreenType } from '../types';
import { unlockAudioElement, isUnlockClip } from '../lib/audioUnlock';
import { getConfessions, Confession } from '../lib/confessionsStore';
import { backgroundPlayer, buildMixMp3, downloadBlob, loadMixSettings, saveMixSettings, safeFileName, MixSettings } from '../lib/audioMix';
import { MixPanel } from '../components/MixPanel';
import { VoiceControls } from '../components/VoiceControls';
import { asVoiceStyle, VoiceStyle } from '../lib/voiceStyle';

interface ConfessionScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

// Spoken audio per voice + text, so a confession is generated once and then repeated locally.
const confessionAudioCache = new Map<string, string>();
const PAUSE_CHOICES = [0, 1, 1.5, 2, 3, 5];
const MAX_REPEATS = 100;


export function ConfessionScreen({ onNavigate }: ConfessionScreenProps) {
  const [CONFESSIONS, setCONFESSIONS] = useState<Record<string, Confession>>({});
  useEffect(() => {
    setCONFESSIONS(getConfessions());
  }, []);
  
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const [activeConfession, setActiveConfession] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLooping, setIsLooping] = useState(false);
  
  const [isGeneratingTTS, setIsGeneratingTTS] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [totalDuration, setTotalDuration] = useState(0);
  
  // Sleep Timer & Speed State
  const [sleepTimer, setSleepTimer] = useState<number | null>(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(() => {
    const saved = localStorage.getItem('faithcom-playback-speed');
    return saved ? parseFloat(saved) : 1;
  });
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>(() => asVoiceStyle(localStorage.getItem('faithcom-confession-style')));
  const generationRef = useRef(0); // only the latest request may start playing

  // Repeats: say the confession N times (or until stopped when Loop is on), with a pause between
  const [repeatCount, setRepeatCount] = useState<number>(() => Number(localStorage.getItem('faithcom-confession-repeats')) || 3);
  const [pauseSeconds, setPauseSeconds] = useState<number>(() => {
    const saved = localStorage.getItem('faithcom-confession-pause');
    return saved !== null ? Number(saved) : 1.5;
  });
  const [repsDone, setRepsDone] = useState(0);
  const repsDoneRef = useRef(0);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioSrcRef = useRef<string | null>(null); // the active confession's spoken audio

  // Background ambience / music (same mixer and settings as the reading screen)
  const [mixSettings, setMixSettings] = useState<MixSettings>(loadMixSettings);
  const [showMix, setShowMix] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('faithcom-confession-repeats', String(repeatCount));
    localStorage.setItem('faithcom-confession-pause', String(pauseSeconds));
  }, [repeatCount, pauseSeconds]);

  useEffect(() => {
    saveMixSettings(mixSettings);
    backgroundPlayer.update(mixSettings, isPlaying); // keeps looping through repeats and pauses
    if (!isPlaying && pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current); // paused (or sleep timer) during the gap between repeats
      pauseTimerRef.current = null;
    }
  }, [mixSettings, isPlaying]);

  useEffect(() => () => {
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    backgroundPlayer.stop();
  }, []);

  const resetRepeats = () => {
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = null;
    repsDoneRef.current = 0;
    setRepsDone(0);
  };

  // Persist speed
  useEffect(() => {
    localStorage.setItem('faithcom-playback-speed', String(playbackSpeed));
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        // Handle Sleep Timer
        setSleepTimerRemaining((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            setIsPlaying(false);
            if (audioRef.current) audioRef.current.pause();
            setSleepTimer(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, sleepTimer]);

  const handleTimeUpdate = () => {
    if (audioRef.current && !isUnlockClip(audioRef.current)) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleAudioEnded = () => {
    if (isUnlockClip(audioRef.current)) return; // silent iOS unlock clip, not the confession
    const done = repsDoneRef.current + 1;
    repsDoneRef.current = done;
    setRepsDone(done);
    if (audioRef.current && (isLooping || done < repeatCount)) {
      // Say it again after a short pause, reusing the same audio (no new voice generation)
      pauseTimerRef.current = setTimeout(() => {
        pauseTimerRef.current = null;
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = 0;
        audio.play().catch(() => setIsPlaying(false));
      }, pauseSeconds * 1000);
    } else {
      setIsPlaying(false);
      setCurrentTime(totalDuration);
      repsDoneRef.current = 0;
    }
  };

  const handleDownloadMix = async () => {
    const src = audioSrcRef.current;
    if (!src || downloadStatus !== null) return;
    try {
      setDownloadStatus('Mixing…');
      const blob = await buildMixMp3(new Array(repeatCount).fill(src), pauseSeconds, mixSettings, (p) => setDownloadStatus(`Saving MP3 ${Math.round(p * 100)}%`));
      const title = (activeConfession && CONFESSIONS[activeConfession]?.title) || 'confession';
      downloadBlob(blob, `${safeFileName(title)}-x${repeatCount}-mix.mp3`);
    } catch (e) {
      console.error(e);
      alert('Could not prepare the mix. Please try again.');
    } finally {
      setDownloadStatus(null);
    }
  };

  const handleSleepTimerSelect = (minutes: number | null) => {
    setSleepTimer(minutes);
    setSleepTimerRemaining(minutes !== null ? minutes * 60 : null);
  };

  const formatTime = (time: number) => {
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const progressPercent = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  const handlePlay = async (id: string) => {
    if (activeConfession === id) {
      if (isPlaying) {
        setIsPlaying(false);
        if (audioRef.current) audioRef.current.pause();
      } else {
        backgroundPlayer.unlock();
        if (audioRef.current?.ended && !isLooping && repsDoneRef.current === 0) resetRepeats(); // finished: start a fresh round
        if (audioRef.current) audioRef.current.play();
        setIsPlaying(true);
      }
    } else {
      await startConfession(id, voiceStyle);
    }
  };

  const changeVoiceStyle = (style: VoiceStyle) => {
    setVoiceStyle(style);
    localStorage.setItem('faithcom-confession-style', style);
    if (activeConfession) startConfession(activeConfession, style); // hear the new style right away
  };

  // Get the confession spoken in the given style (once), then play it.
  const startConfession = async (id: string, style: VoiceStyle) => {
    const generation = ++generationRef.current;
    setIsPlaying(false);
    backgroundPlayer.unlock();
    resetRepeats();
    const provider = (import.meta.env.DEV && localStorage.getItem('faithcom-dev-provider')) || 'fish';
    const voiceId = provider === 'fish' ? localStorage.getItem('faithcom-fish-voice-id') : localStorage.getItem('faithcom-voice-id');
    if (!voiceId) {
      alert("Please clone your voice first.");
      onNavigate('clone');
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      // Start a silent clip inside this tap so iOS allows the confession to play once it's downloaded
      unlockAudioElement(audioRef.current);
    }

    setActiveConfession(id);
    setCurrentTime(0);
    setIsGeneratingTTS(true);

    const confessionObj = CONFESSIONS[id as keyof typeof CONFESSIONS];
    const text = confessionObj ? confessionObj.text : 'I am a new creation in Christ.';

    try {
      const provider = (import.meta.env.DEV && localStorage.getItem('faithcom-dev-provider')) || 'fish';
      const endpoint = provider === 'fish' ? '/api/voice/generate-fish' : '/api/voice/generate';
      const cacheKey = `${provider}|${voiceId}|${style}|${text}`;
      let audioSrc = confessionAudioCache.get(cacheKey);
      if (!audioSrc) {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voiceId, text, contentId: id, style })
        });

        if (!res.ok) throw new Error("Failed to generate TTS");
        const data = await res.json();
        audioSrc = data.audioBase64 as string;
        confessionAudioCache.set(cacheKey, audioSrc);
      }
      if (generation !== generationRef.current) return; // another confession or style was chosen meanwhile
      audioSrcRef.current = audioSrc;

      if (audioRef.current) {
        audioRef.current.src = audioSrc;
        audioRef.current.playbackRate = playbackSpeed;
        
        audioRef.current.onloadedmetadata = () => {
          setTotalDuration(audioRef.current!.duration);
        };

        audioRef.current.play();
        setIsPlaying(true);
      }
    } catch (e) {
      if (generation !== generationRef.current) return;
      console.error(e);
      alert("Failed to generate voice.");
      setActiveConfession(null);
    } finally {
      if (generation === generationRef.current) setIsGeneratingTTS(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg pb-32">
      {/* Header */}
      <header className="flex justify-between items-center p-6">
        <button type="button" aria-label="Open menu" onClick={() => onNavigate('settings')} className="text-brand-amber p-2.5 -m-2.5 rounded-full active:bg-brand-amber/10 transition-colors"><Menu className="w-6 h-6" /></button>
        <h1 className="text-xl font-serif text-brand-amber">Faithcom</h1>
        <button type="button" aria-label="Open profile" onClick={() => onNavigate('profile')} className="text-brand-amber p-2.5 -m-2.5 rounded-full active:bg-brand-amber/10 transition-colors"><UserCircle className="w-6 h-6" /></button>
      </header>

      <main className="px-6 flex flex-col items-center relative">
        {/* Title */}
        <div className="text-center mt-2 mb-8 relative">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-brand-amber/5 blur-[60px] rounded-full pointer-events-none"></div>
          <h2 className="text-5xl font-serif text-brand-light-text dark:text-white leading-tight mb-4 relative z-10">Confession<br />Library</h2>
          <p className="text-brand-text-muted text-sm max-w-sm relative z-10">
            Speak truth over your life. These personalized confessions are designed for spoken meditation, shifting your focus toward renewal and strength.
          </p>
        </div>

        {/* Filters & Actions */}
        <div className="w-full max-w-md flex gap-3 overflow-x-auto pb-4 mb-4 scrollbar-hide">
          <button 
            onClick={() => onNavigate('create-confession')}
            className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full bg-brand-amber text-black text-sm font-bold shadow-[0_0_15px_rgba(201,117,43,0.3)] hover:scale-105 transition-transform"
          >
            <Plus className="w-4 h-4" /> New
          </button>
          <button className="flex-shrink-0 px-5 py-2 rounded-full bg-brand-light-surface dark:bg-brand-surface border border-brand-amber text-brand-amber text-sm font-medium">All</button>
          <button className="flex-shrink-0 px-5 py-2 rounded-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 text-brand-text-muted text-sm font-medium hover:text-brand-light-text dark:text-white transition-colors">Identity</button>
          <button className="flex-shrink-0 px-5 py-2 rounded-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 text-brand-text-muted text-sm font-medium hover:text-brand-light-text dark:text-white transition-colors">Healing</button>
          <button className="flex-shrink-0 px-5 py-2 rounded-full bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 text-brand-text-muted text-sm font-medium hover:text-brand-light-text dark:text-white transition-colors">Provision</button>
        </div>

        {/* Confession List */}
        <div className="w-full max-w-md space-y-4 relative z-10">
          {(Object.values(CONFESSIONS) as Confession[])
            .filter(c => activeCategory === 'all' || c.category === activeCategory)
            .map((confession, index) => {
              if (index === 0) {
                // Card 1 styling
                return (
                  <div key={confession.id} className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 p-6 rounded-2xl relative overflow-hidden group">
                    <div className="absolute -left-10 -top-10 w-32 h-32 bg-brand-amber/10 blur-[40px] rounded-full pointer-events-none"></div>
                    
                    <button 
                      onClick={() => handlePlay(confession.id)}
                      disabled={isGeneratingTTS && activeConfession === confession.id}
                      className="w-12 h-12 bg-brand-amber rounded-full flex items-center justify-center mb-6 hover:scale-105 transition-transform shadow-[0_0_15px_rgba(201,117,43,0.2)] disabled:opacity-50"
                    >
                      {activeConfession === confession.id && isGeneratingTTS ? (
                        <Loader2 className="w-5 h-5 text-black animate-spin" />
                      ) : activeConfession === confession.id && isPlaying ? (
                        <Pause className="w-5 h-5 text-black fill-current" />
                      ) : (
                        <Play className="w-5 h-5 text-black ml-1 fill-current" />
                      )}
                    </button>
                    
                    <p className="text-[10px] tracking-widest uppercase text-brand-amber font-bold mb-2">{confession.category}</p>
                    <h3 className="text-2xl font-serif text-brand-light-text dark:text-white mb-3">{confession.title}</h3>
                    <p className="text-brand-text-muted italic text-sm mb-8 line-clamp-2">
                      "{confession.text.substring(0, 70)}..."
                    </p>
                    
                    <div className="flex justify-between items-center text-xs text-brand-text-muted mb-2">
                      <span>{activeConfession === confession.id ? `${Math.floor(progressPercent)}% Complete` : '0% Complete'}</span>
                      <span>Not started</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1">
                      <div className="bg-brand-amber h-1 rounded-full transition-all" style={{ width: activeConfession === confession.id ? `${progressPercent}%` : '0%' }}></div>
                    </div>
                  </div>
                );
              } else {
                // Secondary styling
                return (
                  <div key={confession.id} onClick={() => handlePlay(confession.id)} className="bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 p-6 rounded-2xl flex flex-col justify-between cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <div className="flex justify-between items-start mb-12">
                      <div>
                        <p className="text-[10px] tracking-widest uppercase text-brand-amber font-bold mb-2">{confession.category}</p>
                        <h3 className="text-xl font-serif text-brand-light-text dark:text-white">{confession.title}</h3>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handlePlay(confession.id); }}
                        disabled={isGeneratingTTS && activeConfession === confession.id}
                        className="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-amber hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                      >
                        {activeConfession === confession.id && isGeneratingTTS ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : activeConfession === confession.id && isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5 fill-current" />
                        )}
                      </button>
                    </div>
                    
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-0.5 mb-2 relative"> 
                       <div className="absolute top-0 left-0 bottom-0 bg-brand-amber rounded-full" style={{ width: activeConfession === confession.id ? `${progressPercent}%` : '0%' }}></div>
                    </div>
                    <p className="text-brand-text-muted text-xs">Not started</p>
                  </div>
                );
              }
            })}
        </div>

        {/* Dynamic spacer to prevent the floating player from hiding the last cards */}
          {activeConfession && <div className="h-40 w-full" aria-hidden="true" />}

        {/* Global Player Overlay */}
        {activeConfession && (
          <div className="fixed bottom-20 left-4 right-4 md:left-auto md:right-auto md:w-full md:max-w-md max-h-[75vh] overflow-y-auto scrollbar-hide bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl z-50 animate-in slide-in-from-bottom-10">
            <button
              onClick={() => { audioRef.current?.pause(); setIsPlaying(false); resetRepeats(); setActiveConfession(null); }}
              aria-label="Close player"
              className="absolute top-4 right-4 text-brand-text-muted hover:text-brand-light-text dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            
            <div className="flex items-center gap-3 mb-4 pr-6">
              <div className="w-10 h-10 rounded-full bg-brand-amber/10 flex items-center justify-center text-brand-amber">
                <Volume2 className="w-5 h-5" />
              </div>
              <div className="overflow-hidden">
                <p className="text-brand-light-text dark:text-white text-sm font-medium truncate">
                  {CONFESSIONS[activeConfession]?.title ?? 'Confession'}
                </p>
                <p className="text-brand-text-muted text-xs truncate">
                  {repsDone > 0 || isPlaying
                    ? `Confession · ${Math.min(repsDone + 1, isLooping ? Infinity : repeatCount)} of ${isLooping ? '∞' : repeatCount}`
                    : 'Confession'}
                </p>
              </div>
            </div>

            {/* Progress */}
            <div className="flex items-center gap-3 mb-4">
              <span className="text-brand-text-muted text-xs w-8 text-right shrink-0">{formatTime(currentTime)}</span>
              <div className="flex-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full relative">
                <div className="absolute top-0 left-0 bottom-0 bg-brand-amber rounded-full" style={{ width: `${progressPercent}%` }}></div>
                <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-brand-amber rounded-full shadow-[0_0_10px_rgba(201,117,43,0.5)] transition-all" style={{ left: `calc(${progressPercent}% - 6px)` }}></div>
              </div>
              <span className="text-brand-text-muted text-xs w-8 relative shrink-0">
                {formatTime(totalDuration)}
                {(isLooping || sleepTimer !== null) && (
                  <span className="absolute -top-4 right-0 text-[9px] text-brand-amber tracking-wider uppercase font-bold whitespace-nowrap flex items-center gap-1">
                    {sleepTimer !== null && (
                      <span className="flex items-center">
                        <Moon className="w-2.5 h-2.5 mr-0.5" />
                        {Math.ceil((sleepTimerRemaining || 0) / 60)}m
                      </span>
                    )}
                    {isLooping && sleepTimer !== null && <span className="opacity-50">•</span>}
                    {isLooping && 'LOOP'}
                  </span>
                )}
              </span>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-6">
              <button onClick={() => { if (audioRef.current) audioRef.current.currentTime -= 10; }} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors relative">
                <RotateCcw className="w-5 h-5" />
                <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5">10</span>
              </button>
              
              <button 
                onClick={() => {
                  if (activeConfession) handlePlay(activeConfession);
                }}
                disabled={isGeneratingTTS}
                className="w-12 h-12 bg-brand-amber rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-[0_0_15px_rgba(201,117,43,0.2)] disabled:opacity-50"
              >
                {isGeneratingTTS ? (
                  <Loader2 className="w-5 h-5 text-black animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 text-black fill-current" />
                ) : (
                  <Play className="w-5 h-5 text-black fill-current ml-1" />
                )}
              </button>
              
              <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onEnded={handleAudioEnded} className="hidden" />
              
              <button onClick={() => { if (audioRef.current) audioRef.current.currentTime += 10; }} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors relative">
                <RotateCw className="w-5 h-5" />
                <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5">10</span>
              </button>

              <button 
                onClick={() => setIsLooping(!isLooping)}
                aria-label="Repeat until stopped"
                aria-pressed={isLooping}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isLooping ? 'bg-brand-amber text-black' : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white opacity-50'}`}
              >
                <Repeat className="w-4 h-4" />
              </button>

              <div className="relative">
                <button
                  onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-colors text-brand-text-muted hover:text-brand-light-text dark:hover:text-white opacity-50 relative"
                >
                  <MoreHorizontal className="w-5 h-5" />
                  {sleepTimer !== null && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-brand-amber rounded-full"></span>
                  )}
                </button>
                
                {showOptionsMenu && (
                  <div className="absolute bottom-full right-0 mb-2 w-48 bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 overflow-hidden text-sm">
                    <div className="p-3 border-b border-slate-200 dark:border-slate-800/50">
                      <p className="text-xs text-brand-text-muted uppercase tracking-wider mb-2 font-bold px-2">Playback Speed</p>
                      <div className="flex flex-wrap gap-1">
                        {[0.5, 0.75, 1, 1.25, 1.5, 2].map(speed => (
                          <button
                            key={speed}
                            onClick={() => { setPlaybackSpeed(speed); setShowOptionsMenu(false); }}
                            className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${playbackSpeed === speed ? 'bg-brand-amber text-black' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                          >
                            {speed}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-xs text-brand-text-muted uppercase tracking-wider mb-2 font-bold px-2">Sleep Timer</p>
                      <div className="flex flex-wrap gap-1">
                        <button
                          onClick={() => { handleSleepTimerSelect(null); setShowOptionsMenu(false); }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${sleepTimer === null ? 'bg-brand-amber text-black' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                        >
                          Off
                        </button>
                        {[15, 30, 45, 60, 120].map(mins => (
                          <button
                            key={mins}
                            onClick={() => { handleSleepTimerSelect(mins); setShowOptionsMenu(false); }}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${sleepTimer === mins ? 'bg-brand-amber text-black' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                          >
                            {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Repeats + background */}
            <div className="flex items-center justify-between gap-3 mt-4 text-xs text-brand-text-muted">
              <div className="flex items-center gap-2" role="group" aria-label="Number of times to say it">
                <span>Say it</span>
                <button
                  type="button"
                  onClick={() => setRepeatCount(Math.max(1, repeatCount - 1))}
                  disabled={isLooping || repeatCount <= 1}
                  aria-label="Fewer times"
                  className="w-6 h-6 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-30"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={MAX_REPEATS}
                  value={repeatCount}
                  disabled={isLooping}
                  onChange={(e) => setRepeatCount(Math.min(MAX_REPEATS, Math.max(1, Math.round(Number(e.target.value)) || 1)))}
                  aria-label="Times to say the confession"
                  className="w-10 bg-transparent text-center text-brand-light-text dark:text-white font-medium focus:outline-none disabled:opacity-40"
                />
                <button
                  type="button"
                  onClick={() => setRepeatCount(Math.min(MAX_REPEATS, repeatCount + 1))}
                  disabled={isLooping || repeatCount >= MAX_REPEATS}
                  aria-label="More times"
                  className="w-6 h-6 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-30"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <span>{isLooping ? '(until stopped)' : 'times'}</span>
              </div>
              <label className="flex items-center gap-1">
                Pause
                <select
                  value={pauseSeconds}
                  onChange={(e) => setPauseSeconds(Number(e.target.value))}
                  className="bg-transparent text-brand-light-text dark:text-white font-medium focus:outline-none"
                >
                  {PAUSE_CHOICES.map((s) => (
                    <option key={s} value={s}>{s}s</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setShowMix(!showMix)}
                aria-label="Background sounds and music"
                aria-expanded={showMix}
                className={`${showMix || mixSettings.ambience !== 'none' || mixSettings.music !== 'none' ? 'text-brand-amber' : 'text-brand-text-muted'} hover:text-brand-amber transition-colors`}
              >
                <Music className="w-4 h-4" />
              </button>
            </div>

            <VoiceControls
              style={voiceStyle}
              onStyleChange={changeVoiceStyle}
              speed={playbackSpeed}
              onSpeedChange={setPlaybackSpeed}
              accent="amber"
            />

            {showMix && (
              <MixPanel
                settings={mixSettings}
                onChange={setMixSettings}
                onDownload={audioSrcRef.current ? handleDownloadMix : undefined}
                downloadStatus={downloadStatus}
                accent="amber"
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
