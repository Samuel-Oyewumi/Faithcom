import { isApp } from '../lib/api'; // saving a file from the phone app is not built yet
import { isPro } from '../lib/plan';
import { useBack } from '../lib/back';
import { useEffect, useRef, useState } from 'react';
import { AudioLines, ChevronDown, CloudRain, Download, Heart, Loader2, Lock, LucideIcon, Minus, Moon, Pause, Pencil, Play, Plus, Repeat, SkipBack, SkipForward, Trash2 } from 'lucide-react';
import { AMBIENCE_BEDS, MUSIC_BEDS } from '../lib/audioMix';
import { useOwnSounds } from '../lib/ownSounds';
import { Confession, confessionName, isOwnConfession } from '../lib/confessionsStore';
import { ConfessionPlayerState, MAX_REPEATS } from '../lib/useConfessionPlayer';
import { VOICE_STYLES } from '../lib/voiceStyle';
import { MixPanel } from './MixPanel';
import { VoiceControls } from './VoiceControls';
import { accentText, chip, focusRing, iconButton, muted, strong } from './confessionUi';

type Tool = 'repeat' | 'voice' | 'sounds' | 'sleep';

interface ConfessionPlayerProps {
  player: ConfessionPlayerState;
  confession: Confession;
  favourite: boolean;
  onFavourite: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRecordVoice: () => void;
  onUpgrade: () => void;
}

// Long confessions step down in size so most of them fit without scrolling.
const SIZES = ['text-4xl leading-tight', 'text-3xl leading-snug', 'text-2xl leading-snug', 'text-xl leading-relaxed', 'text-lg leading-relaxed'];
const wordSize = (length: number, toolOpen: boolean) =>
  SIZES[(length < 100 ? 0 : length < 220 ? 1 : length < 420 ? 2 : 3) + (toolOpen ? 1 : 0)];

/** One segment per repeat; a single line when there are too many to tell apart. */
function RepeatProgress({ player }: { player: ConfessionPlayerState }) {
  const { repeatCount, untilStopped, done, progress, phase } = player;
  const inRepeat = phase === 'waiting' ? 0 : progress;
  const track = 'h-1 flex-1 rounded-full bg-stone-300 dark:bg-slate-800 overflow-hidden';
  const fill = (amount: number) => (
    <div className="h-full w-full bg-brand-amber origin-left transition-transform duration-200 ease-out" style={{ transform: `scaleX(${amount})` }} />
  );
  if (untilStopped) return <div className={track}>{fill(progress)}</div>;
  if (repeatCount > 21) return <div className={track}>{fill(Math.min(1, (done + (done < repeatCount ? inRepeat : 0)) / repeatCount))}</div>;
  return (
    <div className="flex gap-1">
      {Array.from({ length: repeatCount }, (_, i) => (
        <div key={i} className={track}>{fill(i < done ? 1 : i === done ? inRepeat : 0)}</div>
      ))}
    </div>
  );
}

export function ConfessionPlayer({ player, confession, favourite, onFavourite, onPrevious, onNext, onClose, onEdit, onDelete, onRecordVoice, onUpgrade }: ConfessionPlayerProps) {
  const { phase, playing, problem, reason, done, repeatCount, untilStopped, myTurn, pauseSeconds, mix, sleepSeconds, downloadStatus } = player;
  const [tool, setTool] = useState<Tool | null>(null);
  useBack(true, tool ? () => setTool(null) : onClose);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Behave like a real dialog: hold focus and page scroll, Escape closes, focus returns.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === dialogRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const yourTurn = phase === 'waiting' && myTurn;
  const finished = phase === 'idle' && !untilStopped && done >= repeatCount;
  const position = untilStopped ? `Time ${done + 1}` : `${Math.min(done + 1, repeatCount)} of ${repeatCount}`;
  const status =
    phase === 'loading' ? 'Preparing your voice…'
      : yourTurn ? 'Your turn. Say it aloud.'
        : phase === 'waiting' ? `${done} said`
          : phase === 'speaking' ? position
            : finished ? (done === 1 ? 'Said once' : `Said ${done} times`)
              : done > 0 || player.progress > 0 ? `Paused at ${position}`
                : '';

  const own = useOwnSounds();
  const bed = [mix.ambience, mix.music].filter((id) => id !== 'none').map((id) => [...AMBIENCE_BEDS, ...MUSIC_BEDS, ...own].find((b) => b.id === id)).find(Boolean);
  const tools: { id: Tool; icon: LucideIcon; label: string; value: string }[] = [
    { id: 'repeat', icon: Repeat, label: 'Repeat', value: untilStopped ? 'Until I stop' : repeatCount === 1 ? 'Once' : `${repeatCount} times` },
    { id: 'voice', icon: AudioLines, label: 'Voice', value: player.buildUp ? 'Build up' : VOICE_STYLES.find((s) => s.id === player.style)!.label },
    { id: 'sounds', icon: CloudRain, label: 'Sounds', value: bed ? bed.label : 'Off' },
    { id: 'sleep', icon: Moon, label: 'Sleep', value: sleepSeconds === null ? 'Off' : `${Math.ceil(sleepSeconds / 60)} min` },
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={confessionName(confession)}
      tabIndex={-1}
      className="player-enter fixed inset-0 z-[60] flex flex-col bg-brand-light-bg dark:bg-brand-bg outline-none [color-scheme:light] dark:[color-scheme:dark] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <header className="w-full max-w-lg mx-auto flex items-center px-3 pt-3">
        <button type="button" onClick={onClose} aria-label="Back to the list" title="Back to the list" className={iconButton}>
          <ChevronDown className="w-6 h-6" />
        </button>
        <span className="flex-1" />
        {isOwnConfession(confession.id) && (
          <>
            <button type="button" onClick={onDelete} aria-label="Delete" title="Delete" className={iconButton}><Trash2 className="w-5 h-5" /></button>
            <button type="button" onClick={onEdit} aria-label="Edit" title="Edit" className={iconButton}><Pencil className="w-5 h-5" /></button>
          </>
        )}
        {!isApp && (<button
          type="button"
          onClick={isPro() ? player.download : onUpgrade}
          disabled={downloadStatus !== null}
          aria-label={isPro() ? 'Download MP3' : 'Download MP3 with Pro'}
          title={isPro() ? 'Download MP3' : 'Download MP3 with Pro'}
          className={`${iconButton} relative ${downloadStatus ? 'text-xs font-medium tabular-nums' : ''}`}
        >
          {downloadStatus === null ? <><Download className="w-5 h-5" />{!isPro() && <Lock className="absolute right-1.5 bottom-1.5 w-3 h-3" />}</> : downloadStatus.endsWith('%') ? downloadStatus : <Loader2 className="w-5 h-5 animate-spin" />}
        </button>)}
        <button type="button" onClick={onFavourite} aria-label="Favourite" aria-pressed={favourite} title="Favourite" className={iconButton}>
          <Heart className={`w-5 h-5 ${favourite ? 'fill-brand-amber text-brand-amber' : ''}`} />
        </button>
      </header>

      {/* The words. They turn amber when it is the listener's turn to speak. */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        <div className="min-h-full w-full max-w-lg mx-auto px-6 py-4 flex items-center">
          <p className={`font-serif text-balance break-words w-full transition-colors duration-500 ${wordSize(confession.text.length, tool !== null)} ${yourTurn ? accentText : strong}`}>
            {confession.text}
          </p>
        </div>
      </div>

      <div className="w-full max-w-lg mx-auto px-6">
        {problem ? (
          <div role="alert" className={`text-sm mb-4 flex items-center justify-between gap-4 ${strong}`}>
            <span>
              {problem === 'no-voice' ? 'Record your voice first, so this can be spoken in it.'
                : reason ? reason
                : problem === 'download' ? "The MP3 could not be made. Check your connection and try again."
                  : 'Your voice could not be prepared. Check your connection and try again.'}
            </span>
            <button type="button" onClick={problem === 'no-voice' ? onRecordVoice : problem === 'download' ? player.download : () => player.start(confession)} className={`${chip(true)} flex-shrink-0`}>
              {problem === 'no-voice' ? 'Record voice' : 'Try again'}
            </button>
          </div>
        ) : (
          <p role="status" className={`h-6 mb-2 text-sm font-medium tabular-nums ${yourTurn ? accentText : muted}`}>{status}</p>
        )}
        <RepeatProgress player={player} />

        <div className={`flex items-center justify-center gap-8 ${tool ? 'py-3' : 'py-5'}`}>
          <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label="Previous confession" className={iconButton}><SkipBack className="w-6 h-6" /></button>
          <button
            type="button"
            onClick={player.toggle}
            aria-label={playing ? 'Pause' : phase === 'loading' ? 'Cancel' : 'Play'}
            className={`${tool ? 'w-14 h-14' : 'w-18 h-18'} rounded-full bg-brand-amber text-black flex items-center justify-center transition-transform active:scale-95 ${focusRing}`}
          >
            {phase === 'loading' ? <Loader2 className="w-7 h-7 animate-spin" /> : playing ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 ml-1 fill-current" />}
          </button>
          <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next confession" className={iconButton}><SkipForward className="w-6 h-6" /></button>
        </div>
      </div>

      {tool && (
        <div id="confession-tool" className="w-full max-w-lg mx-auto px-6 pb-4 max-h-[34dvh] overflow-y-auto scrollbar-hide [&>div]:mt-0 [&>div]:pt-0 [&>div]:border-0">
          {tool === 'repeat' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="How many times">
                {[1, 3, 7, 21].map((n) => (
                  <button key={n} type="button" aria-pressed={!untilStopped && repeatCount === n} onClick={() => { player.setUntilStopped(false); player.setRepeatCount(n); }} className={`${chip(!untilStopped && repeatCount === n)} tabular-nums px-3! min-w-11 justify-center`}>
                    {n}
                  </button>
                ))}
                <button type="button" aria-pressed={untilStopped} onClick={() => player.setUntilStopped(!untilStopped)} className={chip(untilStopped)}>Until I stop</button>
              </div>
              {!untilStopped && (
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${muted}`}>Another number</span>
                  <div className="flex items-center">
                    <button type="button" aria-label="Fewer times" disabled={repeatCount <= 1} onClick={() => player.setRepeatCount(repeatCount - 1)} className={iconButton}><Minus className="w-5 h-5" /></button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_REPEATS}
                      value={repeatCount}
                      onChange={(e) => player.setRepeatCount(Number(e.target.value))}
                      aria-label="Times to say it"
                      className={`number-plain w-12 h-11 bg-transparent text-center text-base font-medium tabular-nums rounded-lg ${strong} ${focusRing}`}
                    />
                    <button type="button" aria-label="More times" disabled={repeatCount >= MAX_REPEATS} onClick={() => player.setRepeatCount(repeatCount + 1)} className={iconButton}><Plus className="w-5 h-5" /></button>
                  </div>
                </div>
              )}
              <label className="flex items-center justify-between gap-4 min-h-11 cursor-pointer">
                <span>
                  <span className={`block text-sm font-medium ${strong}`}>My turn</span>
                  <span className={`block text-sm ${muted}`}>Leave time for me to say it</span>
                </span>
                <input type="checkbox" role="switch" checked={myTurn} onChange={(e) => player.setMyTurn(e.target.checked)} className={`switch ${focusRing}`} />
              </label>
              <label className="flex items-center justify-between gap-4 min-h-11 cursor-pointer">
                <span>
                  <span className={`block text-sm font-medium ${strong}`}>Build up</span>
                  <span className={`block text-sm ${muted}`}>Start steady and grow more intense</span>
                </span>
                <input type="checkbox" role="switch" checked={player.buildUp} onChange={(e) => player.setBuildUp(e.target.checked)} className={`switch ${focusRing}`} />
              </label>
              {!myTurn && (
                <label className="flex items-center gap-4">
                  <span className={`text-sm ${muted}`}>Pause between</span>
                  <input type="range" min={0} max={10} step={0.5} value={pauseSeconds} onChange={(e) => player.setPauseSeconds(Number(e.target.value))} className="flex-1 min-w-0 accent-brand-amber" />
                  <span className={`text-sm w-10 text-right tabular-nums ${strong}`}>{pauseSeconds}s</span>
                </label>
              )}
            </div>
          )}
          {tool === 'voice' && <VoiceControls style={player.buildUp ? null : player.style} onStyleChange={player.setStyle} speed={player.speed} onSpeedChange={player.setSpeed} volume={mix.voiceVolume} onVolumeChange={(voiceVolume) => player.setMix({ ...mix, voiceVolume })} accent="amber" />}
          {tool === 'sounds' && <MixPanel settings={mix} onChange={player.setMix} onUpgrade={onUpgrade} accent="amber" />}
          {tool === 'sleep' && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Stop after">
              {[null, 15, 30, 45, 60, 120].map((m) => {
                const on = m === null ? sleepSeconds === null : sleepSeconds !== null && Math.ceil(sleepSeconds / 60) === m;
                return (
                  <button key={m ?? 'off'} type="button" aria-pressed={on} onClick={() => player.setSleepSeconds(m === null ? null : m * 60)} className={chip(on)}>
                    {m === null ? 'Off' : m < 60 ? `${m} min` : m === 60 ? '1 hour' : '2 hours'}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="w-full max-w-lg mx-auto grid grid-cols-4 gap-1 px-3 pb-3">
        {tools.map(({ id, icon: Icon, label, value }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTool(tool === id ? null : id)}
            aria-expanded={tool === id}
            aria-controls="confession-tool"
            className={`min-w-0 rounded-2xl py-3 px-1 flex flex-col items-center transition-colors ${focusRing} ${tool === id ? 'bg-brand-light-surface dark:bg-brand-surface' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/40'}`}
          >
            <Icon className={`w-5 h-5 mb-2 ${tool === id ? accentText : muted}`} />
            <span className={`text-sm font-medium ${strong}`}>{label}</span>
            <span className={`text-xs w-full text-center truncate ${muted}`}>{value}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
