'use client';

import type { Song } from '@/lib/types';

interface SongCardProps {
  song: Song;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  compact?: boolean;
}

export default function SongCard({ song, onView, onEdit, onDelete, compact = false }: SongCardProps) {
  return (
    <div
      className={`card group cursor-pointer ${compact ? 'p-3' : 'p-4'}`}
      onClick={onView}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <h3
            className={`font-display font-bold truncate ${compact ? 'text-sm' : 'text-base'}`}
            style={{ color: 'var(--foreground)' }}
          >
            {song.title}
          </h3>
          {song.artist && (
            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--muted)' }}>
              {song.artist}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 ml-3">
          {/* Key badge */}
          <span
            className="text-xs font-mono font-bold px-2 py-1 rounded-lg"
            style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}
          >
            {song.original_key || '—'}
          </span>

          {/* Action buttons */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {onEdit && (
              <button
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                className="btn-ghost !p-1.5"
                aria-label="Editar música"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </button>
            )}
            {onDelete && (
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="btn-ghost !p-1.5 text-red-400 hover:text-red-300"
                aria-label="Excluir música"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
