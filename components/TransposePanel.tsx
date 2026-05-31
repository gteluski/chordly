'use client';

import { getAllKeys } from '@/lib/transpose';

interface TransposePanelProps {
  currentKey: string | null;
  originalKey: string | null;
  semitones: number;
  capo: number;
  onSemitonesChange: (s: number) => void;
  onCapoChange: (c: number) => void;
  onClose: () => void;
}

export default function TransposePanel({
  currentKey,
  originalKey,
  semitones,
  capo,
  onSemitonesChange,
  onCapoChange,
  onClose,
}: TransposePanelProps) {
  const allKeys = getAllKeys();

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      {/* Panel */}
      <div className="fixed bottom-24 lg:bottom-8 right-6 z-50 w-72 card p-5 animate-scale-in"
        style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-lg" style={{ color: 'var(--foreground)' }}>
            Transpor
          </h3>
          <button onClick={onClose} className="btn-ghost !p-1">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Current key display */}
        <div className="flex items-center justify-between mb-4 p-3 rounded-xl" style={{ background: 'var(--input-bg)' }}>
          <div>
            <span className="text-xs font-medium block" style={{ color: 'var(--muted)' }}>Tom Original</span>
            <span className="text-lg font-bold font-mono" style={{ color: 'var(--foreground)' }}>{originalKey || '—'}</span>
          </div>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted)' }}>
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
          <div className="text-right">
            <span className="text-xs font-medium block" style={{ color: 'var(--muted)' }}>Tom Atual</span>
            <span className="text-lg font-bold font-mono" style={{ color: 'var(--accent)' }}>{currentKey || '—'}</span>
          </div>
        </div>

        {/* Semitone buttons */}
        <div className="mb-4">
          <label className="text-xs font-semibold mb-2 block" style={{ color: 'var(--muted)' }}>
            Semitons ({semitones > 0 ? `+${semitones}` : semitones})
          </label>
          <div className="flex items-center gap-2">
            <button
               onClick={() => onSemitonesChange(semitones - 1)}
              className="btn-secondary !px-3 !py-2 flex-1 text-center"
            >
              − ½ Tom
            </button>
            <button
              onClick={() => onSemitonesChange(0)}
              className="btn-ghost !px-3 !py-2 text-xs"
              style={{ color: semitones === 0 ? 'var(--accent)' : 'var(--muted)' }}
            >
              Reset
            </button>
            <button
              onClick={() => onSemitonesChange(semitones + 1)}
              className="btn-secondary !px-3 !py-2 flex-1 text-center"
            >
              + ½ Tom
            </button>
          </div>
        </div>

        {/* Key selector grid */}
        <div className="mb-4">
          <label className="text-xs font-semibold mb-2 block" style={{ color: 'var(--muted)' }}>
            Selecionar Tom
          </label>
          <div className="grid grid-cols-6 gap-1">
            {allKeys.map((key) => {
              const isActive = currentKey === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    // Calculate semitones needed
                    const from = originalKey ? allKeys.indexOf(originalKey) : -1;
                    const to = allKeys.indexOf(key);
                    if (from !== -1 && to !== -1) {
                      onSemitonesChange(((to - from) % 12 + 12) % 12);
                    }
                  }}
                  className={`px-1 py-2 rounded-lg text-xs font-mono font-bold transition-all duration-150 ${
                    isActive ? 'text-white' : ''
                  }`}
                  style={
                    isActive
                      ? { background: 'linear-gradient(135deg, #6C63FF, #8B83FF)' }
                      : { background: 'var(--input-bg)', color: 'var(--foreground)' }
                  }
                >
                  {key}
                </button>
              );
            })}
          </div>
        </div>

        {/* Capo slider */}
        <div>
          <label className="text-xs font-semibold mb-2 block" style={{ color: 'var(--muted)' }}>
            Capo: {capo}
          </label>
          <div className="flex items-center gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <button
                key={i}
                onClick={() => onCapoChange(i)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all duration-150 ${
                  capo === i ? 'text-white' : ''
                }`}
                style={
                  capo === i
                    ? { background: '#F97316' }
                    : { background: 'var(--input-bg)', color: 'var(--foreground)' }
                }
              >
                {i}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
