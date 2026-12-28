import { useRef, useState, type ReactNode } from 'react';
import { Download, Loader2, Lock, Trash2, Upload } from 'lucide-react';
import { AMBIENCE_BEDS, MUSIC_BEDS, MixSettings } from '../lib/audioMix';
import { isApp } from '../lib/api';
import { countUpload, isPro, uploadsLeft } from '../lib/plan';
import { PercentInput } from './PercentInput';
import { addOwnSound, deleteOwnSound, OwnSound, useOwnSounds } from '../lib/ownSounds';

interface MixPanelProps {
  settings: MixSettings;
  onChange: (s: MixSettings) => void;
  onDownload?: () => void;
  /** Opens the Pro page. */
  onUpgrade: () => void;
  /** Progress text while a download is being prepared; null when idle. */
  downloadStatus?: string | null;
  accent?: 'gold' | 'amber';
  /** Extra controls shown above the background choices (e.g. confession repeats). */
  children?: ReactNode;
}

/** Background sound + instrumental picker with volume sliders, the user's own sounds, and a "Download MP3" button. */
export function MixPanel({ settings, onChange, onDownload, onUpgrade, downloadStatus = null, accent = 'gold', children }: MixPanelProps) {
  const own = useOwnSounds();
  const left = uploadsLeft(own.length);
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  const latest = useRef(settings);
  latest.current = settings; // volumes may move while a file is being saved

  const accentCls = accent === 'gold' ? 'accent-brand-gold' : 'accent-brand-amber';
  const btn = accent === 'gold' ? 'bg-brand-gold' : 'bg-brand-amber';
  const selectCls =
    'flex-1 min-w-0 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-brand-light-text dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-gold';

  const add = async (file: File | undefined) => {
    if (!file) return;
    setProblem('');
    setAdding(true);
    try {
      const kept = own.length;
      const sound = await addOwnSound(file);
      countUpload(kept);
      onChange({ ...latest.current, music: sound.id }); // use it straight away
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const remove = async (sound: OwnSound) => {
    if (!confirm(`Remove "${sound.label}" from FaithCom? The original file on your device stays.`)) return;
    try {
      await deleteOwnSound(sound.id);
      const s = latest.current;
      onChange({ ...s, ambience: s.ambience === sound.id ? 'none' : s.ambience, music: s.music === sound.id ? 'none' : s.music });
    } catch (e) {
      console.error(e);
      setProblem('That sound could not be removed. Please try again.');
    }
  };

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
          {own.length > 0 && (
            <optgroup label="Your sounds">
              {own.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </optgroup>
          )}
        </select>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings[volKey] * 100)}
          onChange={(e) => onChange({ ...settings, [volKey]: Number(e.target.value) / 100 })}
          disabled={settings[idKey] === 'none'}
          aria-label={`${label} volume`}
          className={`w-20 ${accentCls} disabled:opacity-40`}
        />
        <PercentInput
          label={`${label} volume`}
          max={100}
          value={Math.round(settings[volKey] * 100)}
          onChange={(percent) => onChange({ ...settings, [volKey]: percent / 100 })}
          disabled={settings[idKey] === 'none'}
        />
      </div>
    </div>
  );

  return (
    <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800/50">
      {children}
      {row('Background', 'ambience', 'ambienceVolume', AMBIENCE_BEDS)}
      {row('Music', 'music', 'musicVolume', MUSIC_BEDS)}

      {own.length > 0 && (
        <ul className="mb-2" aria-label="Your sounds">
          {own.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-sm text-brand-light-text dark:text-white">
              <span className="flex-1 min-w-0 truncate">{s.label}</span>
              <span className="text-slate-600 dark:text-brand-text-muted tabular-nums">
                {Math.floor(s.duration / 60)}:{String(Math.floor(s.duration % 60)).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => remove(s)}
                aria-label={`Remove ${s.label}`}
                className="w-11 h-11 -mr-3 flex items-center justify-center rounded-full text-slate-600 dark:text-brand-text-muted hover:text-brand-light-text dark:hover:text-white"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg"
        aria-label="Sound file"
        className="hidden"
        onChange={(e) => {
          add(e.target.files?.[0]);
          e.target.value = ''; // the same file can be chosen again
        }}
      />
      <button
        type="button"
        onClick={() => (left > 0 ? fileRef.current?.click() : onUpgrade())}
        disabled={adding}
        className="w-full min-h-11 flex items-center justify-center gap-2 border border-slate-300 dark:border-slate-700 text-brand-light-text dark:text-white text-sm font-medium rounded-xl mb-2 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors disabled:opacity-60"
      >
        {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : left > 0 ? <Upload className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
        {adding ? 'Adding…' : left > 0 ? 'Add your own sound' : 'Add more sounds with Pro'}
      </button>
      {problem && <p role="alert" className="text-sm text-red-700 dark:text-red-400 mb-2">{problem}</p>}
      <p className="text-xs text-slate-600 dark:text-brand-text-muted mb-3">Plays softly under your voice when you press Play. Sounds you add stay on this device.{Number.isFinite(left) && left > 0 && ` You can add ${left} more for free.`}</p>

      {onDownload && !isApp && (/* saving a file from the phone app is not built yet */
        <button
          type="button"
          onClick={isPro() ? onDownload : onUpgrade}
          disabled={downloadStatus !== null}
          className={`w-full flex items-center justify-center gap-2 ${btn} text-black font-medium py-2.5 rounded-xl transition-opacity disabled:opacity-60`}
        >
          {downloadStatus !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : isPro() ? <Download className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          {downloadStatus ?? (isPro() ? 'Download MP3' : 'Download MP3 with Pro')}
        </button>
      )}
      <span className="sr-only" aria-live="polite">{downloadStatus ?? ''}</span>
    </div>
  );
}
