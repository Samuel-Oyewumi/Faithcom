import { VOICE_STYLES, VoiceStyle } from '../lib/voiceStyle';
import { PercentInput } from './PercentInput';

interface VoiceControlsProps {
  /** null when no single style is in use (a confession that builds up). */
  style: VoiceStyle | null;
  onStyleChange: (style: VoiceStyle) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  /** 0..2, where 1 is normal. Only the voice; the background has its own sliders. */
  volume: number;
  onVolumeChange: (volume: number) => void;
  /** Seconds of quiet between verses; leave out where it does not apply. */
  pause?: number;
  onPauseChange?: (seconds: number) => void;
  accent?: 'gold' | 'amber';
}

/** Reading style, voice volume, speed and pause between verses. */
export function VoiceControls({ style, onStyleChange, speed, onSpeedChange, volume, onVolumeChange, pause, onPauseChange, accent = 'gold' }: VoiceControlsProps) {
  const active = accent === 'gold' ? 'bg-brand-gold text-black' : 'bg-brand-amber text-black';
  const range = accent === 'gold' ? 'accent-brand-gold' : 'accent-brand-amber';
  const label = 'text-xs text-brand-text-muted w-20 flex-shrink-0';
  return (
    <div className="w-full pt-4 mt-4 border-t border-slate-200 dark:border-slate-800/50 space-y-3">
      <div role="group" aria-label="Reading style" className="flex gap-1 bg-slate-100 dark:bg-slate-900 rounded-full p-1">
        {VOICE_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={style === s.id}
            onClick={() => style !== s.id && onStyleChange(s.id)}
            className={`flex-1 py-1.5 rounded-full text-xs font-medium transition-colors ${style === s.id ? active : 'text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-3">
        <span className={label}>Voice volume</span>
        <input
          type="range"
          min={0}
          max={200}
          value={Math.round(volume * 100)}
          onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
          aria-label="Voice volume"
          className={`flex-1 min-w-0 ${range}`}
        />
        <PercentInput label="Voice volume" max={200} value={Math.round(volume * 100)} onChange={(percent) => onVolumeChange(percent / 100)} />
      </label>
      <label className="flex items-center gap-3">
        <span className={label}>Speed</span>
        <input
          type="range"
          min={0.5}
          max={2}
          step={0.05}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          aria-label="Voice speed"
          className={`flex-1 min-w-0 ${range}`}
        />
        <span className="text-xs text-brand-text-muted w-10 text-right tabular-nums">{speed.toFixed(2)}x</span>
      </label>
      {pause !== undefined && onPauseChange && (
        <label className="flex items-center gap-3">
          <span className={label}>Verse pause</span>
          <input
            type="range"
            min={0}
            max={8}
            step={0.5}
            value={pause}
            onChange={(e) => onPauseChange(Number(e.target.value))}
            aria-label="Pause between verses"
            className={`flex-1 min-w-0 ${range}`}
          />
          <span className="text-xs text-brand-text-muted w-10 text-right tabular-nums">{pause}s</span>
        </label>
      )}
    </div>
  );
}
