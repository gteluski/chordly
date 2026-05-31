'use client';

import { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, setDoc, updateDoc, deleteDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import type { Setlist, Song } from '@/lib/types';
import SetlistCard from '@/components/SetlistCard';
import ChordChart from '@/components/ChordChart';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';

export default function SetlistPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [setlistSongs, setSetlistSongs] = useState<Record<string, Array<{ song: Song; setlistSongId: string; orderIndex: number }>>>({});
  const [allSongs, setAllSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreate, setShowCreate] = useState(false);
  const [newSetlistName, setNewSetlistName] = useState('');
  const [showAddSongs, setShowAddSongs] = useState<string | null>(null); // setlist id
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [viewSong, setViewSong] = useState<Song | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchSetlists = useCallback(async () => {
    if (!user) return;
    try {
      // First fetch all songs for lookup and "add" modal
      const songsQuery = query(
        collection(db, 'songs'),
        where('userId', '==', user.id),
        orderBy('title')
      );
      const songsSnap = await getDocs(songsQuery);
      const songsList: Song[] = [];
      songsSnap.forEach((doc) => {
        const d = doc.data();
        songsList.push({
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
      setAllSongs(songsList);

      // Now fetch setlists
      const setlistsQuery = query(
        collection(db, 'setlists'),
        where('userId', '==', user.id),
        orderBy('createdAt', 'desc')
      );
      const setlistsSnap = await getDocs(setlistsQuery);
      const setlistsList: Setlist[] = [];
      const songMap: Record<string, Array<{ song: Song; setlistSongId: string; orderIndex: number }>> = {};

      setlistsSnap.forEach((docSnap) => {
        const d = docSnap.data();
        const setlistId = docSnap.id;
        
        setlistsList.push({
          id: setlistId,
          user_id: d.userId,
          name: d.name,
          created_at: d.createdAt ? (d.createdAt.toDate ? d.createdAt.toDate().toISOString() : d.createdAt) : '',
        });

        const songsArray = d.songs || [];
        songMap[setlistId] = songsArray.map((item: { songId: string; orderIndex: number }) => {
          const songObj = songsList.find(s => s.id === item.songId);
          return {
            song: songObj || {
              id: item.songId,
              user_id: d.userId,
              title: 'Música Excluída',
              artist: '',
              original_key: '',
              content: { title: 'Música Excluída', artist: '', key: '', sections: [] },
              raw_text: '',
              created_at: '',
              updated_at: ''
            },
            setlistSongId: `${setlistId}::${item.songId}`,
            orderIndex: item.orderIndex
          };
        }).filter((item: { song: Song; setlistSongId: string; orderIndex: number }) => item.song.title !== 'Música Excluída'); // filter out deleted songs if any
      });

      setSetlists(setlistsList);
      setSetlistSongs(songMap);
    } catch (error) {
      console.error(error);
      showToast('Erro ao carregar setlists', 'error');
    }
    setLoading(false);
  }, [user, showToast]);

  useEffect(() => {
    fetchSetlists();
  }, [fetchSetlists]);

  const handleCreateSetlist = async () => {
    if (!user || !newSetlistName.trim()) return;
    try {
      const id = uuidv4();
      await setDoc(doc(db, 'setlists', id), {
        userId: user.id,
        name: newSetlistName.trim(),
        createdAt: serverTimestamp(),
        songs: []
      });
      showToast('Setlist criada!', 'success');
      setNewSetlistName('');
      setShowCreate(false);
      fetchSetlists();
    } catch (error) {
      console.error(error);
      showToast('Erro ao criar setlist', 'error');
    }
  };

  const handleDeleteSetlist = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'setlists', id));
      showToast('Setlist excluída', 'success');
      fetchSetlists();
    } catch (error) {
      console.error(error);
      showToast('Erro ao excluir setlist', 'error');
    }
  };

  const handleAddSongToSetlist = async (setlistId: string, songId: string) => {
    try {
      const docRef = doc(db, 'setlists', setlistId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        const songsArray = data.songs || [];
        const orderIndex = songsArray.length;
        
        // Push the new song reference
        const updatedSongs = [...songsArray, { songId, orderIndex }];
        await updateDoc(docRef, { songs: updatedSongs });
        showToast('Música adicionada!', 'success');
        fetchSetlists();
      }
    } catch (error) {
      console.error(error);
      showToast('Erro ao adicionar música', 'error');
    }
  };

  const handleRemoveSong = async (setlistSongId: string) => {
    const [setlistId, songId] = setlistSongId.split('::');
    try {
      const docRef = doc(db, 'setlists', setlistId);
      const setlistSnap = await getDoc(docRef);
      if (setlistSnap.exists()) {
        const data = setlistSnap.data();
        const songsArray = data.songs || [];
        const updatedSongs = songsArray
          .filter((s: { songId: string; orderIndex: number }) => s.songId !== songId)
          .map((s: { songId: string; orderIndex: number }, idx: number) => ({ ...s, orderIndex: idx })); // re-index
        await updateDoc(docRef, { songs: updatedSongs });
        fetchSetlists();
      }
    } catch (error) {
      console.error(error);
      showToast('Erro ao remover música', 'error');
    }
  };

  // Song viewer
  if (viewSong) {
    return (
      <div className="page-enter">
        <ChordChart data={viewSong.content} onClose={() => setViewSong(null)} />
      </div>
    );
  }

  const filteredSongs = allSongs.filter(
    (s) =>
      s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.artist && s.artist.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="page-enter">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
            Setlists
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            Organize suas músicas para os cultos
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2 text-sm">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nova
        </button>
      </div>

      {/* Setlist list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : setlists.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--input-bg)' }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
          </div>
          <h3 className="font-display font-bold text-lg mb-1" style={{ color: 'var(--foreground)' }}>
            Nenhuma setlist ainda
          </h3>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Crie sua primeira setlist para organizar as músicas do culto
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {setlists.map((setlist) => (
            <SetlistCard
              key={setlist.id}
              setlist={setlist}
              songs={setlistSongs[setlist.id] || []}
              onDelete={() => setDeleteConfirm(setlist.id)}
              onAddSongs={() => setShowAddSongs(setlist.id)}
              onRemoveSong={handleRemoveSong}
              onViewSong={(song) => setViewSong(song)}
            />
          ))}
        </div>
      )}

      {/* Create Setlist Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Nova Setlist">
        <div className="space-y-4">
          <input
            type="text"
            value={newSetlistName}
            onChange={(e) => setNewSetlistName(e.target.value)}
            placeholder="Nome da setlist (ex: Culto Domingo)"
            className="input-field"
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleCreateSetlist()}
          />
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowCreate(false)} className="btn-secondary text-sm">
              Cancelar
            </button>
            <button onClick={handleCreateSetlist} className="btn-primary text-sm">
              Criar
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Songs Modal */}
      <Modal
        isOpen={!!showAddSongs}
        onClose={() => { setShowAddSongs(null); setSearchTerm(''); }}
        title="Adicionar Músicas"
        maxWidth="32rem"
      >
        <div className="space-y-3">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por título ou artista..."
            className="input-field"
            autoFocus
          />
          <div className="max-h-64 overflow-y-auto space-y-2">
            {filteredSongs.length === 0 ? (
              <p className="text-sm text-center py-4" style={{ color: 'var(--muted)' }}>
                Nenhuma música encontrada. Importe músicas na aba Editar.
              </p>
            ) : (
              filteredSongs.map((song) => {
                const alreadyAdded = (setlistSongs[showAddSongs!] || []).some(
                  (s) => s.song.id === song.id
                );
                return (
                  <div
                    key={song.id}
                    className={`flex items-center justify-between p-3 rounded-xl transition-colors ${
                      alreadyAdded ? 'opacity-50' : 'hover:bg-[var(--surface-hover)] cursor-pointer'
                    }`}
                    onClick={() => !alreadyAdded && showAddSongs && handleAddSongToSetlist(showAddSongs, song.id)}
                  >
                    <div>
                      <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                        {song.title}
                      </span>
                      {song.artist && (
                        <span className="text-xs ml-2" style={{ color: 'var(--muted)' }}>
                          {song.artist}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}>
                        {song.original_key || '—'}
                      </span>
                      {alreadyAdded && (
                        <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                          Adicionada
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => deleteConfirm && handleDeleteSetlist(deleteConfirm)}
        title="Excluir Setlist"
        message="Tem certeza que deseja excluir esta setlist? As músicas não serão excluídas do seu repertório."
        confirmLabel="Excluir"
        danger
      />
    </div>
  );
}
