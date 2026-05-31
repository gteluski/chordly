'use client';

import { useState } from 'react';
import type { Setlist, Song } from '@/lib/types';

interface SetlistCardProps {
  setlist: Setlist;
  songs: Array<{ song: Song; setlistSongId: string; orderIndex: number }>;
  onDelete: () => void;
  onAddSongs: () => void;
  onRemoveSong: (setlistSongId: string) => void;
  onViewSong: (song: Song) => void;
}

export default function SetlistCard({
  setlist,
  songs,
  onDelete,
  onAddSongs,
  onRemoveSong,
  onViewSong,
}: SetlistCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          {/* Folder icon */}
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #6C63FF22, #8B83FF11)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
          </div>
          <div>
            <h3 className="font-display font-bold" style={{ color: 'var(--foreground)' }}>
              {setlist.name}
            </h3>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {songs.length} {songs.length === 1 ? 'música' : 'músicas'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="btn-ghost !p-1.5 text-red-400 hover:text-red-300"
            aria-label="Excluir setlist"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </button>
          <svg
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            style={{ color: 'var(--muted)' }}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="animate-slide-up border-t px-4 pb-4" style={{ borderColor: 'var(--border)' }}>
          {songs.length === 0 ? (
            <p className="text-sm py-4 text-center" style={{ color: 'var(--muted)' }}>
              Nenhuma música adicionada
            </p>
          ) : (
            <div className="space-y-2 pt-3">
              {songs.sort((a, b) => a.orderIndex - b.orderIndex).map(({ song, setlistSongId }, idx) => (
                <div
                  key={setlistSongId}
                  className="flex items-center gap-3 p-2 rounded-xl transition-colors hover:bg-[var(--surface-hover)] cursor-pointer group"
                  onClick={() => onViewSong(song)}
                >
                  <span className="text-xs font-bold w-6 text-center" style={{ color: 'var(--muted)' }}>
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium truncate block" style={{ color: 'var(--foreground)' }}>
                      {song.title}
                    </span>
                  </div>
                  <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}>
                    {song.original_key || '—'}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); onRemoveSong(setlistSongId); }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity btn-ghost !p-1"
                    aria-label="Remover da setlist"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={(e) => { e.stopPropagation(); onAddSongs(); }}
            className="btn-secondary w-full text-sm mt-3 flex items-center justify-center gap-2"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Adicionar músicas
          </button>
        </div>
      )}
    </div>
  );
}
