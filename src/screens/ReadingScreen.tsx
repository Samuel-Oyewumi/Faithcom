import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronDown, Bookmark, Play, Pause, RotateCcw, RotateCw, Volume2, Music, PenTool, Repeat, BookOpen, Headphones, Loader2, X, Moon, MoreHorizontal } from 'lucide-react';
import { ScreenType } from '../types';
import { bibleProvider } from '../lib/bibleProvider';
import { BibleVersion, BibleBook, BibleVerse } from '../lib/BibleProviderTypes';

interface ReadingScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

interface Segment {
  text: string;
  startTime: number;
  endTime: number;
  number: number;
}

export function ReadingScreen({ onNavigate }: ReadingScreenProps) {
  // Player State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLooping, setIsLooping] = useState(false);
  const [isReadingMode, setIsReadingMode] = useState(true);
  const [isGeneratingTTS, setIsGeneratingTTS] = useState(false);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [totalDuration, setTotalDuration] = useState(40);
  
  // Sleep Timer & Speed State
  const [sleepTimer, setSleepTimer] = useState<number | null>(null); // minutes
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null); // seconds
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(() => {
    const saved = localStorage.getItem('faithcom-playback-speed');
    return saved ? parseFloat(saved) : 1;
  });
  
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  
  // Bible Data State
  const [versions, setVersions] = useState<BibleVersion[]>([]);
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [verses, setVerses] = useState<Segment[]>([]);
  
  const [currentVersion, setCurrentVersion] = useState<BibleVersion | null>(null);
  const [currentBook, setCurrentBook] = useState<BibleBook | null>(null);
  const [currentChapter, setCurrentChapter] = useState(23);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [showVersionPicker, setShowVersionPicker] = useState(false);
  const [showBookPicker, setShowBookPicker] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [currentNotes, setCurrentNotes] = useState('');
  
  const chapterKey = `${currentVersion?.id}_${currentBook?.id}_${currentChapter}`;

  useEffect(() => {
    const bookmarks = JSON.parse(localStorage.getItem('faithcom-bookmarks') || '[]');
    setIsBookmarked(bookmarks.includes(chapterKey));
    
    const notesObj = JSON.parse(localStorage.getItem('faithcom-notes') || '{}');
    setCurrentNotes(notesObj[chapterKey] || '');
  }, [chapterKey]);

  const toggleBookmark = () => {
    const bookmarks = JSON.parse(localStorage.getItem('faithcom-bookmarks') || '[]');
    if (isBookmarked) {
      const updated = bookmarks.filter((k: string) => k !== chapterKey);
      localStorage.setItem('faithcom-bookmarks', JSON.stringify(updated));
      setIsBookmarked(false);
    } else {
      bookmarks.push(chapterKey);
      localStorage.setItem('faithcom-bookmarks', JSON.stringify(bookmarks));
      setIsBookmarked(true);
    }
  };

  const saveNotes = () => {
    const notesObj = JSON.parse(localStorage.getItem('faithcom-notes') || '{}');
    notesObj[chapterKey] = currentNotes;
    localStorage.setItem('faithcom-notes', JSON.stringify(notesObj));
    setShowNotesModal(false);
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLParagraphElement>(null);

  // Fallback data
  const fallbackSegments: Segment[] = [
    { text: "The Lord is my shepherd; I shall not want.", startTime: 0, endTime: 5, number: 1 },
    { text: "He maketh me to lie down in green pastures: he leadeth me beside the still waters.", startTime: 5, endTime: 12, number: 2 },
    { text: "He restoreth my soul: he leadeth me in the paths of righteousness for his name's sake.", startTime: 12, endTime: 18, number: 3 },
    { text: "Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.", startTime: 18, endTime: 26, number: 4 },
    { text: "Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.", startTime: 26, endTime: 33, number: 5 },
    { text: "Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the Lord for ever.", startTime: 33, endTime: 40, number: 6 },
  ];

  // Initialize
  useEffect(() => {
    async function loadInitial() {
      try {
        const v = await bibleProvider.getVersions();
        setVersions(v);
        // Default to BSB
        const defaultVersion = v.find(ver => ver.id === 'BSB') || v[0];
        if (defaultVersion) {
          setCurrentVersion(defaultVersion);
        }
      } catch (e) {
        console.error(e);
        setError("Failed to connect to Bible API.");
        setVerses(fallbackSegments);
        setIsLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Persist speed
  useEffect(() => {
    localStorage.setItem('faithcom-playback-speed', String(playbackSpeed));
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Load books when version changes
  useEffect(() => {
    if (!currentVersion) return;
    async function loadBooks() {
      try {
        const b = await bibleProvider.getBooks(currentVersion!.id);
        setBooks(b);
        // Default to Psalms if not already set, or if switching version
        if (!currentBook) {
          const defaultBook = b.find(book => book.id === 'PSA' || book.name === 'Psalms') || b[0];
          if (defaultBook) {
            setCurrentBook(defaultBook);
          }
        }
      } catch (e) {
        console.error(e);
      }
    }
    loadBooks();
  }, [currentVersion]);

  // Load verses when selection changes
  useEffect(() => {
    if (!currentVersion || !currentBook) return;
    async function loadChapter() {
      setIsLoading(true);
      setError('');
      setSyncWarning(null);
      try {
        const rawVerses = await bibleProvider.getChapter(currentVersion!.id, currentBook!.id, currentChapter);
        const mappedSegments = rawVerses.map((v, i) => ({
          text: v.text,
          number: v.number,
          startTime: i * 5,
          endTime: (i + 1) * 5,
        }));
        setVerses(mappedSegments);
        setCurrentTime(0); // Reset player
        setTotalDuration(mappedSegments.length > 0 ? mappedSegments[mappedSegments.length - 1].endTime : 40);
        setIsPlaying(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.removeAttribute('src');
          audioRef.current.load();
        }
      } catch (e) {
        console.error(e);
        setError("Failed to load chapter.");
        if (currentBook?.id === 'PSA' && currentChapter === 23) {
          setVerses(fallbackSegments);
          setTotalDuration(fallbackSegments.length > 0 ? fallbackSegments[fallbackSegments.length - 1].endTime : 40);
        } else {
          setVerses([]);
        }
      } finally {
        setIsLoading(false);
      }
    }
    loadChapter();
  }, [currentVersion, currentBook, currentChapter]);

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
  }, [isPlaying, isLooping, totalDuration, playbackSpeed]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleAudioEnded = () => {
    if (isLooping && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      setIsPlaying(false);
      setCurrentTime(totalDuration);
    }
  };

  const handleSleepTimerSelect = (minutes: number | null) => {
    setSleepTimer(minutes);
    setSleepTimerRemaining(minutes !== null ? minutes * 60 : null);
  };

  const activeIndex = verses.findIndex(s => currentTime >= s.startTime && currentTime < s.endTime);

  useEffect(() => {
    if (isReadingMode && activeRef.current && containerRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex, isReadingMode]);

  const formatTime = (time: number) => {
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handlePlayToggle = async () => {
    if (isPlaying) {
      setIsPlaying(false);
      if (audioRef.current) audioRef.current.pause();
    } else {
      // Nothing to read yet (chapter still loading or failed to load)
      if (isLoading || verses.length === 0) return;

      const provider = localStorage.getItem('faithcom-dev-provider') || 'fish';
      const voiceId = provider === 'fish' ? localStorage.getItem('faithcom-fish-voice-id') : localStorage.getItem('faithcom-voice-id');
      if (!voiceId) {
        alert("Please clone your voice first.");
        onNavigate('clone');
        return;
      }

      if (audioRef.current && audioRef.current.getAttribute('src')) {
        audioRef.current.play();
        setIsPlaying(true);
        return;
      }

      // Generate TTS
      setIsGeneratingTTS(true);
      try {
        const fullText = verses.map(v => v.text).join(' ');
        const contentId = `${currentVersion?.id}_${currentBook?.id}_${currentChapter}`;
        
        const provider = localStorage.getItem('faithcom-dev-provider') || 'fish';
        const endpoint = provider === 'fish' ? '/api/voice/generate-fish' : '/api/voice/generate';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ voiceId, text: fullText, contentId })
        });
        
        if (!res.ok) throw new Error("Failed to generate TTS");
        const data = await res.json();
        
        if (audioRef.current) {
          audioRef.current.src = data.audioBase64;
          
          if (!data.alignment) {
            console.warn('No alignment data returned. Karaoke sync will not work.');
            setSyncWarning("Synced text isn't available with this voice provider");
          } else if (data.alignment && data.alignment.characters) {
            setSyncWarning(null);
            const chars = data.alignment.characters;
            const startTimes = data.alignment.character_start_times_seconds;
            const endTimes = data.alignment.character_end_times_seconds;
            
            let charIndex = 0;
            const updatedVerses = verses.map(v => {
              // skip spaces in the alignment logic or just find the boundaries
              // Actually, a simpler way is to map based on character counts since fullText is joined by ' '
              // Let's just find the start time of the first character and end time of the last
              let vStart = -1;
              let vEnd = -1;
              
              const vLen = v.text.length;
              for (let i = 0; i < vLen; i++) {
                if (charIndex < chars.length) {
                  if (vStart === -1) vStart = startTimes[charIndex];
                  vEnd = endTimes[charIndex];
                  charIndex++;
                }
              }
              // Skip the space we added in join
              if (charIndex < chars.length && chars[charIndex] === ' ') {
                charIndex++;
              }
              
              return {
                ...v,
                startTime: vStart !== -1 ? vStart : 0,
                endTime: vEnd !== -1 ? vEnd : 0
              };
            });
            
            setVerses(updatedVerses);
            setTotalDuration(updatedVerses[updatedVerses.length - 1].endTime);
          }
          
          audioRef.current.playbackRate = playbackSpeed;
          audioRef.current.play();
          setIsPlaying(true);
        }
      } catch (e) {
        console.error(e);
        alert("Failed to generate voice.");
      } finally {
        setIsGeneratingTTS(false);
      }
    }
  };

  const progressPercent = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-6 relative">
      {/* Header */}
      <header className="flex justify-between items-center p-6 pb-2">
        <button onClick={() => onNavigate('home')} className="text-brand-gold p-1 -ml-1">
          <ChevronLeft className="w-6 h-6" />
        </button>
        
        <h1 className="text-xl font-serif text-brand-gold">Faithcom</h1>

        <div className="flex items-center gap-3">
          <button onClick={() => setShowNotesModal(true)} className="text-brand-gold p-1">
            <PenTool className="w-5 h-5" />
          </button>
          <button onClick={toggleBookmark} className="text-brand-gold p-1 -mr-1">
            <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </header>

      {/* Selectors */}
      <div className="flex justify-center mb-4 mt-2">
        <div className="flex items-center bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-full px-1 py-1">
          <button 
            onClick={() => setShowVersionPicker(true)}
            className="flex items-center gap-1 text-brand-gold text-[11px] font-medium px-3 py-1 rounded-full hover:bg-slate-200 dark:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {currentVersion ? currentVersion.abbreviation : 'KJV'} <ChevronDown className="w-3 h-3" />
          </button>
          <div className="w-[1px] h-3 bg-slate-200 dark:bg-slate-800 mx-0.5"></div>
          <button 
            onClick={() => setShowBookPicker(true)}
            className="flex items-center gap-1 text-brand-light-text dark:text-white text-[11px] font-medium px-3 py-1 rounded-full hover:bg-slate-200 dark:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {currentBook ? `${currentBook.name} ${currentChapter}` : 'Psalm 23'} <ChevronDown className="w-3 h-3" />
          </button>
        </div>
      </div>

      <main className="flex-1 px-6 flex flex-col items-center min-h-0">
        {/* Mode Toggle */}
        <div className="flex justify-center gap-2 mb-6 shrink-0">
          <button 
            onClick={() => setIsReadingMode(true)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${isReadingMode ? 'bg-brand-light-surface dark:bg-brand-surface border border-brand-gold text-brand-gold' : 'border border-transparent text-brand-text-muted hover:text-brand-light-text dark:text-white'}`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Reading Mode
          </button>
          <button 
            onClick={() => setIsReadingMode(false)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${!isReadingMode ? 'bg-brand-light-surface dark:bg-brand-surface border border-brand-gold text-brand-gold' : 'border border-transparent text-brand-text-muted hover:text-brand-light-text dark:text-white'}`}
          >
            <Headphones className="w-3.5 h-3.5" /> Listening Mode
          </button>
        </div>

        {/* Text Body */}
        {isReadingMode ? (
          <div 
            ref={containerRef}
            className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 p-6 rounded-3xl mb-8 flex-1 overflow-y-auto scrollbar-hide relative min-h-0"
          >
            {isLoading ? (
              <div className="flex justify-center items-center h-full">
                 <Loader2 className="w-8 h-8 text-brand-gold animate-spin" />
              </div>
            ) : error && verses.length === 0 ? (
              <div className="flex justify-center items-center h-full text-red-400 text-center">
                 {error}
              </div>
            ) : (
              <div className="space-y-6 text-brand-light-text dark:text-white leading-relaxed text-lg font-serif pb-12">
                {syncWarning && (
                  <div className="bg-brand-gray-900/50 border border-brand-gold/30 text-brand-gold text-sm px-4 py-2 rounded mb-6 text-center">
                    {syncWarning}
                  </div>
                )}
                {verses.map((segment, index) => {
                  const isActive = index === activeIndex;
                  const isPast = currentTime >= segment.endTime;
                  const isFuture = currentTime < segment.startTime;
                  
                  let opacityClass = "opacity-100";
                  if (isPast) opacityClass = "opacity-50";
                  if (isFuture) opacityClass = "opacity-25";
                  
                  return (
                    <p 
                      key={index}
                      ref={isActive ? activeRef : null}
                      className={`transition-all duration-500 ease-in-out ${isActive ? 'text-brand-gold scale-105 origin-left' : opacityClass}`}
                    >
                      <sup className={`text-xs mr-2 ${isActive ? 'text-brand-gold' : 'text-brand-text-muted'}`}>{segment.number}</sup>
                      {segment.text}
                    </p>
                  );
                })}
              </div>
            )}
            {/* Gradient mask for scrolling */}
            <div className="sticky bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-brand-light-surface dark:from-brand-surface to-transparent pointer-events-none"></div>
          </div>
        ) : (
          <div className="w-full max-w-md flex-1 flex flex-col items-center justify-center mb-8">
             <div className="w-48 h-48 rounded-full border border-brand-gold/20 flex items-center justify-center mb-8 relative">
               <div className="absolute inset-0 rounded-full border border-brand-gold/10 scale-110 animate-pulse"></div>
               <Volume2 className="w-16 h-16 text-brand-gold opacity-50" />
             </div>
             <p className="text-brand-text-muted text-center max-w-xs">
               Just listen — no text, just the reading.
             </p>
          </div>
        )}

        {/* Player Bottom Bar */}
        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-3xl p-5 mb-4 shadow-xl shrink-0 mt-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-brand-gold">
                <Volume2 className="w-5 h-5" />
              </div>
              <div className="overflow-hidden max-w-[120px]">
                <p className="text-brand-light-text dark:text-white text-sm font-medium truncate">Your Voice</p>
                <p className="text-brand-text-muted text-xs truncate">Reading {currentBook ? currentBook.name : 'Psalm'} {currentChapter}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4 shrink-0 relative">
              <button className="text-brand-text-muted hover:text-brand-light-text dark:text-white transition-colors relative hidden sm:block">
                <RotateCcw className="w-5 h-5" />
                <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5">10</span>
              </button>
              
              <button 
                onClick={handlePlayToggle}
                disabled={isGeneratingTTS || isLoading || verses.length === 0}
                aria-label={isPlaying ? 'Pause' : 'Play chapter'}
                className="w-12 h-12 bg-brand-gold rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-[0_0_15px_rgba(212,165,55,0.2)] disabled:opacity-50"
              >
                {isGeneratingTTS ? (
                  <Loader2 className="w-5 h-5 text-brand-bg animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 text-brand-bg fill-current" />
                ) : (
                  <Play className="w-5 h-5 text-brand-bg fill-current ml-1" />
                )}
              </button>
              <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onEnded={handleAudioEnded} className="hidden" />
              
              <button className="text-brand-text-muted hover:text-brand-light-text dark:text-white transition-colors relative hidden sm:block">
                <RotateCw className="w-5 h-5" />
                <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold mt-0.5">10</span>
              </button>

              <button 
                onClick={() => setIsLooping(!isLooping)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isLooping ? 'bg-brand-gold text-brand-bg' : 'text-brand-text-muted hover:text-brand-light-text dark:text-white opacity-50'}`}
              >
                <Repeat className="w-4 h-4" />
              </button>

              <button
                onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                className="w-10 h-10 rounded-full flex items-center justify-center transition-colors text-brand-text-muted hover:text-brand-light-text dark:text-white opacity-50 relative"
              >
                <MoreHorizontal className="w-5 h-5" />
                {sleepTimer !== null && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-brand-gold rounded-full"></span>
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
                          className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${playbackSpeed === speed ? 'bg-brand-gold text-brand-bg' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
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
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${sleepTimer === null ? 'bg-brand-gold text-brand-bg' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                      >
                        Off
                      </button>
                      {[15, 30, 45, 60, 120].map(mins => (
                        <button
                          key={mins}
                          onClick={() => { handleSleepTimerSelect(mins); setShowOptionsMenu(false); }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${sleepTimer === mins ? 'bg-brand-gold text-brand-bg' : 'text-brand-text-muted hover:bg-slate-100 dark:hover:bg-slate-800'}`}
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

          {/* Progress */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-brand-text-muted text-xs w-8 text-right shrink-0">{formatTime(currentTime)}</span>
            <div className="flex-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full relative">
              <div className="absolute top-0 left-0 bottom-0 bg-brand-gold rounded-full" style={{ width: `${progressPercent}%` }}></div>
              <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-brand-gold rounded-full shadow-[0_0_10px_rgba(212,165,55,0.5)] transition-all" style={{ left: `calc(${progressPercent}% - 6px)` }}></div>
            </div>
            <span className="text-brand-text-muted text-xs w-8 relative shrink-0">
              {formatTime(totalDuration)}
              {(isLooping || sleepTimer !== null) && (
                <span className="absolute -top-4 right-0 text-[9px] text-brand-gold tracking-wider uppercase font-bold whitespace-nowrap flex items-center gap-1">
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

          {/* Volume / Music Controls */}
          <div className="flex justify-between items-center px-1">
            <Volume2 className="w-4 h-4 text-brand-text-muted" />
            <div className="flex-1 mx-4 h-1 bg-slate-200 dark:bg-slate-800 rounded-full relative">
              <div className="absolute top-0 left-0 bottom-0 bg-brand-gold/50 rounded-full w-[60%]"></div>
              <div className="absolute top-1/2 left-[60%] -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-brand-gold rounded-full"></div>
            </div>
            <button onClick={() => onNavigate('ambience')} className="text-brand-text-muted hover:text-brand-gold transition-colors">
              <Music className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Version Picker Modal */}
      {showVersionPicker && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-brand-light-surface dark:bg-brand-surface w-full max-w-md rounded-3xl p-6 max-h-[70vh] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-brand-light-text dark:text-white font-serif text-lg">Select Version</h3>
              <button onClick={() => setShowVersionPicker(false)} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-hide">
              {versions.map(v => (
                <button
                  key={v.id}
                  onClick={() => {
                    setCurrentVersion(v);
                    setShowVersionPicker(false);
                  }}
                  className={`w-full text-left p-4 rounded-xl flex items-center justify-between transition-colors ${currentVersion?.id === v.id ? 'bg-brand-gold/10 text-brand-gold border border-brand-gold/30' : 'bg-slate-100 dark:bg-slate-800/50 text-brand-light-text dark:text-white border border-transparent hover:border-brand-gold/30'}`}
                >
                  <span className="font-medium">{v.abbreviation}</span>
                  <span className="text-xs opacity-70 truncate ml-4 max-w-[200px]">{v.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notes Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-brand-light-surface dark:bg-brand-surface w-full max-w-md rounded-3xl p-6 flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-brand-light-text dark:text-white font-serif text-lg">Reflection</h3>
              <button onClick={() => setShowNotesModal(false)} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              value={currentNotes}
              onChange={(e) => setCurrentNotes(e.target.value)}
              placeholder="Reflect on this passage..."
              className="w-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-brand-light-text dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-gold min-h-[150px] mb-4"
            />
            <button
              onClick={saveNotes}
              className="w-full bg-brand-gold hover:bg-brand-gold-light text-black font-medium py-3 rounded-xl transition-colors"
            >
              Save Reflection
            </button>
          </div>
        </div>
      )}

      {/* Book Picker Modal */}
      {showBookPicker && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-brand-light-surface dark:bg-brand-surface w-full max-w-md rounded-3xl p-6 max-h-[80vh] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-brand-light-text dark:text-white font-serif text-lg">Select Book</h3>
              <button onClick={() => setShowBookPicker(false)} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-hide">
              {books.map(b => (
                <div key={b.id} className="mb-4">
                  <div className="text-brand-light-text dark:text-white font-medium px-2 py-1 mb-2 border-b border-slate-200 dark:border-slate-800">
                    {b.name}
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: b.chapterCount }).map((_, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setCurrentBook(b);
                          setCurrentChapter(i + 1);
                          setShowBookPicker(false);
                        }}
                        className={`aspect-square rounded-lg flex items-center justify-center text-sm font-medium transition-colors ${currentBook?.id === b.id && currentChapter === i + 1 ? 'bg-brand-gold text-brand-bg' : 'bg-slate-100 dark:bg-slate-800/50 text-brand-light-text dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

