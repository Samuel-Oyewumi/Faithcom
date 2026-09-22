import { useState } from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import { ScreenType } from '../types';
import { saveConfession } from '../lib/confessionsStore';

interface ConfessionCreateScreenProps {
  onNavigate: (screen: ScreenType) => void;
}

const STARTERS = [
  "I am a new creation in Christ.",
  "I have the peace of God which transcends all understanding.",
  "My God shall supply all my needs according to His riches.",
  "I am healed by His stripes.",
  "I am fearfully and wonderfully made."
];

const CATEGORIES = ["Identity", "Healing", "Provision", "Peace"];

export function ConfessionCreateScreen({ onNavigate }: ConfessionCreateScreenProps) {
  const [text, setText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Identity");

  const handleSave = () => {
    if (!text.trim()) return;
    const id = `custom-${Date.now()}`;
    saveConfession({
      id,
      title: 'Personal Confession',
      text: text.trim(),
      category: selectedCategory.toLowerCase()
    });
    onNavigate('confessions');
  };

  return (
    <div className="min-h-screen bg-brand-light-bg dark:bg-brand-bg flex flex-col relative overflow-hidden pb-safe">
      {/* Background glow to simulate ambience */}
      <div className="absolute inset-0 bg-brand-amber/5 opacity-50 blur-[100px] pointer-events-none"></div>

      {/* Header */}
      <header className="flex justify-between items-center p-6 relative z-10 border-b border-slate-200 dark:border-slate-800/50">
        <button 
          onClick={() => onNavigate('confessions')} 
          className="text-brand-text-muted hover:text-brand-light-text dark:hover:text-white transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-serif text-brand-amber">Faithcom</h1>
        <button 
          onClick={handleSave}
          className="text-brand-amber hover:scale-105 transition-transform"
        >
          <Check className="w-6 h-6" />
        </button>
      </header>

      <main className="flex-1 px-6 py-8 flex flex-col items-center relative z-10 overflow-y-auto">
        <div className="w-full max-w-md flex flex-col flex-1">
          
          <h2 className="text-3xl font-serif text-brand-light-text dark:text-white mb-6">Write your truth.</h2>

          {/* Starters Row */}
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-text-muted mb-3 px-1">Templates</p>
            <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-hide -mx-6 px-6">
              {STARTERS.map((starter, i) => (
                <button
                  key={i}
                  onClick={() => setText(starter)}
                  className="flex-shrink-0 max-w-[200px] text-left p-4 rounded-2xl bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 hover:border-brand-amber/50 transition-colors shadow-sm"
                >
                  <p className="text-sm text-brand-light-text dark:text-white line-clamp-3">{starter}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Category Selector */}
          <div className="mb-8">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-text-muted mb-3 px-1">Category</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    selectedCategory === cat 
                      ? 'bg-brand-amber text-black' 
                      : 'bg-brand-light-surface dark:bg-brand-surface border border-slate-200 dark:border-slate-800 text-brand-text-muted hover:text-brand-light-text dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Text Input Area */}
          <div className="flex-1 flex flex-col mb-8 min-h-[200px]">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Speak truth over your life..."
              className="flex-1 w-full bg-transparent text-xl md:text-2xl font-serif text-brand-light-text dark:text-white placeholder:text-brand-text-muted/50 focus:outline-none resize-none"
            />
          </div>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={!text.trim()}
            className="w-full bg-brand-amber text-black font-semibold py-4 rounded-full shadow-[0_0_20px_rgba(201,117,43,0.3)] hover:scale-[1.02] transition-all disabled:opacity-50 disabled:hover:scale-100 disabled:shadow-none mt-auto"
          >
            Save & Generate in My Voice
          </button>
        </div>
      </main>
    </div>
  );
}
