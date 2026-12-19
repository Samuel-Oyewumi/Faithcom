import type { ReactNode } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { AMBIENCE_BEDS, MUSIC_BEDS, MixSettings } from '../lib/audioMix';

interface MixPanelProps {
  settings: MixSettings;
  onChange: (s: MixSettings) => void;
  onDownload?: () => void;
  /** Progress text while a download is being prepared; null when idle. */
  downloadStatus?: string | null;
  accent?: 'gold' | 'amber';
  /** Extra controls shown above the background choices (e.g. confession repeats). */
  children?: ReactNode;
}

/** Background sound + instrumental picker with volume sliders, and a "Download mix" button. */
export function MixPanel({ settings, onChange, onDownload, downloadStatus = null, accent = 'gold', children }: MixPanelProps) {
  const accentCls = accent === 'gold' ? 'accent-brand-gold' : 'accent-brand-amber';
  const btn = accent === 'gold' ? 'bg-brand-gold' : 'bg-brand-amber';
  const selectCls =
    'flex-1 min-w-0 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-brand-light-text dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-gold';

  const row = (
    label: string,
    idKey: 'ambience' | 'music',
    volKey: 'ambienceVolume' | 'musicVolume',
    list: typeof AMBIENCE_BEDS,
  ) => (
    <div className="mb-4">
      <label htmlFor={`mix-${idKey}`} className="block text-xs text-brand-text-muted uppercase tracking-wider font-bold mb-2">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <select
          id={`mix-${idKey}`}
          value={settings[idKey]}
          onChange={(e) => onChange({ ...settings, [idKey]: e.target.value })}
          className={selectCls}
        >
          {list.map((b) => (
            <option key={b.id} value={b.id}>{b.label}</option>
          ))}
        </select>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings[volKey] * 100)}
          onChange={(e) => onChange({ ...settings, [volKey]: Number(e.target.value) / 100 })}
          disabled={settings[idKey] === 'none'}
          aria-label={`${label} volume`}
          className={`w-28 ${accentCls} disabled:opacity-40`}
        />
        <span className="text-xs text-brand-text-muted w-8 text-right">{Math.round(settings[volKey] * 100)}%</span>
      </div>
    </div>
  );

  return (
    <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800/50">
      {children}
      {row('Background', 'ambience', 'ambienceVolume', AMBIENCE_BEDS)}
      {row('Music', 'music', 'musicVolume', MUSIC_BEDS)}
      <p className="text-xs text-brand-text-muted mb-3">Plays softly under your voice when you press Play.</p>
      {onDownload && (
        <button
          type="button"
          onClick={onDownload}
          disabled={downloadStatus !== null}
          className={`w-full flex items-center justify-center gap-2 ${btn} text-black font-medium py-2.5 rounded-xl transition-opacity disabled:opacity-60`}
        >
          {downloadStatus !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {downloadStatus ?? 'Download mix (WAV)'}
        </button>
      )}
      <span className="sr-only" aria-live="polite">{downloadStatus ?? ''}</span>
    </div>
  );
}
