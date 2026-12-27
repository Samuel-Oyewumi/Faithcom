import { useEffect, useRef, useState } from 'react';
import { Heart, Loader2, LucideIcon, Menu, Pause, PenLine, Play, UserCircle, X } from 'lucide-react';
import { ScreenType } from '../types';
import { Confession, confessionHandoff, confessionName, deleteConfession, getConfessions, getFavourites, isOwnConfession, saveConfession, toggleFavourite } from '../lib/confessionsStore';
import { useConfessionPlayer } from '../lib/useConfessionPlayer';
import { ConfessionPlayer } from '../components/ConfessionPlayer';
import { accentText, CATEGORIES, categoryOf, chip, focusRing, iconButton, muted, strong } from '../components/confessionUi';

interface ConfessionScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const newestFirst = (a: Confession, b: Confession) => Number(b.id.replace('custom-', '')) - Number(a.id.replace('custom-', ''));

export function ConfessionScreen({ onNavigate }: ConfessionScreenProps) {
  const [confessions, setConfessions] = useState(getConfessions);
  const [favourites, setFavourites] = useState(getFavourites);
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(false);
  const [deleted, setDeleted] = useState<Confession | null>(null);
  const player = useConfessionPlayer();
  const { active, phase, playing } = player;

  // Just written or edited: show it, ready to play
  const handoffRef = useRef(confessionHandoff.openId);
  useEffect(() => {
    const written = handoffRef.current ? confessions[handoffRef.current] : null;
    confessionHandoff.openId = null;
    if (written) {
      player.open(written);
      setExpanded(true);
    }
  }, []);

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), 8000);
    return () => clearTimeout(timer);
  }, [deleted]);

  const everything = Object.values(confessions) as Confession[];
  const own = everything.filter((c) => isOwnConfession(c.id)).sort(newestFirst);
  const all = [...own, ...everything.filter((c) => !isOwnConfession(c.id))];
  const filters: { id: string; label: string; icon?: LucideIcon; test: (c: Confession) => boolean }[] = [
    { id: 'all', label: 'All', test: () => true },
    ...(favourites.some((id) => confessions[id]) ? [{ id: 'favourites', label: 'Favourites', icon: Heart, test: (c: Confession) => favourites.includes(c.id) }] : []),
    ...(own.length ? [{ id: 'own', label: 'Mine', icon: PenLine, test: (c: Confession) => isOwnConfession(c.id) }] : []),
    ...CATEGORIES.map((k) => ({ ...k, test: (c: Confession) => c.category === k.id })),
  ];
  const current = filters.find((f) => f.id === filter) ?? filters[0];
  const shown = all.filter(current.test);

  const at = active ? shown.findIndex((c) => c.id === active.id) : -1;
  const goTo = (c: Confession | undefined) =>
    c && (() => (playing || phase === 'loading' ? player.start(c) : player.open(c)));

  const write = (editId: string | null) => {
    confessionHandoff.editId = editId;
    onNavigate('create-confession');
  };

  const remove = (c: Confession) => {
    player.stop();
    setExpanded(false);
    deleteConfession(c.id);
    setConfessions(getConfessions());
    setDeleted(c);
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg pb-44">
      <audio {...player.audioProps} className="hidden" />

      <header className="flex justify-between items-center p-6">
        <button type="button" aria-label="Open menu" onClick={() => onNavigate('settings')} className={`${accentText} p-2.5 -m-2.5 rounded-full ${focusRing}`}><Menu className="w-6 h-6" /></button>
        <p className={`text-xl font-serif ${accentText}`}>Faithcom</p>
        <button type="button" aria-label="Open profile" onClick={() => onNavigate('profile')} className={`${accentText} p-2.5 -m-2.5 rounded-full ${focusRing}`}><UserCircle className="w-6 h-6" /></button>
      </header>

      <main className="w-full max-w-lg mx-auto px-6">
        <div className="flex items-center justify-between gap-4 mt-2 mb-6">
          <h1 className={`text-3xl font-serif ${strong}`}>Confessions</h1>
          <button type="button" onClick={() => write(null)} className={chip(true)}><PenLine className="w-4 h-4" /> Write</button>
        </div>

        <div className="flex gap-2 mb-2 -mx-6 px-6 py-1 overflow-x-auto scrollbar-hide" role="group" aria-label="Show">
          {filters.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={current.id === id} onClick={() => setFilter(id)} className={`${chip(current.id === id)} flex-shrink-0`}>
              {Icon && <Icon className="w-4 h-4" />} {label}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="py-16">
            <p className={`text-lg mb-4 ${strong}`}>No {current.label.toLowerCase()} confessions yet.</p>
            <button type="button" onClick={() => write(null)} className={chip(false)}><PenLine className="w-4 h-4" /> Write the first one</button>
          </div>
        ) : (
          <ul className="divide-y divide-stone-300 dark:divide-slate-800">
            {shown.map((c) => {
              const { icon: Icon, label } = categoryOf(c.category);
              const isActive = active?.id === c.id;
              const busy = isActive && phase === 'loading';
              const on = isActive && playing;
              const today = player.saidToday[c.id];
              return (
                <li key={c.id} className="flex items-center gap-4">
                  <button type="button" onClick={() => { player.open(c); setExpanded(true); }} className={`flex-1 min-w-0 text-left py-5 rounded-lg ${focusRing}`}>
                    <span className={`font-serif text-xl leading-snug line-clamp-3 mb-2 ${on ? accentText : strong}`}>{c.text}</span>
                    <span className={`flex items-center gap-2 text-sm ${muted}`}>
                      <Icon className="w-4 h-4 flex-shrink-0" /> {label}
                      {today ? <span className="tabular-nums">· said {today === 1 ? 'once' : `${today} times`} today</span> : null}
                      {favourites.includes(c.id) && <Heart className="w-4 h-4 fill-brand-amber text-brand-amber" aria-label="Favourite" />}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`${on ? 'Pause' : 'Play'}: ${confessionName(c)}`}
                    onClick={() => {
                      if (isActive) return player.toggle();
                      player.start(c);
                      setExpanded(true);
                    }}
                    className={`w-12 h-12 flex-shrink-0 rounded-full inline-flex items-center justify-center transition-colors ${focusRing} ${on || busy ? 'bg-brand-amber text-black' : `bg-brand-light-surface dark:bg-brand-surface ${accentText}`}`}
                  >
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : on ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {/* Keeps playing here while browsing the list */}
      {active && !expanded && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] inset-x-4 z-50">
          <div className="max-w-lg mx-auto flex items-center gap-1 p-2 rounded-2xl bg-brand-light-surface dark:bg-brand-surface shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
            <button type="button" onClick={() => setExpanded(true)} aria-label={`Open ${confessionName(active)}`} className={`flex-1 min-w-0 text-left px-3 py-1 rounded-xl ${focusRing}`}>
              <span className={`block text-sm font-medium truncate ${strong}`}>{confessionName(active)}</span>
              <span className={`block text-sm truncate tabular-nums ${muted}`}>
                {phase === 'loading' ? 'Preparing your voice…' : playing ? (player.untilStopped ? `Time ${player.done + 1}` : `${Math.min(player.done + 1, player.repeatCount)} of ${player.repeatCount}`) : 'Paused'}
              </span>
            </button>
            <button type="button" onClick={player.toggle} aria-label={playing ? 'Pause' : 'Play'} className={iconButton}>
              {phase === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" /> : playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
            </button>
            <button type="button" onClick={player.stop} aria-label="Stop and close" className={iconButton}><X className="w-5 h-5" /></button>
          </div>
        </div>
      )}

      {deleted && (
        <div role="status" className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] inset-x-4 z-50">
          <div className={`max-w-lg mx-auto flex items-center justify-between gap-4 p-2 pl-5 rounded-2xl bg-brand-light-surface dark:bg-brand-surface shadow-[0_8px_24px_rgba(0,0,0,0.28)] text-sm ${strong}`}>
            Confession deleted
            <button type="button" onClick={() => { saveConfession(deleted); setConfessions(getConfessions()); setDeleted(null); }} className={chip(true)}>Undo</button>
          </div>
        </div>
      )}

      {active && expanded && (
        <ConfessionPlayer
          player={player}
          confession={active}
          favourite={favourites.includes(active.id)}
          onFavourite={() => setFavourites(toggleFavourite(active.id))}
          onPrevious={at > 0 ? goTo(shown[at - 1]) : undefined}
          onNext={at >= 0 ? goTo(shown[at + 1]) : undefined}
          onClose={() => { setExpanded(false); if (!playing && phase !== 'loading') player.stop(); }}
          onEdit={() => write(active.id)}
          onDelete={() => remove(active)}
          onRecordVoice={() => onNavigate('clone')}
          onUpgrade={() => { player.stop(); onNavigate('subscription'); }}
        />
      )}
    </div>
  );
}
