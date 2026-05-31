'use client';

import { useState, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { ChordChartData } from '@/lib/types';
import { getSectionColor } from '@/lib/parseTxt';
import SectionLabel from './SectionLabel';

const BASE_CHORDS = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
  'Bb', 'Db', 'Eb', 'Gb', 'Ab',
];

const MODIFIERS = [
  '', 'm', '7', 'm7', 'maj7', '9', 'add9', 'sus2', 'sus4', '4', '2', 'dim', '11',
];

const SECTION_OPTIONS = [
  'Introdução', 'Verso', 'Verso 1', 'Verso 2', 'Verso 3',
  'Refrão', 'Refrão 1', 'Refrão 2', 'Ponte', 'Ponte 1', 'Ponte 2',
  'Solo', 'Interlúdio', 'Instrumental', 'Final', 'Pré-refrão', 'Medley',
];

interface DragState {
  sectionIdx: number;
  lineIdx: number;
  chordIdx: number;
  originalIndex: number;
  chord: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  targetIndex: number | null;
}

interface ChordEditorProps {
  data: ChordChartData;
  onSave: (updatedData: ChordChartData) => void;
  onCancel: () => void;
  isSaving?: boolean;
}

export default function ChordEditor({ data, onSave, onCancel, isSaving = false }: ChordEditorProps) {
  const [chartData, setChartData] = useState<ChordChartData>({ ...data, sections: data.sections.map(s => ({ ...s, lines: s.lines.map(l => ({ ...l, chords: [...l.chords] })) })) });
  const [selectedChord, setSelectedChord] = useState<string>('C');
  const [selectedModifier, setSelectedModifier] = useState<string>('');
  const [showSectionPicker, setShowSectionPicker] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [selectedChordKey, setSelectedChordKey] = useState<string | null>(null);
  const dragTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fullChord = selectedChord + selectedModifier;

  const handleLyricClick = useCallback(
    (sectionIdx: number, lineIdx: number, charIndex: number) => {
      setChartData((prev) => {
        const updated = { ...prev, sections: [...prev.sections] };
        const section = { ...updated.sections[sectionIdx], lines: [...updated.sections[sectionIdx].lines] };
        const line = { ...section.lines[lineIdx], chords: [...section.lines[lineIdx].chords] };

        // Check if there's already a chord at this position
        const existingIdx = line.chords.findIndex((c) => Math.abs(c.index - charIndex) < 2);
        if (existingIdx !== -1) {
          // Replace existing chord
          line.chords[existingIdx] = { index: charIndex, chord: fullChord };
        } else {
          // Add new chord
          line.chords.push({ index: charIndex, chord: fullChord });
          line.chords.sort((a, b) => a.index - b.index);
        }

        section.lines[lineIdx] = line;
        updated.sections[sectionIdx] = section;
        return updated;
      });
    },
    [fullChord]
  );

  const handleDeleteChord = useCallback(
    (sectionIdx: number, lineIdx: number, chordIdx: number) => {
      setChartData((prev) => {
        const updated = { ...prev, sections: [...prev.sections] };
        const section = { ...updated.sections[sectionIdx], lines: [...updated.sections[sectionIdx].lines] };
        const line = { ...section.lines[lineIdx], chords: [...section.lines[lineIdx].chords] };
        line.chords.splice(chordIdx, 1);
        section.lines[lineIdx] = line;
        updated.sections[sectionIdx] = section;
        return updated;
      });
    },
    []
  );

  const handlePointerDown = useCallback((
    e: React.PointerEvent<HTMLSpanElement>,
    sectionIdx: number,
    lineIdx: number,
    chordIdx: number,
    originalIndex: number,
    chord: string
  ) => {
    if (e.button !== 0) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const startX = e.clientX;
    const startY = e.clientY;
    
    setDragState({
      sectionIdx,
      lineIdx,
      chordIdx,
      originalIndex,
      chord,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      isDragging: false,
      targetIndex: originalIndex,
    });
    
    e.currentTarget.setPointerCapture(e.pointerId);

    if (dragTimerRef.current) clearTimeout(dragTimerRef.current);
    dragTimerRef.current = setTimeout(() => {
      setDragState((prev) => {
        if (prev && prev.sectionIdx === sectionIdx && prev.lineIdx === lineIdx && prev.chordIdx === chordIdx) {
          return { ...prev, isDragging: true };
        }
        return prev;
      });
    }, 200);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLSpanElement>) => {
    if (!dragState) return;
    e.preventDefault();
    e.stopPropagation();
    
    const currentX = e.clientX;
    const currentY = e.clientY;
    
    const dx = currentX - dragState.startX;
    const dy = currentY - dragState.startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    let isDragging = dragState.isDragging;
    if (!isDragging && dist > 5) {
      isDragging = true;
      if (dragTimerRef.current) {
        clearTimeout(dragTimerRef.current);
        dragTimerRef.current = null;
      }
    }
    
    let targetIndex = dragState.targetIndex;
    if (isDragging) {
      const badgeElement = e.currentTarget;
      const lineContainer = badgeElement.closest('.chord-line-container');
      const lyricsContainer = lineContainer?.querySelector('.chord-line-lyrics');
      if (lyricsContainer) {
        const childSpans = Array.from(lyricsContainer.children);
        let index = 0;
        let minDistance = Infinity;
        childSpans.forEach((child, idx) => {
          const childRect = child.getBoundingClientRect();
          const distance = Math.abs(currentX - (childRect.left + childRect.width / 2));
          if (distance < minDistance) {
            minDistance = distance;
            index = idx;
          }
        });
        targetIndex = index;
      }
    }
    
    setDragState(prev => prev ? {
      ...prev,
      isDragging,
      currentX,
      currentY,
      targetIndex,
    } : null);
  }, [dragState]);

  const handlePointerUp = useCallback((
    e: React.PointerEvent<HTMLSpanElement>,
    sectionIdx: number,
    lineIdx: number,
    chordIdx: number
  ) => {
    if (!dragState) return;
    e.preventDefault();
    e.stopPropagation();
    
    if (dragTimerRef.current) {
      clearTimeout(dragTimerRef.current);
      dragTimerRef.current = null;
    }
    
    e.currentTarget.releasePointerCapture(e.pointerId);
    
    if (dragState.isDragging && dragState.targetIndex !== null) {
      const targetIndex = dragState.targetIndex;
      setChartData((prev) => {
        const updated = { ...prev, sections: [...prev.sections] };
        const section = { ...updated.sections[sectionIdx], lines: [...updated.sections[sectionIdx].lines] };
        const line = { ...section.lines[lineIdx], chords: [...section.lines[lineIdx].chords] };
        
        const originalChord = line.chords[chordIdx].chord;
        line.chords.splice(chordIdx, 1);
        
        const existingIdx = line.chords.findIndex((c) => Math.abs(c.index - targetIndex) < 2);
        if (existingIdx !== -1) {
          line.chords[existingIdx] = { index: targetIndex, chord: originalChord };
        } else {
          line.chords.push({ index: targetIndex, chord: originalChord });
        }
        line.chords.sort((a, b) => a.index - b.index);
        
        section.lines[lineIdx] = line;
        updated.sections[sectionIdx] = section;
        return updated;
      });
      setSelectedChordKey(null);
    } else {
      const key = `${sectionIdx}-${lineIdx}-${chordIdx}`;
      setSelectedChordKey((prev) => (prev === key ? null : key));
    }
    
    setDragState(null);
  }, [dragState]);

  const handleAddSection = useCallback((label: string) => {
    setChartData((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: uuidv4(),
          label,
          lines: [{ chords: [], lyrics: '' }],
        },
      ],
    }));
    setShowSectionPicker(false);
  }, []);

  const handleDeleteSection = useCallback((sectionIdx: number) => {
    setChartData((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== sectionIdx),
    }));
  }, []);

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold font-display" style={{ color: 'var(--foreground)' }}>
            Editando: {chartData.title}
          </h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Clique em uma sílaba para posicionar o acorde
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary text-sm">
            Cancelar
          </button>
          <button 
            onClick={() => onSave(chartData)} 
            disabled={isSaving}
            className="btn-primary text-sm disabled:opacity-50"
          >
            {isSaving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>

      {/* Chord Toolbar */}
      <div className="card p-4 mb-6 sticky top-0 z-30">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Acorde:</span>
          {BASE_CHORDS.map((chord) => (
            <button
              key={chord}
              onClick={() => setSelectedChord(chord)}
              className={`px-2 py-1 rounded-lg text-xs font-mono font-bold transition-all duration-150`}
              style={
                selectedChord === chord
                  ? { background: 'linear-gradient(135deg, #6C63FF, #8B83FF)', color: 'white' }
                  : { background: 'var(--input-bg)', color: 'var(--foreground)' }
              }
            >
              {chord}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>Modificador:</span>
          {MODIFIERS.map((mod) => (
            <button
              key={mod || 'none'}
              onClick={() => setSelectedModifier(mod)}
              className={`px-2 py-1 rounded-lg text-xs font-mono font-bold transition-all duration-150`}
              style={
                selectedModifier === mod
                  ? { background: 'linear-gradient(135deg, #6C63FF, #8B83FF)', color: 'white' }
                  : { background: 'var(--input-bg)', color: 'var(--foreground)' }
              }
            >
              {mod || 'Maior'}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs" style={{ color: 'var(--muted)' }}>Selecionado:</span>
          <span className="chord-label text-lg">{fullChord}</span>
        </div>
      </div>

      {/* Chart content (editable) */}
      <div className="space-y-6">
        {chartData.sections.map((section, sectionIdx) => {
          const sectionColor = getSectionColor(section.label);
          return (
            <div key={section.id} className="card p-4">
              <div className="flex items-center justify-between mb-3">
                <SectionLabel label={section.label} />
                <button
                  onClick={() => handleDeleteSection(sectionIdx)}
                  className="btn-ghost !p-1 text-red-400 hover:text-red-300"
                  aria-label="Remover seção"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  </svg>
                </button>
              </div>

              <div className="space-y-1">
                {section.lines.map((line, lineIdx) => (
                  <div key={lineIdx} className="chord-line-container font-mono relative">
                    {/* Lyrics and Chords (clickable/draggable) */}
                    {line.lyrics ? (
                      <div className="chord-line-lyrics cursor-pointer hover:bg-[var(--surface-hover)] rounded px-1 transition-colors relative select-none flex flex-wrap pt-7 pb-1">
                        {line.lyrics.split('').map((char, charIdx) => {
                          const c = line.chords.find(ch => ch.index === charIdx);
                          const chordIdx = c ? line.chords.indexOf(c) : -1;
                          const isDraggingCurrent = dragState && 
                            dragState.isDragging && 
                            dragState.sectionIdx === sectionIdx && 
                            dragState.lineIdx === lineIdx && 
                            dragState.chordIdx === chordIdx;
                            
                          const isSelected = c && selectedChordKey === `${sectionIdx}-${lineIdx}-${chordIdx}`;

                          const isTarget = dragState && 
                            dragState.isDragging && 
                            dragState.sectionIdx === sectionIdx && 
                            dragState.lineIdx === lineIdx && 
                            dragState.targetIndex === charIdx;

                          return (
                            <span
                              key={charIdx}
                              onClick={() => !c && handleLyricClick(sectionIdx, lineIdx, charIdx)}
                              className={`relative inline-block transition-all duration-150 ${
                                isTarget 
                                  ? 'bg-[var(--accent)] text-white underline font-bold scale-110 relative z-10 rounded px-0.5' 
                                  : 'hover:text-[var(--accent)] hover:underline'
                              }`}
                            >
                              {char === ' ' ? '\u00A0' : char}
                              
                              {c && (
                                isDraggingCurrent ? (
                                  <span
                                    className="absolute bottom-full left-0 translate-y-[-4px] inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold border border-dashed opacity-40 select-none pointer-events-none"
                                    style={{
                                      borderColor: sectionColor,
                                      color: 'transparent',
                                      width: `calc(${c.chord.length}ch + 16px)`,
                                    }}
                                  >
                                    {c.chord}
                                  </span>
                                ) : (
                                  <span
                                    onPointerDown={(e) => handlePointerDown(e, sectionIdx, lineIdx, chordIdx, c.index, c.chord)}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={(e) => handlePointerUp(e, sectionIdx, lineIdx, chordIdx)}
                                    className={`absolute bottom-full left-0 translate-y-[-4px] inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold cursor-pointer transition-all whitespace-nowrap z-20 ${
                                      isSelected 
                                        ? 'border-2 ring-2 scale-105' 
                                        : 'hover:scale-105 active:scale-95'
                                    }`}
                                    style={{
                                      background: isSelected ? 'linear-gradient(135deg, #6C63FF, #8B83FF)' : `${sectionColor}22`,
                                      color: isSelected ? 'white' : sectionColor,
                                      borderColor: isSelected ? 'var(--accent)' : 'transparent',
                                      touchAction: 'none',
                                    }}
                                  >
                                    {c.chord}
                                    {(isSelected || !dragState) && (
                                      <button
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteChord(sectionIdx, lineIdx, chordIdx);
                                          setSelectedChordKey(null);
                                        }}
                                        className={`ml-1 w-3.5 h-3.5 flex items-center justify-center rounded-full text-[9px] font-sans font-bold transition-colors ${
                                          isSelected 
                                            ? 'bg-white/20 text-white hover:bg-white/40' 
                                            : 'bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white'
                                        }`}
                                        aria-label="Remover acorde"
                                      >
                                        ×
                                      </button>
                                    )}
                                  </span>
                                )
                              )}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      /* Empty lyrics fallback */
                      line.chords.length > 0 && (
                        <div className="flex gap-4 font-bold py-1 select-none relative h-8">
                          {line.chords.map((c, chordIdx) => {
                            const isSelected = selectedChordKey === `${sectionIdx}-${lineIdx}-${chordIdx}`;
                            return (
                              <span
                                key={chordIdx}
                                onPointerDown={(e) => handlePointerDown(e, sectionIdx, lineIdx, chordIdx, c.index, c.chord)}
                                onPointerMove={handlePointerMove}
                                onPointerUp={(e) => handlePointerUp(e, sectionIdx, lineIdx, chordIdx)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold cursor-pointer transition-all ${
                                  isSelected ? 'border-2 ring-2 scale-105' : 'hover:scale-105'
                                }`}
                                style={{
                                  background: isSelected ? 'linear-gradient(135deg, #6C63FF, #8B83FF)' : `${sectionColor}22`,
                                  color: isSelected ? 'white' : sectionColor,
                                  borderColor: isSelected ? 'var(--accent)' : 'transparent',
                                  touchAction: 'none',
                                }}
                              >
                                {c.chord}
                                {(isSelected || !dragState) && (
                                  <button
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteChord(sectionIdx, lineIdx, chordIdx);
                                      setSelectedChordKey(null);
                                    }}
                                    className={`ml-1 w-3.5 h-3.5 flex items-center justify-center rounded-full text-[9px] font-sans font-bold transition-colors ${
                                      isSelected ? 'bg-white/20 text-white' : 'bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white'
                                    }`}
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            );
                          })}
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

      {/* Add section button */}
      <div className="mt-4 relative">
        <button
          onClick={() => setShowSectionPicker(!showSectionPicker)}
          className="btn-secondary w-full text-sm flex items-center justify-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Adicionar Seção
        </button>

        {showSectionPicker && (
          <div className="absolute bottom-full left-0 right-0 mb-2 card p-3 grid grid-cols-3 gap-2 z-20 animate-scale-in">
            {SECTION_OPTIONS.map((label) => (
              <button
                key={label}
                onClick={() => handleAddSection(label)}
                className="section-badge text-[10px] justify-center hover:opacity-80 transition-opacity cursor-pointer"
                style={{ backgroundColor: getSectionColor(label) }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dragging floating clone */}
      {dragState && dragState.isDragging && (
        <div
          className="fixed inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold pointer-events-none z-[9999] opacity-80"
          style={{
            left: dragState.currentX,
            top: dragState.currentY,
            transform: 'translate(-50%, -50%)',
            background: 'linear-gradient(135deg, #6C63FF, #8B83FF)',
            color: 'white',
            boxShadow: '0 8px 20px rgba(108, 99, 255, 0.4)',
          }}
        >
          {dragState.chord}
        </div>
      )}
    </div>
  );
}
