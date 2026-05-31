'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Song } from '@/lib/types';
import { transposeChord, capoKey, parseChord } from '@/lib/transpose';
import { getSectionColor } from '@/lib/parseTxt';
import SectionLabel from './SectionLabel';
import TransposePanel from './TransposePanel';

interface WakeLockSentinel {
  released: boolean;
  type: 'screen';
  release(): Promise<void>;
}

interface LiveModeProps {
  songs: Song[];
  initialIndex?: number;
  onClose: () => void;
}

export default function LiveMode({ songs, initialIndex = 0, onClose }: LiveModeProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [fontSize, setFontSize] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('chordly_live_font_size');
      if (saved) return parseInt(saved, 10);
    }
    return 18;
  });

  const [transposeState, setTransposeState] = useState<Record<string, { semitones: number; capo: number }>>({});
  const [showTranspose, setShowTranspose] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showTopIndicator, setShowTopIndicator] = useState(true);
  const [showEndIndicator, setShowEndIndicator] = useState(false);
  const [wakeLock, setWakeLock] = useState<WakeLockSentinel | null>(null);

  const overlayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartRef = useRef({ x: 0, y: 0 });

  // -------------------------------------------------------------
  // Wake Lock API implementation
  // -------------------------------------------------------------
  const requestWakeLock = useCallback(async () => {
    if (typeof window === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      setWakeLock(lock);
    } catch (err) {
      console.warn('Wake Lock request failed:', err);
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLock) {
      try {
        await wakeLock.release();
        setWakeLock(null);
      } catch (err) {
        console.warn('Wake Lock release failed:', err);
      }
    }
  }, [wakeLock]);

  useEffect(() => {
    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      releaseWakeLock();
    };
  }, [requestWakeLock, releaseWakeLock]);

  // -------------------------------------------------------------
  // Fullscreen API implementation (Android/Desktop support)
  // -------------------------------------------------------------
  useEffect(() => {
    const enterFullscreen = async () => {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
      } catch (err) {
        console.warn('Fullscreen request failed:', err);
      }
    };
    enterFullscreen();

    return () => {
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(console.error);
      }
    };
  }, []);

  // -------------------------------------------------------------
  // Persistent Font Size Storage
  // -------------------------------------------------------------
  const handleIncreaseFont = () => {
    setFontSize((s) => {
      const newSize = Math.min(30, s + 1);
      localStorage.setItem('chordly_live_font_size', newSize.toString());
      return newSize;
    });
  };

  const handleDecreaseFont = () => {
    setFontSize((s) => {
      const newSize = Math.max(12, s - 1);
      localStorage.setItem('chordly_live_font_size', newSize.toString());
      return newSize;
    });
  };

  // -------------------------------------------------------------
  // Overlay Auto-hide Management
  // -------------------------------------------------------------
  const resetOverlayTimer = useCallback(() => {
    setShowOverlay(true);
    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
    }
    overlayTimerRef.current = setTimeout(() => {
      if (!showTranspose) {
        setShowOverlay(false);
      }
    }, 3000);
  }, [showTranspose]);

  useEffect(() => {
    resetOverlayTimer();
    return () => {
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
  }, [resetOverlayTimer, currentIndex]);

  const handleScreenTap = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    // Don't hide/toggle if clicking buttons, transpose panel, etc.
    if (
      target.closest('button') || 
      target.closest('.no-tap-propagate') ||
      target.closest('[role="dialog"]')
    ) {
      return;
    }

    if (showOverlay) {
      setShowOverlay(false);
    } else {
      resetOverlayTimer();
    }
  };

  // -------------------------------------------------------------
  // Top unobtrusive indicator auto-hide on song change
  // -------------------------------------------------------------
  useEffect(() => {
    setShowTopIndicator(true);
    const timer = setTimeout(() => {
      setShowTopIndicator(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, [currentIndex]);

  // -------------------------------------------------------------
  // Swipe Gestures Detection (touchstart + touchend)
  // -------------------------------------------------------------
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (songs.length <= 1) return; // Disable swipes if single song
    
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;

    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    // Minimum swipe distance 50px
    if (absX < 50) return;

    // Distinguish between horizontal swipe (navigation) and vertical (scroll)
    // Horizontal swipe if absX is larger than absY
    if (absX > absY) {
      if (deltaX < 0) {
        // Swipe Left -> Next song
        if (currentIndex === songs.length - 1) {
          setShowEndIndicator(true);
          const t = setTimeout(() => setShowEndIndicator(false), 2000);
          return () => clearTimeout(t);
        } else {
          setCurrentIndex((idx) => idx + 1);
        }
      } else {
        // Swipe Right -> Previous song
        if (currentIndex > 0) {
          setCurrentIndex((idx) => idx - 1);
        }
      }
    }
  };

  // -------------------------------------------------------------
  // Navigation Callbacks (Prev / Next Buttons)
  // -------------------------------------------------------------
  const handlePrevSong = () => {
    if (currentIndex > 0) {
      setCurrentIndex((idx) => idx - 1);
    }
  };

  const handleNextSong = () => {
    if (currentIndex < songs.length - 1) {
      setCurrentIndex((idx) => idx + 1);
    } else {
      setShowEndIndicator(true);
      setTimeout(() => setShowEndIndicator(false), 2000);
    }
  };

  // -------------------------------------------------------------
  // Transposition & Rendering Helpers
  // -------------------------------------------------------------
  const activeSong = songs[currentIndex];
  const activeTranspose = transposeState[activeSong?.id] || { semitones: 0, capo: 0 };
  const { semitones, capo } = activeTranspose;

  const currentSongKey = activeSong?.content.key;
  const originalKeyParsed = parseChord(currentSongKey);
  const targetKey = semitones !== 0 && originalKeyParsed && currentSongKey
    ? transposeChord(currentSongKey, semitones, currentSongKey)
    : currentSongKey;



  const setSemitones = (s: number) => {
    setTransposeState((prev) => ({
      ...prev,
      [activeSong.id]: { ...(prev[activeSong.id] || { semitones: 0, capo: 0 }), semitones: s },
    }));
  };

  const setCapo = (c: number) => {
    setTransposeState((prev) => ({
      ...prev,
      [activeSong.id]: { ...(prev[activeSong.id] || { semitones: 0, capo: 0 }), capo: c },
    }));
  };

  if (!activeSong) return null;

  const isSetlistMode = songs.length > 1;

  return (
    <div 
      className="fixed inset-0 w-screen h-[100dvh] bg-[#05070c] z-[9999] overflow-hidden flex flex-col text-slate-100 no-tap-propagate"
      onClick={handleScreenTap}
    >
      {/* Top Unobtrusive Title & Position Indicator (fades out after 3s) */}
      {isSetlistMode && showTopIndicator && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/60 px-4 py-1.5 rounded-full text-xs font-medium backdrop-blur-md border border-white/5 pointer-events-none transition-all duration-300 z-50 animate-fade-in">
          {activeSong.title} — {currentIndex + 1} / {songs.length}
        </div>
      )}

      {/* Slide End Indicator (Fim do setlist) */}
      {showEndIndicator && (
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 bg-red-950/80 text-red-200 border border-red-800/40 px-6 py-3 rounded-2xl text-sm font-bold shadow-2xl backdrop-blur-md pointer-events-none transition-all duration-300 z-50 animate-scale-in">
          Fim do setlist
        </div>
      )}

      {/* Main Slides Track */}
      <div 
        className="flex h-full w-full will-change-transform transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(-${currentIndex * 100}%, 0px, 0px)` }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {songs.map((song) => {
          // Calculate transposition specifically for this slide rendered
          const sTrans = transposeState[song.id] || { semitones: 0, capo: 0 };
          const sKey = song.content.key;
          const sParsed = parseChord(sKey);
          const sTargetKey = sTrans.semitones !== 0 && sParsed && sKey
            ? transposeChord(sKey, sTrans.semitones, sKey)
            : sKey;
          const sCapoKey = sTrans.capo > 0 ? capoKey(sTargetKey, sTrans.capo) : null;

          const sTransposeText = (chord: string) => {
            let t = sTrans.semitones !== 0 ? transposeChord(chord, sTrans.semitones, sTargetKey) : chord;
            if (sTrans.capo > 0) {
              t = transposeChord(t, -sTrans.capo, sCapoKey || sTargetKey);
            }
            return t;
          };

          return (
            <div 
              key={song.id} 
              className="w-full h-full flex-shrink-0 overflow-y-auto px-4 py-8 pb-32 select-none"
            >
              <div className="max-w-2xl mx-auto space-y-6">
                {/* Song Header */}
                <div className="border-b border-white/5 pb-4">
                  <h1 className="text-2xl font-bold font-display tracking-tight text-white">
                    {song.title}
                  </h1>
                  <div className="flex items-center gap-3 mt-1.5">
                    {song.artist && (
                      <span className="text-sm text-slate-400 font-medium">
                        {song.artist}
                      </span>
                    )}
                    <span className="text-xs font-mono bg-white/5 text-purple-400 px-2 py-0.5 rounded-lg border border-white/5">
                      Tom: {sTargetKey || '—'}
                    </span>
                    {sTrans.capo > 0 && sCapoKey && (
                      <span className="text-xs font-mono bg-orange-500/10 text-orange-400 px-2 py-0.5 rounded-lg border border-orange-500/20">
                        Capo {sTrans.capo} → {sCapoKey}
                      </span>
                    )}
                  </div>
                </div>

                {/* Song Chord Sheet Content */}
                <div className="space-y-6 select-text" style={{ fontSize: `${fontSize}px` }}>
                  {song.content.sections.map((section) => {
                    const sectionColor = getSectionColor(section.label);
                    return (
                      <div key={section.id} className="space-y-3">
                        <div className="mb-2">
                          <SectionLabel label={section.label} />
                        </div>
                        <div className="space-y-0">
                          {section.lines.map((line, lineIdx) => (
                            <div key={lineIdx} className="chord-line-container font-mono">
                              {line.lyrics ? (
                                <div 
                                  className="chord-line-lyrics relative flex flex-wrap font-normal text-slate-300"
                                  style={{ paddingTop: `${fontSize + 3}px` }}
                                >
                                  {line.lyrics.split('').map((char, charIdx) => {
                                    const chord = line.chords.find((c) => c.index === charIdx);
                                    return (
                                      <span key={charIdx} className="relative inline-block">
                                        {char === ' ' ? '\u00A0' : char}
                                        {chord && (
                                          <span 
                                            className="absolute bottom-full left-0 translate-y-[-1px] font-bold whitespace-nowrap"
                                            style={{ color: sectionColor, fontSize: `${fontSize + 2}px` }}
                                          >
                                            {sTransposeText(chord.chord)}
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              ) : (
                                line.chords.length > 0 && (
                                  <div className="flex gap-4 font-bold py-1" style={{ color: sectionColor, fontSize: `${fontSize + 2}px` }}>
                                    {line.chords.map((c, idx) => (
                                      <span key={idx} className="whitespace-nowrap">
                                        {sTransposeText(c.chord)}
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
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Transpose Action Button */}
      {showOverlay && activeSong.content.key && (
        <button
          onClick={() => {
            setShowTranspose(!showTranspose);
            resetOverlayTimer();
          }}
          className="fixed bottom-6 right-6 w-14 h-14 rounded-full flex items-center justify-center z-50 transition-all duration-200 hover:scale-110 active:scale-95 bg-gradient-to-tr from-indigo-600 to-purple-500 shadow-lg shadow-indigo-500/30 border border-white/10"
          aria-label="Transpor"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
            <path d="M7 20l5-5 5 5" />
            <path d="M7 4l5 5 5-5" />
          </svg>
        </button>
      )}

      {/* Transpose Panel Overlay */}
      {showTranspose && (
        <div className="no-tap-propagate">
          <TransposePanel
            currentKey={targetKey}
            originalKey={activeSong.content.key}
            semitones={semitones}
            capo={capo}
            onSemitonesChange={(s) => {
              setSemitones(s);
              resetOverlayTimer();
            }}
            onCapoChange={(c) => {
              setCapo(c);
              resetOverlayTimer();
            }}
            onClose={() => {
              setShowTranspose(false);
              resetOverlayTimer();
            }}
          />
        </div>
      )}

      {/* Semi-transparent Interaction Overlay */}
      <div 
        className={`absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-all duration-300 flex flex-col justify-between p-4 pointer-events-none z-[49] ${
          showOverlay ? 'opacity-100 pointer-events-auto' : 'opacity-0'
        }`}
      >
        {/* Top bar controls */}
        <div className="flex items-center justify-between w-full">
          <button 
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/10 text-white font-medium shadow-md backdrop-blur-md active:bg-white/20 transition-all text-sm pointer-events-auto"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            {isSetlistMode ? '← Sair' : '← Voltar'}
          </button>

          {/* Font controls in overlay */}
          <div className="flex items-center gap-1.5 bg-white/10 border border-white/10 rounded-xl p-1 shadow-md backdrop-blur-md pointer-events-auto">
            <button
              onClick={handleDecreaseFont}
              className="w-9 h-9 flex items-center justify-center font-bold text-white active:bg-white/10 rounded-lg transition-colors"
              aria-label="Diminuir fonte"
            >
              A-
            </button>
            <span className="text-xs font-mono w-6 text-center text-slate-300 font-semibold">{fontSize}</span>
            <button
              onClick={handleIncreaseFont}
              className="w-9 h-9 flex items-center justify-center font-bold text-white active:bg-white/10 rounded-lg transition-colors"
              aria-label="Aumentar fonte"
            >
              A+
            </button>
          </div>
        </div>

        {/* Center / Bottom Info Panel (For Setlists) */}
        {isSetlistMode && (
          <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto mb-16 no-tap-propagate">
            {/* Song Meta Card */}
            <div className="bg-[#111422]/90 border border-white/5 rounded-2xl p-4 w-full text-center shadow-2xl backdrop-blur-md">
              <h2 className="text-lg font-bold text-white truncate">{activeSong.title}</h2>
              {activeSong.artist && <p className="text-xs text-slate-400 truncate mt-0.5">{activeSong.artist}</p>}
              <div className="text-xs text-purple-400 font-bold mt-2 font-display">
                {currentIndex + 1} de {songs.length}
              </div>
            </div>

            {/* Previous / Next Arrow Controls */}
            <div className="flex items-center gap-4 pointer-events-auto">
              <button
                onClick={handlePrevSong}
                disabled={currentIndex === 0}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-white/10 border border-white/10 text-white disabled:opacity-40 disabled:pointer-events-none active:bg-white/20 transition-all font-bold text-xl shadow-lg"
                aria-label="Anterior"
              >
                ‹
              </button>
              <button
                onClick={handleNextSong}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-white/10 border border-white/10 text-white active:bg-white/20 transition-all font-bold text-xl shadow-lg"
                aria-label="Próxima"
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
