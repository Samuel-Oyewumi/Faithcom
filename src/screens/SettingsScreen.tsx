import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, CircleArrowDown, CloudUpload, History, Mic, Server, Shield, SlidersHorizontal, Sparkles, UserCircle } from 'lucide-react';
import { ScreenType } from '../types';
import { AccountPanel } from '../components/AccountPanel';
import { BottomSheet } from '../components/BottomSheet';
import { VoiceControls } from '../components/VoiceControls';
import { forgetAccountHere, useAccount } from '../lib/account';
import { getServer, isApp, saveServer } from '../lib/api';
import { loadMixSettings, saveMixSettings } from '../lib/audioMix';
import { clearSearchHistory, getSearchHistory } from '../lib/searchHistory';
import { clearSavedText, clearSavedVoice, savedVoiceSize } from '../lib/offline';
import { deleteAllOwnSounds } from '../lib/ownSounds';
import { forgetConfessionAudio } from '../lib/useConfessionPlayer';
import { asVoiceStyle } from '../lib/voiceStyle';

interface SettingsScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const card = 'w-full bg-brand-light-surface dark:bg-brand-surface shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800/50 p-4 rounded-xl flex items-center justify-between gap-3';
const iconCls = 'text-brand-gold w-5 h-5 flex-shrink-0';
const heading = 'text-sm font-medium text-slate-600 dark:text-brand-text-muted mt-8 mb-2 px-4';

function Row({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${card} hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors`}>
      <span className="flex items-center gap-3 text-brand-light-text dark:text-white font-medium text-sm">{icon}{label}</span>
      <ChevronRight className="w-4 h-4 text-brand-text-muted" />
    </button>
  );
}

interface StoredRowProps {
  icon: ReactNode;
  label: string;
  detail: string;
  canClear: boolean;
  question: string;
  onClear: () => void;
}

/** Something kept on this device, with a way to delete it that asks first. */
function StoredRow({ icon, label, detail, canClear, question, onClear }: StoredRowProps) {
  const [asking, setAsking] = useState(false);
  const button = 'min-h-11 px-3 text-sm font-medium';
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        {icon}
        <div role="status">
          <p className="text-brand-light-text dark:text-white font-medium text-sm">{asking ? question : label}</p>
          <p className="text-slate-600 dark:text-brand-text-muted text-sm">{detail}</p>
        </div>
      </div>
      {asking ? (
        <div className="flex gap-1 -my-2 -mr-2">
          <button type="button" onClick={() => setAsking(false)} className={`${button} text-brand-light-text dark:text-white`}>Keep</button>
          <button type="button" onClick={() => { onClear(); setAsking(false); }} className={`${button} text-red-700 dark:text-red-400`}>Delete</button>
        </div>
      ) : canClear && (
        <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => setAsking(true)} className={`${button} -my-2 -mr-2 text-brand-light-text dark:text-white`}>Clear</button>
      )}
    </div>
  );
}

/** The same choices as the Voice panel on the reading page, saved as they are changed. */
function ReadingVoice() {
  const [style, setStyle] = useState(() => asVoiceStyle(localStorage.getItem('faithcom-reading-style')));
  const [speed, setSpeed] = useState(() => Number(localStorage.getItem('faithcom-playback-speed')) || 1);
  const [pause, setPause] = useState(() => Number(localStorage.getItem('faithcom-verse-pause') ?? 2));
  const [volume, setVolume] = useState(() => loadMixSettings().voiceVolume);
  return (
    <VoiceControls
      style={style}
      onStyleChange={(v) => { setStyle(v); localStorage.setItem('faithcom-reading-style', v); }}
      speed={speed}
      onSpeedChange={(v) => { setSpeed(v); localStorage.setItem('faithcom-playback-speed', String(v)); }}
      volume={volume}
      onVolumeChange={(v) => { setVolume(v); saveMixSettings({ ...loadMixSettings(), voiceVolume: v }); }}
      pause={pause}
      onPauseChange={(v) => { setPause(v); localStorage.setItem('faithcom-verse-pause', String(v)); }}
    />
  );
}

async function deleteEverything() {
  if (!confirm('Delete your name, confessions, notes, sounds and saved recordings from this device? This cannot be undone.')) return;
  try {
    await forgetAccountHere();
    await Promise.all([clearSavedVoice(), clearSavedText(), deleteAllOwnSounds()]);
    localStorage.clear();
    location.reload();
  } catch (e) {
    console.error(e);
    alert('Not everything could be deleted. Please try again.');
  }
}

export function SettingsScreen({ onNavigate }: SettingsScreenProps) {
  const [sheet, setSheet] = useState<'voice' | 'account' | 'privacy' | 'server' | null>(null);
  const { account } = useAccount();
  const [server, setServer] = useState(getServer);
  const [searchCount, setSearchCount] = useState(() => getSearchHistory().length);
  const [saved, setSaved] = useState({ count: 0, bytes: 0 });
  useEffect(() => { savedVoiceSize().then(setSaved).catch((e) => console.error('Could not check what is saved', e)); }, []);

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col pb-24">
      <header className="flex justify-between items-center p-6 border-b border-slate-200 dark:border-slate-800/50">
        <button type="button" aria-label="Back" onClick={() => onNavigate('home')} className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-gold">Settings</h1>
        <div className="w-6 h-6"></div>
      </header>

      <main className="flex-1 px-6 pb-6 flex flex-col items-center">
        <div className="w-full max-w-md space-y-2">
          <h2 className={heading}>Your voice</h2>
          <Row icon={<Mic className={iconCls} />} label="Voice re-record" onClick={() => onNavigate('clone')} />
          <Row icon={<SlidersHorizontal className={iconCls} />} label="Reading style, speed and pauses" onClick={() => setSheet('voice')} />

          <h2 className={heading}>You</h2>
          <Row icon={<CloudUpload className={iconCls} />} label={!account ? 'Sign in with Google' : account.ended ? 'Account: sign in again' : 'Account'} onClick={() => setSheet('account')} />
          <Row icon={<UserCircle className={iconCls} />} label="Name and appearance" onClick={() => onNavigate('profile')} />
          <Row icon={<Sparkles className={iconCls} />} label="Faithcom Pro" onClick={() => onNavigate('subscription')} />

          <h2 className={heading}>On this device</h2>
          <StoredRow
            icon={<History className={iconCls} />}
            label="Search history"
            detail={searchCount === 0 ? 'Nothing saved' : `${searchCount} ${searchCount === 1 ? 'search' : 'searches'} saved`}
            canClear={searchCount > 0}
            question="Delete all of them?"
            onClear={() => { clearSearchHistory(); setSearchCount(0); }}
          />
          <StoredRow
            icon={<CircleArrowDown className={iconCls} />}
            label="Saved for offline"
            detail={saved.count === 0 ? 'Nothing saved' : `${saved.count} ${saved.count === 1 ? 'recording' : 'recordings'}, ${(saved.bytes / 1024 / 1024).toFixed(1)}\u00a0MB`}
            canClear={saved.count > 0}
            question="Delete recordings?"
            onClear={() => clearSavedVoice().then(() => { forgetConfessionAudio(); setSaved({ count: 0, bytes: 0 }); }).catch((e) => { console.error(e); alert('They could not be deleted. Please try again.'); })}
          />
          <Row icon={<Shield className={iconCls} />} label="Privacy and your data" onClick={() => setSheet('privacy')} />
          {isApp && <Row icon={<Server className={iconCls} />} label="Voice server (test version)" onClick={() => setSheet('server')} />}
        </div>
      </main>

      {sheet === 'voice' && <BottomSheet title="Reading" onClose={() => setSheet(null)}><ReadingVoice /></BottomSheet>}
      {sheet === 'account' && <BottomSheet title="Account" onClose={() => setSheet(null)}><AccountPanel /></BottomSheet>}
      {sheet === 'privacy' && (
        <BottomSheet title="Privacy and your data" onClose={() => setSheet(null)}>
          <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <p><strong className="block font-medium text-brand-light-text dark:text-white">Your voice</strong>Your recording is sent to Fish Audio, the service that makes your reading voice, and the voice is kept in Faithcom’s private account there.</p>
            <p><strong className="block font-medium text-brand-light-text dark:text-white">What you listen to</strong>The words of a verse or confession are sent to Fish Audio the first time your voice reads them.</p>
            <p><strong className="block font-medium text-brand-light-text dark:text-white">Everything else</strong>{account ? 'Your name, email, confessions, notes, bookmarks, listening counts, settings and the link to your voice are kept in your FaithCom account, at Supabase in Ireland. Searches, saved recordings and own sounds stay on this device.' : 'Your name, confessions, notes, bookmarks, searches and own sounds stay on this device. If you sign in with Google, all but the searches and sounds are also kept in your account.'}</p>
          </div>
          <button type="button" onClick={deleteEverything} className="w-full min-h-12 mt-6 rounded-xl border border-red-700/40 dark:border-red-400/40 text-sm font-medium text-red-700 dark:text-red-400">Delete everything on this device</button>
          <p className="mt-3 text-sm text-slate-600 dark:text-brand-text-muted">This does not delete the voice kept at Fish Audio{account ? ', or your account. To delete that too, open Account first' : ''}.</p>
        </BottomSheet>
      )}
      {sheet === 'server' && (
        <BottomSheet title="Voice server" onClose={() => setSheet(null)}>
          <label className="block text-sm text-slate-700 dark:text-slate-300">
            The address of the computer running Faithcom, on the same Wi-Fi.
            <input
              type="url"
              value={server}
              onChange={(e) => setServer(e.target.value)}
              onBlur={() => { saveServer(server); setServer(getServer()); }}
              placeholder="192.168.0.3:3000"
              className="w-full mt-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-base text-brand-light-text dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-gold"
            />
          </label>
        </BottomSheet>
      )}
    </div>
  );
}
