'use client';

import { useState, useCallback } from 'react';
import type { ChordChartData } from '@/lib/types';
import { transposeChord, capoKey, parseChord } from '@/lib/transpose';
import { getSectionColor } from '@/lib/parseTxt';
import SectionLabel from './SectionLabel';
import TransposePanel from './TransposePanel';

interface ChordChartProps {
  data: ChordChartData;
  onClose?: () => void;
}

export default function ChordChart({ data, onClose }: ChordChartProps) {
  const [fontSize, setFontSize] = useState(14);
  const [semitones, setSemitones] = useState(0);
  const [capo, setCapo] = useState(0);
  const [showTranspose, setShowTranspose] = useState(false);

  // Calculate the target key for display
  const originalKeyParsed = parseChord(data.key);
  const targetKey = semitones !== 0 && originalKeyParsed && data.key
    ? transposeChord(data.key, semitones, data.key)
    : data.key;
  
  // Effective key considering capo
  const effectiveCapoKey = capo > 0 ? capoKey(targetKey, capo) : null;

  const transposeChordText = useCallback(
    (chord: string) => {
      let transposed = semitones !== 0 ? transposeChord(chord, semitones, targetKey) : chord;
      if (capo > 0) {
        transposed = transposeChord(transposed, -capo, effectiveCapoKey || targetKey);
      }
      return transposed;
    },
    [semitones, targetKey, capo, effectiveCapoKey]
  );

  return (
    <div className="animate-fade-in relative">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex-1">
          {onClose && (
            <button onClick={onClose} className="btn-ghost mb-3 flex items-center gap-1 text-sm">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Voltar
            </button>
          )}
          <h1 className="text-2xl lg:text-3xl font-bold font-display" style={{ color: 'var(--foreground)' }}>
            {data.title}
          </h1>
          {data.artist && (
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{data.artist}</p>
          )}
          <div className="flex items-center gap-3 mt-3 flex-wrap">
            <span className="text-xs font-mono px-2 py-1 rounded-lg" style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}>
              Tom: {targetKey || '—'}
            </span>
            {capo > 0 && effectiveCapoKey && (
              <span className="text-xs font-mono px-2 py-1 rounded-lg" style={{ background: 'var(--input-bg)', color: '#F97316' }}>
                Capo {capo} → {effectiveCapoKey}
              </span>
            )}
          </div>
        </div>

        {/* Font size controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setFontSize((s) => Math.max(10, s - 1))}
            className="btn-ghost !px-2 !py-1 text-lg"
            aria-label="Diminuir fonte"
          >
            A-
          </button>
          <span className="text-xs font-mono w-8 text-center" style={{ color: 'var(--muted)' }}>{fontSize}</span>
          <button
            onClick={() => setFontSize((s) => Math.min(24, s + 1))}
            className="btn-ghost !px-2 !py-1 text-lg"
            aria-label="Aumentar fonte"
          >
            A+
          </button>
        </div>
      </div>

      {/* Chord chart content */}
      <div className="space-y-6" style={{ fontSize: `${fontSize}px` }}>
        {data.sections.map((section) => {
          const sectionColor = getSectionColor(section.label);
          return (
            <div key={section.id} className="animate-slide-up">
              {/* Section label */}
              <div className="mb-2">
                <SectionLabel label={section.label} />
              </div>

              {/* Lines */}
              <div className="space-y-0">
                {section.lines.map((line, lineIdx) => (
                  <div key={lineIdx} className="chord-line-container font-mono">
                    {line.lyrics ? (
                      <div className="chord-line-lyrics relative flex flex-wrap pt-6 font-normal">
                        {line.lyrics.split('').map((char, charIdx) => {
                          const chord = line.chords.find(c => c.index === charIdx);
                          return (
                            <span key={charIdx} className="relative inline-block select-all">
                              {char === ' ' ? '\u00A0' : char}
                              {chord && (
                                <span 
                                  className="absolute bottom-full left-0 translate-y-[-2px] font-bold whitespace-nowrap"
                                  style={{ color: sectionColor }}
                                >
                                  {transposeChordText(chord.chord)}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      line.chords.length > 0 && (
                        <div className="flex gap-4 font-bold py-1 select-all" style={{ color: sectionColor }}>
                          {line.chords.map((c, idx) => (
                            <span key={idx} className="whitespace-nowrap">
                              {transposeChordText(c.chord)}
                            </span>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Transpose floating button */}
      {data.key && (
        <button
          onClick={() => setShowTranspose(!showTranspose)}
          className="fixed bottom-24 lg:bottom-8 right-6 w-14 h-14 rounded-full flex items-center justify-center z-40 transition-all duration-200 hover:scale-110"
          style={{
            background: 'linear-gradient(135deg, #6C63FF 0%, #8B83FF 100%)',
            boxShadow: '0 8px 25px rgba(108, 99, 255, 0.5)',
          }}
          aria-label="Transpor"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 20l5-5 5 5" />
            <path d="M7 4l5 5 5-5" />
          </svg>
        </button>
      )}

      {/* Transpose panel */}
      {showTranspose && (
        <TransposePanel
          currentKey={targetKey}
          originalKey={data.key}
          semitones={semitones}
          capo={capo}
          onSemitonesChange={setSemitones}
          onCapoChange={setCapo}
          onClose={() => setShowTranspose(false)}
        />
      )}
    </div>
  );
}
