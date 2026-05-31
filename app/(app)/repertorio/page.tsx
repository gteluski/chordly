'use client';

import { useState, useEffect, useCallback } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import type { Song } from '@/lib/types';
import SongCard from '@/components/SongCard';
import ChordChart from '@/components/ChordChart';
import ConfirmDialog from '@/components/ConfirmDialog';

export default function RepertorioPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewSong, setViewSong] = useState<Song | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchSongs = useCallback(async () => {
    if (!user) return;
    try {
      const q = query(
        collection(db, 'songs'),
        where('userId', '==', user.id),
        orderBy('updatedAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const fetchedSongs: Song[] = [];
      querySnapshot.forEach((doc) => {
        const d = doc.data();
        fetchedSongs.push({
          id: doc.id,
          user_id: d.userId,
          title: d.title,
          artist: d.artist,
          original_key: d.originalKey,
          content: d.content,
          raw_text: d.rawText,
          created_at: d.createdAt ? (d.createdAt.toDate ? d.createdAt.toDate().toISOString() : d.createdAt) : '',
          updated_at: d.updatedAt ? (d.updatedAt.toDate ? d.updatedAt.toDate().toISOString() : d.updatedAt) : '',
        } as Song);
      });
      setSongs(fetchedSongs);
    } catch (error) {
      console.error(error);
      showToast('Erro ao carregar músicas', 'error');
    }
    setLoading(false);
  }, [user, showToast]);

  useEffect(() => {
    fetchSongs();
  }, [fetchSongs]);

  const handleDelete = async (id: string) => {
    if (!user) return;
    try {
      // Delete from songs
      await deleteDoc(doc(db, 'songs', id));
      
      // Update setlists to remove references to this song
      const q = query(collection(db, 'setlists'), where('userId', '==', user.id));
      const setlistsSnap = await getDocs(q);
      for (const setlistDoc of setlistsSnap.docs) {
        const setlistData = setlistDoc.data();
        const songsArray = setlistData.songs || [];
        const hasSong = songsArray.some((s: { songId: string; orderIndex: number }) => s.songId === id);
        if (hasSong) {
          const updatedSongs = songsArray
            .filter((s: { songId: string; orderIndex: number }) => s.songId !== id)
            .map((s: { songId: string; orderIndex: number }, idx: number) => ({ ...s, orderIndex: idx })); // re-index
          await updateDoc(doc(db, 'setlists', setlistDoc.id), { songs: updatedSongs });
        }
      }
      
      showToast('Música excluída', 'success');
      fetchSongs();
    } catch (error) {
      console.error(error);
      showToast('Erro ao excluir música', 'error');
    }
  };

  const filtered = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      (s.artist && s.artist.toLowerCase().includes(search.toLowerCase()))
  );

  if (viewSong) {
    return (
      <div className="page-enter">
        <ChordChart data={viewSong.content} onClose={() => setViewSong(null)} />
      </div>
    );
  }

  return (
    <div className="page-enter">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
          Repertório
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          Todas as suas cifras salvas
        </p>
      </div>

      {/* Search */}
      <div className="mb-6 relative">
        <svg
          width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          className="absolute left-4 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--muted)' }}
        >
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título ou artista..."
          className="input-field !pl-12"
        />
      </div>

      {/* Song List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--input-bg)' }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <h3 className="font-display font-bold text-lg mb-1" style={{ color: 'var(--foreground)' }}>
            {search ? 'Nenhuma música encontrada' : 'Repertório vazio'}
          </h3>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {search
              ? 'Tente buscar com outros termos'
              : 'Importe suas cifras na aba Editar'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((song) => (
            <SongCard
              key={song.id}
              song={song}
              onView={() => setViewSong(song)}
              onEdit={() => {
                // Navigate to editor with song data
                window.location.href = `/editar?edit=${song.id}`;
              }}
              onDelete={() => setDeleteId(song.id)}
            />
          ))}
        </div>
      )}

      {/* Stats */}
      {!loading && songs.length > 0 && (
        <div className="mt-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
          {songs.length} {songs.length === 1 ? 'música' : 'músicas'} no repertório
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && handleDelete(deleteId)}
        title="Excluir Música"
        message="Tem certeza que deseja excluir esta música? Ela será removida de todas as setlists."
        confirmLabel="Excluir"
        danger
      />
    </div>
  );
}
