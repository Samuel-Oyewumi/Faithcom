import { useState } from 'react';

interface PercentInputProps {
  /** Whole percent. */
  value: number;
  max: number;
  onChange: (percent: number) => void;
  label: string;
  disabled?: boolean;
}

/** The number beside a volume slider. Tap it and type; it takes effect as it is typed. */
export function PercentInput({ value, max, onChange, label, disabled }: PercentInputProps) {
  const [typed, setTyped] = useState<string | null>(null); // only while typing, so the box can be empty for a moment

  return (
    <span className="flex items-center gap-1 flex-shrink-0 text-sm text-brand-text-muted">
      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        maxLength={3}
        value={typed ?? value}
        disabled={disabled}
        aria-label={`${label} in percent, 0 to ${max}`}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          setTyped(digits);
          if (digits) onChange(Math.min(max, Number(digits)));
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-12 h-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-center text-base tabular-nums text-brand-light-text dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-gold disabled:opacity-40"
      />
      %
    </span>
  );
}
