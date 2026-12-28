import { Fragment, useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, ChevronDown, Bookmark, Play, Pause, SkipBack, SkipForward, Music, PenTool, Repeat, Repeat1, BookOpen, MonitorPlay, Highlighter, Loader2, X, Moon, SlidersHorizontal, CircleArrowDown, CircleCheck } from 'lucide-react';
import { ScreenType } from '../types';
import { bibleProvider } from '../lib/bibleProvider';
import { BibleVersion, BibleBook, BibleVerse } from '../lib/BibleProviderTypes';
import { unlockAudioElement, isUnlockClip } from '../lib/audioUnlock';
import { backgroundPlayer, buildMixMp3, downloadBlob, loadMixSettings, saveMixSettings, safeFileName, MixSettings } from '../lib/audioMix';
import { MixPanel } from '../components/MixPanel';
import { VoiceControls } from '../components/VoiceControls';
import { BottomSheet } from '../components/BottomSheet';
import { WatchView } from '../components/WatchView';
import { BookPicker } from '../components/BookPicker';
import { pictureFor } from '../lib/scenes';
import { useBack } from '../lib/back';
import { storyAt } from '../lib/stories';
import { motionFor } from '../lib/motion';
import { loadStress, MAX_STRESSED, saveStress, toggleWord } from '../lib/stress';
import { asVoiceStyle, VoiceStyle } from '../lib/voiceStyle';
import { addActivity } from '../lib/activity';
import { readingHandoff } from '../lib/dailyVerse';
import { neighbourChapter, readingTitle } from '../lib/chapters';
import { countSaved, getVoiceAudio, VoiceRequest } from '../lib/offline';
import { getBibleVersion, saveBibleVersion } from '../lib/bibleVersion';
import { problemText } from '../lib/api';

// Verses are synthesized one at a time: playback starts as soon as the first verse is
// ready (~2s) while the next few are prepared in the background. Fish Audio allows
// 5 concurrent requests on pay-as-you-go, so we keep at most 4 in flight.
const PREFETCH_AHEAD = 8; // enough that a dropped connection is put right before its verse is due

const CHAPTER_PAUSE = 3; // seconds of quiet between one chapter and the next

/** The two small icons after the verse being read. The tap area reaches above and below them. */
const verseIcon = (on: boolean) =>
  `relative before:absolute before:-inset-y-2.5 before:inset-x-0 w-7 h-6 inline-flex items-center justify-center transition-colors ${on
    ? 'text-brand-gold-dark dark:text-brand-gold'
    : 'text-slate-500 dark:text-slate-400'}`;

const NOT_SAVED = 'This could not be loaded. It is not saved on this device yet, so it needs the internet.';

// Rough reading length of a verse, used until its real audio length is known
const estimateDuration = (text: string) => Math.max(1.5, text.split(/\s+/).length * 0.42);

interface ReadingScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const STORY_PICTURES = import.meta.glob<string>('../pictures/*/*.jpg', { eager: true, query: '?url', import: 'default' });
const storyPicture = (book: string, chapter: number, verse: number) => {
  const name = storyAt(book, chapter, verse);
  const url = STORY_PICTURES[`../pictures/${book.toLowerCase()}/${name}.jpg`];
  return url ? { url, motion: motionFor(name!) } : undefined;
};

interface Segment {
  text: string;
  title?: string; // shown above the verse, never read
  startTime: number;
  endTime: number;
  number: number;
}

export function ReadingScreen({ onNavigate }: ReadingScreenProps) {
  // Player State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLooping, setIsLooping] = useState(false); // the whole chapter
  const [repeatVerse, setRepeatVerse] = useState<number | null>(null); // index of the one verse to keep reading
  const [stressMap, setStressMap] = useState(loadStress); // words to lean on, by verse
  const [stressing, setStressing] = useState<number | null>(null); // index of the verse whose words are being chosen
  const playNextChapterRef = useRef(false); // moved to another chapter while reading: carry on there
  const [isReadingMode, setIsReadingMode] = useState(true);
  const [isGeneratingTTS, setIsGeneratingTTS] = useState(false);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Verse-by-verse playback state
  const [currentIndex, setCurrentIndex] = useState(0); // verse being (or about to be) read
  const [durations, setDurations] = useState<(number | null)[]>([]); // real audio length per verse, once loaded
  const verseAudioRef = useRef<Map<number, Promise<string>>>(new Map()); // verse index -> audio data URI
  const srcIndexRef = useRef(-1); // which verse the <audio> element currently holds
  const playTokenRef = useRef(0); // bumped on pause/skip/chapter change so stale async plays bail out

  // Sleep Timer & Speed State
  const [sleepTimer, setSleepTimer] = useState<number | null>(null); // minutes
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null); // seconds
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(() => {
    const saved = localStorage.getItem('faithcom-playback-speed');
    return saved ? parseFloat(saved) : 1;
  });
  
  const [sheet, setSheet] = useState<'voice' | 'sound' | null>(null); // settings stay out of the way until asked for

  // Delivery: tone of voice and quiet time between verses
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>(() => asVoiceStyle(localStorage.getItem('faithcom-reading-style')));
  const voiceStyleRef = useRef(voiceStyle);
  const [versePause, setVersePause] = useState<number>(() => {
    const saved = localStorage.getItem('faithcom-verse-pause');
    return saved !== null ? Number(saved) : 2;
  });
  const audibleTokenRef = useRef(-1); // playToken of the verse that is really playing
  const gapNextRef = useRef<number | null>(null); // verse waiting for the pause to finish
  const announcedRef = useRef(false); // "Romans chapter 6" has been said for this reading
  const introRef = useRef(false); // it is being said now, or the first verse is about to follow it
  const [intro, setIntro] = useState<string | null>(null); // its words, while it is being said

  // Background ambience / music mixed under the voice
  const [mixSettings, setMixSettings] = useState<MixSettings>(loadMixSettings);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  useEffect(() => {
    saveMixSettings(mixSettings);
    backgroundPlayer.update(mixSettings, isPlaying);
  }, [mixSettings, isPlaying]);

  useEffect(() => backgroundPlayer.setVoiceVolume(audioRef.current, mixSettings.voiceVolume), [mixSettings.voiceVolume]);

  useEffect(() => () => backgroundPlayer.stop(), []);

  // Keeping the chapter on this device for listening without internet
  const [savedCount, setSavedCount] = useState(0);
  const [savingDone, setSavingDone] = useState<number | null>(null); // verses ready so far; null when not saving
  const saveTokenRef = useRef(0); // bumped to stop a save that is running

  // Bible Data State
  const [versions, setVersions] = useState<BibleVersion[]>([]);
  const [books, setBooks] = useState<BibleBook[]>([]);
  const [verses, setVerses] = useState<Segment[]>([]);
  
  const [currentVersion, setCurrentVersion] = useState<BibleVersion | null>(null);
  const [currentBook, setCurrentBook] = useState<BibleBook | null>(null);
  const [openAt] = useState(() => readingHandoff.verse); // sent here from a verse on another screen
  const openAtRef = useRef(openAt);
  useEffect(() => { readingHandoff.verse = null; }, []);
  const [currentChapter, setCurrentChapter] = useState(openAt?.chapter ?? 23);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [showVersionPicker, setShowVersionPicker] = useState(false);
  useBack(showVersionPicker, () => setShowVersionPicker(false));
  const [showBookPicker, setShowBookPicker] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [currentNotes, setCurrentNotes] = useState('');
  
  const chapterKey = `${currentVersion?.id}_${currentBook?.id}_${currentChapter}`;

  // Start/end time of each verse within the chapter (estimated until its audio has loaded)
  const timeline = useMemo(() => {
    let t = 0;
    return verses.map((v, i) => {
      const d = durations[i] ?? estimateDuration(v.text);
      const seg = { ...v, startTime: t, endTime: t + d };
      t += d;
      return seg;
    });
  }, [verses, durations]);
  const totalDuration = timeline.length ? timeline[timeline.length - 1].endTime : 0;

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

  useBack(showNotesModal, () => setShowNotesModal(false));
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
        const chosen = getBibleVersion().id;
        const defaultVersion = v.find(ver => ver.id === chosen) || v[0];
        if (defaultVersion) {
          setCurrentVersion(defaultVersion);
        }
      } catch (e) {
        console.error(e);
        setError(NOT_SAVED);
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

  useEffect(() => {
    localStorage.setItem('faithcom-verse-pause', String(versePause));
  }, [versePause]);

  // Load books when version changes
  useEffect(() => {
    if (!currentVersion) return;
    async function loadBooks() {
      try {
        const b = await bibleProvider.getBooks(currentVersion!.id);
        setBooks(b);
        // Default to Psalms if not already set, or if switching version
        if (!currentBook) {
          const defaultBook = b.find(book => book.id === openAt?.bookId) || b.find(book => book.id === 'PSA' || book.name === 'Psalms') || b[0];
          if (defaultBook) {
            setCurrentBook(defaultBook);
          }
        }
      } catch (e) {
        console.error(e);
        if (currentBook) return; // the chapter reports its own problems
        setError(NOT_SAVED);
        setIsLoading(false);
      }
    }
    loadBooks();
  }, [currentVersion]);

  // Load verses when selection changes
  useEffect(() => {
    if (!currentVersion || !currentBook) return;
    let stale = false; // another chapter was chosen before this one arrived
    async function loadChapter() {
      pausePlayback(); // stop the previous chapter right away, not after the new one loads
      setIsLoading(true);
      setError('');
      setSyncWarning(null);
      setRepeatVerse(null);
      setStressing(null);
      try {
        const rawVerses = await bibleProvider.getChapter(currentVersion!.id, currentBook!.id, currentChapter);
        if (stale) return;
        const mappedSegments = rawVerses.map((v, i) => ({
          text: v.text,
          title: i === 0 ? v.title : undefined,
          number: v.number,
          startTime: i * 5,
          endTime: (i + 1) * 5,
        }));
        setVerses(mappedSegments);
        resetPlayback(mappedSegments.length);
        const target = openAtRef.current;
        if (target?.bookId === currentBook!.id && target.chapter === currentChapter) {
          setCurrentIndex(Math.max(0, mappedSegments.findIndex((s) => s.number === target.verse)));
        }
      } catch (e) {
        if (stale) return;
        console.error(e);
        playNextChapterRef.current = false;
        setError(NOT_SAVED);
        if (currentBook?.id === 'PSA' && currentChapter === 23) {
          setVerses(fallbackSegments);
          resetPlayback(fallbackSegments.length);
        } else {
          setVerses([]);
          resetPlayback(0);
        }
      } finally {
        if (!stale) setIsLoading(false);
      }
    }
    loadChapter();
    return () => { stale = true; };
  }, [currentVersion, currentBook, currentChapter]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        // Handle Sleep Timer
        setSleepTimerRemaining((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            pausePlayback();
            setSleepTimer(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, isLooping, totalDuration, playbackSpeed]);

  // ---------- Verse-by-verse player ----------

  const getVoice = () => {
    const provider = (import.meta.env.DEV && localStorage.getItem('faithcom-dev-provider')) || 'fish';
    return {
      voiceId: provider === 'fish' ? localStorage.getItem('faithcom-fish-voice-id') : localStorage.getItem('faithcom-voice-id'),
      endpoint: provider === 'fish' ? '/api/voice/generate-fish' : '/api/voice/generate',
    };
  };

  const verseKey = (verse: Segment) => `${chapterKey}_v${verse.number}`;

  const voiceRequest = (verse: Segment): VoiceRequest => ({
    ...getVoice(),
    text: verse.text,
    contentId: verseKey(verse),
    style: voiceStyleRef.current,
    stress: stressMap[verseKey(verse)],
  });

  // Says where the reading is from; the verse is named only when starting part way through
  const introRequest = (index: number): VoiceRequest | null => currentBook && {
    ...getVoice(),
    text: readingTitle(currentBook, currentChapter, index > 0 ? verses[index].number : undefined),
    contentId: `${chapterKey}_title`,
    style: voiceStyleRef.current,
  };

  const endIntro = () => {
    introRef.current = false;
    setIntro(null);
  };

  // Fetch a verse's audio once; plays and prefetches share the same request.
  const fetchVerseAudio = (index: number): Promise<string> => {
    const cache = verseAudioRef.current;
    let request = cache.get(index);
    if (!request) {
      request = getVoiceAudio(voiceRequest(verses[index]));
      request.catch(() => { if (cache.get(index) === request) cache.delete(index); }); // let a later attempt retry
      cache.set(index, request);
    }
    return request;
  };

  const prefetchFrom = (index: number) => {
    for (let i = index; i < Math.min(verses.length, index + PREFETCH_AHEAD); i++) {
      fetchVerseAudio(i).catch(() => {}); // errors surface when that verse is played
    }
  };

  const stopSaving = () => {
    saveTokenRef.current++;
    setSavingDone(null);
  };

  const resetPlayback = (verseCount: number) => {
    stopSaving();
    endIntro();
    announcedRef.current = false;
    playTokenRef.current++;
    verseAudioRef.current = new Map();
    srcIndexRef.current = -1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    setDurations(new Array(verseCount).fill(null));
    setCurrentIndex(0);
    setCurrentTime(0);
    setIsPlaying(false);
    setIsGeneratingTTS(false);
  };

  const pausePlayback = () => {
    playTokenRef.current++;
    if (gapNextRef.current !== null) setCurrentIndex(gapNextRef.current); // stopped between verses: resume with the next
    gapNextRef.current = null;
    endIntro();
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsGeneratingTTS(false);
  };

  const playVerse = async (index: number) => {
    const audio = audioRef.current;
    if (!audio || index < 0 || index >= verses.length) return;
    const token = ++playTokenRef.current;
    gapNextRef.current = null;
    endIntro();
    setStressing(null);
    setCurrentIndex(index);
    setCurrentTime(timeline[index]?.startTime ?? 0);
    setIsPlaying(true);
    setIsGeneratingTTS(true);
    prefetchFrom(index); // this verse plus the next few, in parallel
    try {
      const title = announcedRef.current ? null : introRequest(index);
      const titleSrc = title && (await getVoiceAudio(title).catch((e) => {
        console.error('Reading without saying the place first', e); // offline, for example
        return null;
      }));
      const src = titleSrc ?? (await fetchVerseAudio(index));
      if (token !== playTokenRef.current) return; // paused, skipped or chapter changed meanwhile
      announcedRef.current = !titleSrc; // counts as said once it has been heard to the end
      introRef.current = !!titleSrc;
      setIntro(titleSrc ? title.text : null);
      srcIndexRef.current = titleSrc ? -1 : index;
      audibleTokenRef.current = token;
      audio.src = src;
      audio.playbackRate = playbackSpeed;
      await audio.play();
      if (token === playTokenRef.current) prefetchFrom(index + 1);
    } catch (e) {
      if (token !== playTokenRef.current) return;
      console.error(e);
      setIsPlaying(false);
      alert(problemText(e, 'This verse could not be played. Check your internet connection and try again.'));
    } finally {
      if (token === playTokenRef.current) setIsGeneratingTTS(false);
    }
  };

  const playVerseRef = useRef(playVerse);
  playVerseRef.current = playVerse; // the timer below must use the latest speed and verses

  // The chapter chosen with Next or Previous has arrived: carry on reading
  useEffect(() => {
    if (isLoading || verses.length === 0 || !playNextChapterRef.current) return;
    playNextChapterRef.current = false;
    playVerseRef.current(0);
  }, [isLoading, verses]);

  // Leave quiet time to take the verse in, then read the next one.
  const playAfterPause = (index: number, seconds = versePause) => {
    const token = playTokenRef.current;
    gapNextRef.current = index;
    setTimeout(() => {
      if (token === playTokenRef.current) playVerseRef.current(gapNextRef.current ?? index);
    }, seconds * 1000);
  };

  // Leaving the screen cancels a pause that is still running
  useEffect(() => () => { playTokenRef.current++; saveTokenRef.current++; }, []);

  // A new style needs new recordings; carry on from the same verse if it was playing.
  const changeVoiceStyle = (style: VoiceStyle) => {
    const wasPlaying = isPlaying;
    const index = gapNextRef.current ?? currentIndex;
    voiceStyleRef.current = style;
    setVoiceStyle(style);
    localStorage.setItem('faithcom-reading-style', style);
    pausePlayback();
    stopSaving();
    verseAudioRef.current = new Map();
    srcIndexRef.current = -1;
    setDurations(new Array(verses.length).fill(null));
    if (wasPlaying) playVerse(index);
  };

  // Start (or restart) reading from a verse. Must run inside a tap for iOS audio rules.
  const startFrom = (index: number) => {
    if (isLoading || verses.length === 0) return;
    if (!getVoice().voiceId) {
      alert("Please clone your voice first.");
      onNavigate('clone');
      return;
    }
    if (!isPlaying) unlockAudioElement(audioRef.current);
    backgroundPlayer.unlock();
    playVerse(index);
  };

  const handlePlayToggle = () => {
    if (isPlaying) {
      pausePlayback();
      return;
    }
    const audio = audioRef.current;
    // Resume a paused verse where it left off
    if (audio && srcIndexRef.current === currentIndex && audio.getAttribute('src') && !audio.ended) {
      audibleTokenRef.current = ++playTokenRef.current;
      setIsPlaying(true);
      backgroundPlayer.unlock();
      audio.play().catch(() => setIsPlaying(false));
      return;
    }
    startFrom(currentIndex);
  };

  const previousChapter = currentBook && neighbourChapter(books, currentBook.id, currentChapter, -1);
  const nextChapter = currentBook && neighbourChapter(books, currentBook.id, currentChapter, 1);

  // Near the end, get the start of the next chapter ready, so that the voice carries straight on
  const nearEnd = isPlaying && !isLooping && repeatVerse === null && verses.length > 0 && currentIndex >= verses.length - 3;
  useEffect(() => {
    if (!nearEnd || !nextChapter || !currentVersion) return;
    const { book, chapter } = nextChapter;
    const key = `${currentVersion.id}_${book.id}_${chapter}`;
    const say = (text: string, contentId: string) => getVoiceAudio({ ...getVoice(), text, contentId, style: voiceStyleRef.current, stress: stressMap[contentId] });
    bibleProvider.getChapter(currentVersion.id, book.id, chapter)
      .then((next) => Promise.all([
        say(readingTitle(book, chapter), `${key}_title`),
        ...next.slice(0, 3).map((v) => say(v.text, `${key}_v${v.number}`)),
      ]))
      .catch(() => {}); // it is asked for again when the chapter opens
  }, [nearEnd, chapterKey]);

  const goToChapter = (target: typeof nextChapter) => {
    if (!target) return;
    if (isPlaying) playNextChapterRef.current = true; // stays on through several quick taps
    openAtRef.current = null;
    setCurrentBook(target.book);
    setCurrentChapter(target.chapter);
  };

  const readVerse = (index: number) => {
    if (index !== repeatVerse) setRepeatVerse(null);
    if (index > 0) announcedRef.current = true; // they chose this verse, so go straight to it
    startFrom(index);
  };

  const openStressing = (index: number) => {
    pausePlayback();
    setStressing(stressing === index ? null : index);
  };

  // The verse needs a new recording once its stressed words change
  const stressWord = (index: number, word: number) => {
    const key = verseKey(verses[index]);
    const words = toggleWord(stressMap[key] ?? [], word);
    const { [key]: _, ...others } = stressMap;
    const map = words.length ? { ...others, [key]: words } : others;
    setStressMap(map);
    saveStress(map);
    stopSaving();
    verseAudioRef.current.delete(index);
    if (srcIndexRef.current === index) srcIndexRef.current = -1;
    setDurations((prev) => prev.map((d, i) => (i === index ? null : d)));
  };

  const verseWords = (segment: Segment, index: number) => {
    const stressed = stressMap[verseKey(segment)] ?? [];
    const choosing = stressing === index;
    if (!choosing && stressed.length === 0) return segment.text;
    return segment.text.trim().split(/\s+/).map((word, w) => {
      const on = stressed.includes(w);
      const look = on ? 'font-bold underline decoration-2 underline-offset-4' : '';
      return (
        <Fragment key={w}>
          {w > 0 && ' '}
          {choosing ? (
            <button
              type="button"
              aria-pressed={on}
              onClick={(e) => { e.stopPropagation(); stressWord(index, w); }}
              className={`py-1 -my-1 rounded ${on ? look : 'underline decoration-dotted decoration-1 underline-offset-4'}`}
            >
              {word}
            </button>
          ) : on ? <strong className={look}>{word}</strong> : word}
        </Fragment>
      );
    });
  };

  // Like a music player: off, then this verse, then the whole chapter, then off again
  const RepeatIcon = repeatVerse !== null ? Repeat1 : Repeat;
  const repeatLabel = `Repeat: ${repeatVerse !== null ? 'this verse' : isLooping ? 'whole chapter' : 'off'}`;
  const repeatOn = repeatVerse !== null || isLooping;

  const cycleRepeat = () => {
    const toVerse = !repeatOn;
    setIsLooping(repeatVerse !== null);
    setRepeatVerse(toVerse ? currentIndex : null);
    // Changed in the quiet after a verse: decide again what comes next
    if (gapNextRef.current !== null && !introRef.current) {
      const next = currentIndex + 1;
      gapNextRef.current = toVerse ? currentIndex : next < verses.length ? next : 0;
    }
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || isUnlockClip(audio) || srcIndexRef.current !== currentIndex) return;
    setCurrentTime((timeline[currentIndex]?.startTime ?? 0) + audio.currentTime);
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    const index = srcIndexRef.current;
    if (!audio || isUnlockClip(audio) || index < 0 || !isFinite(audio.duration)) return;
    setDurations((prev) => {
      if (prev[index] === audio.duration) return prev;
      const next = [...prev];
      next[index] = audio.duration;
      return next;
    });
  };

  const handleAudioEnded = () => {
    if (isUnlockClip(audioRef.current)) return; // the silent iOS unlock clip, not a verse
    if (audibleTokenRef.current !== playTokenRef.current) return; // paused at the very moment the verse ended
    if (introRef.current) {
      announcedRef.current = true;
      setIntro(null);
      playAfterPause(currentIndex, 1);
      return;
    }
    addActivity('verses');
    if (repeatVerse === currentIndex) {
      playAfterPause(currentIndex);
    } else if (currentIndex + 1 < verses.length) {
      playAfterPause(currentIndex + 1);
    } else if (isLooping) {
      playAfterPause(0);
    } else if (nextChapter) {
      // Reads on until stopped, by hand or by the sleep timer
      const token = playTokenRef.current;
      setTimeout(() => {
        if (token === playTokenRef.current) goToChapter(nextChapter);
      }, CHAPTER_PAUSE * 1000);
    } else {
      playTokenRef.current++;
      announcedRef.current = false; // reading it again starts with the place again
      setIsPlaying(false);
      setCurrentIndex(0);
      setCurrentTime(totalDuration);
    }
  };

  // Render the whole chapter in the user's voice with the chosen background, as an MP3 file.
  // Not on currentChapter: while the next chapter loads, the picture stays until its words are here
  const picture = useMemo(() => {
    const verse = verses[currentIndex]?.number ?? 1;
    return pictureFor(mixSettings.ambience, currentChapter, currentIndex, verses, currentBook && storyPicture(currentBook.id, currentChapter, verse));
  }, [mixSettings.ambience, currentIndex, verses]);

  const handleDownloadMix = async () => {
    if (isLoading || verses.length === 0 || downloadStatus !== null) return;
    if (!getVoice().voiceId) {
      alert("Please clone your voice first.");
      onNavigate('clone');
      return;
    }
    const cache = verseAudioRef.current;
    const missing = verses.filter((_, i) => !cache.has(i)).length;
    if (missing > 0 && !confirm(`This prepares the whole chapter in your voice (${missing} of ${verses.length} verses not generated yet). Continue?`)) return;
    try {
      const sources: string[] = [];
      let next = 0;
      let done = 0;
      setDownloadStatus(`Preparing voice 0/${verses.length}`);
      const worker = async () => {
        while (next < verses.length) {
          if (verseAudioRef.current !== cache) throw new Error('Chapter changed');
          const i = next++;
          sources[i] = await fetchVerseAudio(i);
          setDownloadStatus(`Preparing voice ${++done}/${verses.length}`);
        }
      };
      await Promise.all([worker(), worker()]); // stays within the TTS concurrency limit alongside playback
      const title = introRequest(0);
      if (title) sources.unshift(await getVoiceAudio(title));
      setDownloadStatus('Mixing…');
      const blob = await buildMixMp3(sources, versePause, playbackSpeed, mixSettings, (p) => setDownloadStatus(`Saving MP3 ${Math.round(p * 100)}%`));
      downloadBlob(blob, `${safeFileName(`${currentBook?.name ?? 'Psalm'} ${currentChapter}`)}-mix.mp3`);
    } catch (e) {
      console.error(e);
      alert(problemText(e, 'Could not prepare the mix. Please try again.'));
    } finally {
      setDownloadStatus(null);
    }
  };

  // Verses are saved as they are heard, so look again whenever one arrives
  useEffect(() => {
    let stale = false;
    countSaved(verses.map(voiceRequest))
      .then((n) => { if (!stale) setSavedCount(n); })
      .catch((e) => console.error('Could not check what is saved', e));
    return () => { stale = true; };
  }, [verses, voiceStyle, stressMap, durations, savingDone]);
  const isSaved = verses.length > 0 && savedCount === verses.length;
  const saveLabel = savingDone !== null ? 'Stop saving' : isSaved ? 'Saved for offline' : 'Save for offline';

  const handleSaveOffline = async () => {
    if (savingDone !== null) return stopSaving(); // what is already saved stays
    if (isSaved || isLoading || verses.length === 0) return;
    if (!getVoice().voiceId) {
      alert("Please clone your voice first.");
      onNavigate('clone');
      return;
    }
    const token = ++saveTokenRef.current;
    let next = 0;
    let done = 0;
    setSavingDone(0);
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear it by itself
    const worker = async () => {
      while (next < verses.length && token === saveTokenRef.current) {
        await fetchVerseAudio(next++);
        if (token === saveTokenRef.current) setSavingDone(++done);
      }
    };
    try {
      await Promise.all([worker(), worker()]); // stays within the TTS concurrency limit alongside playback
      if (token !== saveTokenRef.current) return;
      const title = introRequest(0);
      if (title) await getVoiceAudio(title);
      if (token !== saveTokenRef.current) return;
      if ((await countSaved(verses.map(voiceRequest))) < verses.length) alert('There is not enough space on this device to save the whole chapter.');
    } catch (e) {
      if (token !== saveTokenRef.current) return;
      console.error(e);
      alert(`${problemText(e, 'The whole chapter could not be saved. Check your internet connection and try again.')} Verses already saved are kept.`);
    }
    if (token === saveTokenRef.current) stopSaving();
  };

  const handleSleepTimerSelect = (minutes: number | null) => {
    setSleepTimer(minutes);
    setSleepTimerRemaining(minutes !== null ? minutes * 60 : null);
  };

  // Highlight the verse being read; once the chapter has finished, highlight none
  const finished = !isPlaying && totalDuration > 0 && currentTime >= totalDuration;
  const activeIndex = finished ? -1 : currentIndex;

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

  const progressPercent = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    // Exactly the height of the screen: the scripture scrolls and the player stays in reach.
    // A phone held sideways is too short for that, so there the page scrolls instead.
    <div className="h-dvh min-h-[34rem] bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-2 relative">
      {/* Header */}
      <header inert={!isReadingMode} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-6 pt-4 pb-1 [&>:first-child]:justify-self-start">
        <button onClick={() => onNavigate('home')} className="text-brand-gold p-1 -ml-1">
          <ChevronLeft className="w-6 h-6" />
        </button>
        
        <h1 className="min-w-0">
          <button
            onClick={() => setShowBookPicker(true)}
            title="Choose a book and chapter"
            className="flex items-center gap-1.5 min-h-11 max-w-full text-xl font-serif text-brand-light-text dark:text-white"
          >
            <span className="truncate">{currentBook ? currentBook.name : 'Psalm'}</span>
            <span>{currentChapter}</span>
            <ChevronDown className="w-4 h-4 shrink-0 text-brand-gold" />
          </button>
        </h1>

        <div className="flex items-center gap-3 justify-self-end">
          <button onClick={() => setShowNotesModal(true)} className="text-brand-gold p-1">
            <PenTool className="w-5 h-5" />
          </button>
          <button onClick={toggleBookmark} className="text-brand-gold p-1 -mr-1">
            <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </header>

      <main inert={!isReadingMode} className="flex-1 px-6 flex flex-col items-center min-h-0">
        {/* Read or watch, and which Bible */}
        <div className="w-full max-w-md flex items-center justify-between mb-3 shrink-0">
          <div role="group" aria-label="Read or watch" className="flex -ml-3">
            {([['Read', BookOpen, true], ['Watch', MonitorPlay, false]] as const).map(([label, Icon, reading]) => (
              <button
                key={label}
                aria-pressed={isReadingMode === reading}
                onClick={() => setIsReadingMode(reading)}
                className={`flex items-center gap-2 min-h-11 px-3 text-sm font-medium transition-colors ${isReadingMode === reading ? 'text-brand-light-text dark:text-white' : 'text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
              >
                <Icon className={`w-4 h-4 ${isReadingMode === reading ? 'text-brand-gold' : ''}`} />
                <span className={`py-1 border-b-2 ${isReadingMode === reading ? 'border-brand-gold' : 'border-transparent'}`}>{label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowVersionPicker(true)}
            title="Choose a Bible version"
            className="flex items-center gap-1.5 min-h-11 text-sm font-medium text-brand-light-text dark:text-white"
          >
            {currentVersion ? currentVersion.abbreviation : getBibleVersion().abbreviation} <ChevronDown className="w-4 h-4 text-brand-gold" />
          </button>
        </div>

        {/* Text Body */}
          <div 
            ref={containerRef}
            className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800/50 p-6 rounded-3xl mb-4 flex-1 overflow-y-auto scrollbar-hide relative min-h-0"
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
                {timeline[0]?.title && <p className="font-sans text-sm leading-snug text-slate-600 dark:text-brand-text-muted">{timeline[0].title}</p>}
                {timeline.map((segment, index) => {
                  const isActive = index === activeIndex;
                  const isPast = finished || index < activeIndex;
                  const isFuture = !finished && index > activeIndex;

                  let opacityClass = "opacity-100";
                  if (isPast) opacityClass = "opacity-50";
                  if (isFuture) opacityClass = "opacity-25";

                  return (
                    <p
                      key={index}
                      ref={isActive ? activeRef : null}
                      onClick={() => readVerse(index)}
                      title="Read this verse"
                      className={`cursor-pointer transition-all duration-500 ease-in-out ${isActive ? 'text-brand-gold scale-105 origin-left' : opacityClass}`}
                    >
                      <sup className={`text-xs mr-2 ${isActive ? 'text-brand-gold' : 'text-brand-text-muted'}`}>{segment.number}</sup>
                      {verseWords(segment, index)}
                      {isActive && (
                        <span className="ml-1.5 inline-flex align-middle whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={repeatLabel}
                            title={repeatLabel}
                            onClick={(e) => { e.stopPropagation(); cycleRepeat(); }}
                            className={verseIcon(repeatOn)}
                          >
                            <RepeatIcon className="w-4 h-4" strokeWidth={repeatOn ? 2.75 : 2} />
                          </button>
                          <button
                            type="button"
                            aria-label="Stress words"
                            aria-pressed={stressing === index}
                            title="Stress words"
                            onClick={(e) => { e.stopPropagation(); openStressing(index); }}
                            className={verseIcon(stressing === index)}
                          >
                            <Highlighter className="w-4 h-4" strokeWidth={stressing === index ? 2.75 : 2} />
                          </button>
                        </span>
                      )}
                      {stressing === index && (
                        <span className="block mt-2 font-sans text-sm leading-snug text-slate-600 dark:text-slate-300">
                          Tap up to {MAX_STRESSED} words to stress, then press play.
                        </span>
                      )}
                    </p>
                  );
                })}
              </div>
            )}
            {/* Gradient mask for scrolling */}
            <div className="sticky bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-brand-light-surface dark:from-brand-surface to-transparent pointer-events-none"></div>
          </div>

        {/* Player Bottom Bar */}
        <div className="w-full max-w-md bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 rounded-3xl px-5 pt-3 pb-5 mb-2 shadow-xl shrink-0 mt-auto">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="min-w-0">
              <p className="text-brand-light-text dark:text-white text-sm font-medium truncate">{currentBook ? currentBook.name : 'Psalms'} {currentChapter}</p>
              <p className="text-slate-600 dark:text-brand-text-muted text-xs truncate">
                {savingDone !== null ? `Saving ${savingDone} of ${verses.length}` : repeatVerse !== null && verses[repeatVerse] ? `Repeating verse ${verses[repeatVerse].number}` : isLooping ? 'Repeating the chapter' : isSaved ? 'Saved for offline' : 'In your voice'}
              </p>
            </div>

            <div className="flex items-center shrink-0 relative">
              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={repeatLabel}
                title={repeatLabel}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${repeatOn ? 'bg-brand-gold text-black' : 'text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
              >
                <RepeatIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleSaveOffline}
                disabled={isLoading || verses.length === 0}
                aria-label={saveLabel}
                title={saveLabel}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors disabled:opacity-30 ${isSaved || savingDone !== null ? 'text-brand-gold' : 'text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
              >
                {savingDone !== null ? <Loader2 className="w-5 h-5 animate-spin" /> : isSaved ? <CircleCheck className="w-5 h-5" /> : <CircleArrowDown className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setSheet('sound')}
                aria-label="Background sounds and music"
                aria-haspopup="dialog"
                title="Background sounds and music"
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${mixSettings.ambience !== 'none' || mixSettings.music !== 'none' ? 'text-brand-gold' : 'text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
              >
                <Music className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSheet('voice')}
                aria-label="Voice and sleep timer"
                aria-haspopup="dialog"
                title="Voice and sleep timer"
                className="w-11 h-11 rounded-full flex items-center justify-center transition-colors text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white relative"
              >
                <SlidersHorizontal className="w-5 h-5" />
                {sleepTimer !== null && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-brand-gold rounded-full"></span>
                )}
              </button>
              
            </div>
          </div>

          <div className="flex items-center justify-center gap-8 mb-4">
            <button
              type="button"
              onClick={() => goToChapter(previousChapter)}
              disabled={!previousChapter}
              aria-label="Previous chapter"
              title={previousChapter ? `${previousChapter.book.name} ${previousChapter.chapter}` : undefined}
              className="w-11 h-11 rounded-full flex items-center justify-center transition-colors text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30"
            >
              <SkipBack className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handlePlayToggle}
              disabled={isLoading || verses.length === 0}
              aria-label={isPlaying ? 'Pause' : 'Play chapter'}
              className="w-14 h-14 bg-brand-gold rounded-full flex items-center justify-center transition-transform active:scale-95 disabled:opacity-50"
            >
              {isGeneratingTTS ? (
                <Loader2 className="w-6 h-6 text-brand-bg animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-6 h-6 text-brand-bg fill-current" />
              ) : (
                <Play className="w-6 h-6 text-brand-bg fill-current ml-1" />
              )}
            </button>
            <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onEnded={handleAudioEnded} className="hidden" />
            <button
              type="button"
              onClick={() => goToChapter(nextChapter)}
              disabled={!nextChapter}
              aria-label="Next chapter"
              title={nextChapter ? `${nextChapter.book.name} ${nextChapter.chapter}` : undefined}
              className="w-11 h-11 rounded-full flex items-center justify-center transition-colors text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white disabled:opacity-30"
            >
              <SkipForward className="w-6 h-6" />
            </button>
          </div>

          {/* Progress */}
          <div className="flex items-center gap-3">
            <span className="text-brand-text-muted text-xs w-8 text-right shrink-0">{formatTime(currentTime)}</span>
            <div className="flex-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full relative">
              <div className="absolute top-0 left-0 bottom-0 bg-brand-gold rounded-full" style={{ width: `${progressPercent}%` }}></div>
              <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-brand-gold rounded-full shadow-[0_0_10px_rgba(212,165,55,0.5)] transition-all" style={{ left: `calc(${progressPercent}% - 6px)` }}></div>
            </div>
            <span className="text-brand-text-muted text-xs w-8 relative shrink-0">
              {formatTime(totalDuration)}
              {sleepTimer !== null && (
                <span className="absolute -top-4 right-0 text-[9px] text-brand-gold tracking-wider uppercase font-bold whitespace-nowrap flex items-center gap-1">
                  {sleepTimer !== null && (
                    <span className="flex items-center">
                      <Moon className="w-2.5 h-2.5 mr-0.5" />
                      {Math.ceil((sleepTimerRemaining || 0) / 60)}m
                    </span>
                  )}
                </span>
              )}
            </span>
          </div>

        </div>
      </main>

      {sheet === 'voice' && (
        <BottomSheet title="Voice" onClose={() => setSheet(null)}>
          <VoiceControls
            style={voiceStyle}
            onStyleChange={changeVoiceStyle}
            speed={playbackSpeed}
            onSpeedChange={setPlaybackSpeed}
            volume={mixSettings.voiceVolume}
            onVolumeChange={(voiceVolume) => setMixSettings({ ...mixSettings, voiceVolume })}
            pause={versePause}
            onPauseChange={setVersePause}
          />
          <h3 className="mt-7 mb-3 text-sm font-medium text-brand-light-text dark:text-white">
            Sleep timer
            {sleepTimerRemaining !== null && <span className="font-normal text-slate-600 dark:text-brand-text-muted">, stops in {Math.ceil(sleepTimerRemaining / 60)} min</span>}
          </h3>
          <div role="group" aria-label="Sleep timer" className="grid grid-cols-6 gap-1 rounded-full p-1 bg-slate-100 dark:bg-slate-900">
            {[null, 15, 30, 45, 60, 120].map((mins) => (
              <button
                key={mins ?? 'off'}
                type="button"
                aria-pressed={sleepTimer === mins}
                onClick={() => handleSleepTimerSelect(mins)}
                className={`min-h-9 rounded-full text-xs font-medium transition-colors ${sleepTimer === mins ? 'bg-brand-gold text-black' : 'text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
              >
                {mins === null ? 'Off' : mins >= 60 ? `${mins / 60}h` : `${mins}m`}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
      {sheet === 'sound' && (
        <BottomSheet title="Sound" onClose={() => setSheet(null)}>
          <MixPanel settings={mixSettings} onChange={setMixSettings} onDownload={handleDownloadMix} onUpgrade={() => onNavigate('subscription')} downloadStatus={downloadStatus} />
        </BottomSheet>
      )}

      {!isReadingMode && (
        <WatchView
          picture={picture}
          place={intro ? '' : `${currentBook?.name ?? 'Psalm'} ${currentChapter}${verses[currentIndex] ? `:${verses[currentIndex].number}` : ''}`}
          text={isLoading ? '' : intro?.replace(/\.$/, '') ?? verses[currentIndex]?.text ?? error}
          isPlaying={isPlaying}
          isPreparing={isGeneratingTTS}
          onToggle={handlePlayToggle}
          onPrevious={currentIndex > 0 ? () => readVerse(currentIndex - 1) : undefined}
          onNext={currentIndex + 1 < verses.length ? () => readVerse(currentIndex + 1) : undefined}
          onClose={() => setIsReadingMode(true)}
          sounds={<MixPanel settings={mixSettings} onChange={setMixSettings} onDownload={handleDownloadMix} onUpgrade={() => onNavigate('subscription')} downloadStatus={downloadStatus} />}
        />
      )}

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
                    saveBibleVersion(v.id);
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
        <BookPicker
          books={books}
          bookId={currentBook?.id}
          chapter={currentChapter}
          onPick={(book, chapter) => {
            playNextChapterRef.current = false;
            openAtRef.current = null; // a chapter picked by hand starts at its first verse
            setCurrentBook(book);
            setCurrentChapter(chapter);
            setShowBookPicker(false);
          }}
          onClose={() => setShowBookPicker(false)}
        />
      )}
    </div>
  );
}

