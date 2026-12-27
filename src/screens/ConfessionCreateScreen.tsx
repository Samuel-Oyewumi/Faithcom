import { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { ScreenType } from '../types';
import { confessionHandoff, getConfessions, saveConfession } from '../lib/confessionsStore';
import { CATEGORIES, chip, focusRing, iconButton, muted, strong } from '../components/confessionUi';

interface ConfessionCreateScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const STARTERS = [
  { text: 'I am a new creation in Christ.', category: 'identity' },
  { text: 'I have the peace of God which transcends all understanding.', category: 'peace' },
  { text: 'My God shall supply all my needs according to His riches.', category: 'provision' },
  { text: 'I am healed by His stripes.', category: 'healing' },
  { text: 'I am fearfully and wonderfully made.', category: 'identity' },
];

export function ConfessionCreateScreen({ onNavigate }: ConfessionCreateScreenProps) {
  const [editing] = useState(() => (confessionHandoff.editId ? getConfessions()[confessionHandoff.editId] ?? null : null));
  const [text, setText] = useState(editing?.text ?? '');
  const [title, setTitle] = useState(editing && editing.title !== 'Personal Confession' ? editing.title : '');
  const [category, setCategory] = useState(editing?.category ?? 'identity');

  useEffect(() => { confessionHandoff.editId = null; }, []);

  const goBack = () => {
    confessionHandoff.openId = editing?.id ?? null;
    onNavigate('confessions');
  };

  const handleSave = () => {
    if (!text.trim()) return;
    const id = editing?.id ?? `custom-${Date.now()}`;
    saveConfession({ id, title: title.trim(), text: text.trim(), category });
    confessionHandoff.openId = id; // the library opens it, ready to play
    onNavigate('confessions');
  };

  return (
    <div className="min-h-dvh bg-brand-light-bg dark:bg-brand-bg pb-32">
      <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="w-full max-w-lg mx-auto">
        <header className="flex items-center gap-2 px-3 pt-4 pb-2">
          <button type="button" onClick={goBack} aria-label="Back without saving" className={iconButton}><ChevronLeft className="w-6 h-6" /></button>
          <h1 className={`flex-1 text-2xl font-serif ${strong}`}>{editing ? 'Edit confession' : 'Write a confession'}</h1>
          <button type="submit" disabled={!text.trim()} className={`${chip(true)} disabled:opacity-40`}>Save</button>
        </header>

        <main className="px-6 pt-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
            rows={3}
            aria-label="The words to confess"
            placeholder="I am…"
            className={`w-full field-sizing-content min-h-28 bg-transparent text-2xl leading-snug font-serif placeholder:text-slate-500 dark:placeholder:text-slate-500 focus:outline-none resize-none ${strong}`}
          />

          {!text.trim() && (
            <section className="mt-2 mb-8">
              <h2 className={`text-sm font-medium mb-1 ${muted}`}>Or start from one of these</h2>
              <ul className="divide-y divide-stone-300 dark:divide-slate-800">
                {STARTERS.map((s) => (
                  <li key={s.text}>
                    <button type="button" onClick={() => { setText(s.text); setCategory(s.category); }} className={`w-full text-left py-3.5 text-base rounded-lg ${focusRing} ${strong}`}>{s.text}</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <fieldset className="mt-6 mb-8">
            <legend className={`text-sm font-medium mb-3 ${muted}`}>What it speaks to</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)} className={chip(category === id)}><Icon className="w-4 h-4" /> {label}</button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className={`block text-sm font-medium mb-2 ${muted}`}>Name (optional)</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              className={`w-full h-12 px-4 rounded-xl text-base bg-brand-light-surface dark:bg-brand-surface ${strong} ${focusRing}`}
            />
          </label>
        </main>
      </form>
    </div>
  );
}
