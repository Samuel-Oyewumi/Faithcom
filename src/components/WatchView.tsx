import { ReactNode, useEffect, useRef, useState } from 'react';
import { Loader2, Music, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { Picture } from '../lib/scenes';
import { MovingScene } from './MovingScene';
import { useBack } from '../lib/back';

const HIDE_AFTER_MS = 4000;

// Long verses are set smaller so that the whole verse is on the screen at once
const sizeFor = (length: number) =>
  length < 90 ? 'text-3xl sm:text-5xl' : length < 190 ? 'text-2xl sm:text-4xl' : length < 330 ? 'text-xl sm:text-3xl' : 'text-lg sm:text-2xl';

interface WatchViewProps {
  picture: Picture;
  place: string;
  text: string;
  isPlaying: boolean;
  isPreparing: boolean;
  onToggle: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  sounds: ReactNode;
}

/** The verse being read, projected over moving scenes that change as the reading goes on. */
export function WatchView({ picture, place, text, isPlaying, isPreparing, onToggle, onPrevious, onNext, onClose, sounds }: WatchViewProps) {
  const [awake, setAwake] = useState(0); // changes on every touch, which starts the hiding again
  const [hidden, setHidden] = useState(false);
  const [showSounds, setShowSounds] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => closeRef.current?.focus(), []);
  useBack(true, showSounds ? () => setShowSounds(false) : onClose);

  // While it reads, leave only the scripture and the scene
  useEffect(() => {
    setHidden(false);
    if (!isPlaying || showSounds) return;
    const timer = setTimeout(() => setHidden(true), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [awake, isPlaying, showSounds]);

  // Keep the phone's screen on while it reads
  useEffect(() => {
    if (!isPlaying || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const hold = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (over) got.release();
        else lock = got;
      } catch {
        // low battery or not allowed: the screen dims as usual
      }
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', hold);
      lock?.release();
    };
  }, [isPlaying]);

  const wake = () => setAwake((n) => n + 1);
  const controls = `transition-opacity duration-700 ${hidden ? 'opacity-0 pointer-events-none' : ''}`;
  const round = 'w-12 h-12 rounded-full flex items-center justify-center text-white disabled:opacity-30';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Watch"
      onPointerDown={wake}
      onPointerMove={(e) => e.pointerType === 'mouse' && wake()}
      onKeyDown={(e) => {
        wake();
        if (e.key === 'Escape') (showSounds ? () => setShowSounds(false) : onClose)();
      }}
      className={`dark fixed inset-0 z-40 overflow-hidden bg-[#0b0e1a] text-white flex flex-col ${hidden ? 'cursor-none' : ''}`}
    >
      <MovingScene picture={picture} />
      {/* Darkens the scene behind the words so they stay easy to read */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_100%_34%_at_50%_46%,rgba(5,7,16,0.6),rgba(5,7,16,0.42)_50%,rgba(5,7,16,0.08))]" />

      <div className={`relative flex justify-end p-4 ${controls}`}>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className={round}>
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0 overflow-y-auto scrollbar-hide flex px-7">
        <figure key={place} className="watch-verse m-auto max-w-3xl text-center py-4">
          <blockquote className={`font-serif leading-snug text-balance text-[#fbf6ea] whitespace-pre-line ${sizeFor(text.length)}`}>{text}</blockquote>
          <figcaption className="mt-6 text-base font-medium text-[#f0cd7c]">{place}</figcaption>
        </figure>
      </div>

      <div className={`relative flex items-center justify-center gap-5 p-6 pt-10 bg-gradient-to-t from-[#05070f]/85 via-[#05070f]/55 to-transparent ${controls}`}>
        <span className="w-12" />
        <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label="Previous verse" className={round}>
          <SkipBack className="w-6 h-6" />
        </button>
        <button type="button" onClick={onToggle} aria-label={isPlaying ? 'Pause' : 'Play'} className="w-16 h-16 rounded-full bg-brand-gold text-brand-bg flex items-center justify-center">
          {isPreparing ? <Loader2 className="w-7 h-7 animate-spin" /> : isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
        </button>
        <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next verse" className={round}>
          <SkipForward className="w-6 h-6" />
        </button>
        <button type="button" onClick={() => setShowSounds(!showSounds)} aria-label="Change the sound and scene" aria-expanded={showSounds} className={round}>
          <Music className="w-6 h-6" />
        </button>
      </div>

      {showSounds && (
        <div className="relative w-[calc(100%-2rem)] max-w-sm mx-auto mb-4 max-h-[55vh] overflow-y-auto scrollbar-hide bg-brand-surface rounded-3xl px-5 pt-2 pb-5">
          <div className="flex justify-end">
            <button type="button" onClick={() => setShowSounds(false)} className="min-h-11 px-2 text-sm font-medium text-brand-gold">Done</button>
          </div>
          {sounds}
        </div>
      )}
    </div>
  );
}
