'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { 
  doc, 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  writeBatch,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';

import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import type { Song } from '@/lib/types';
import LiveMode from '@/components/LiveMode';
import { Reorder, useDragControls } from 'framer-motion';

interface SetlistSongItem {
  id: string;
  songId: string;
  orderIndex: number;
  song: Song;
}

export default function SetlistDetailPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const params = useParams();
  const router = useRouter();
  const setlistId = params.id as string;

  // Setlist Header & Notes State
  const [setlist, setSetlist] = useState<{ id: string; name: string; date: unknown; observations?: string } | null>(null);
  const [observations, setObservations] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Songs Lists State
  const [setlistSongs, setSetlistSongs] = useState<SetlistSongItem[]>([]); // mapped songs { song, songId, orderIndex }
  const [localSongs, setLocalSongs] = useState<SetlistSongItem[]>([]); // local list for drag/drop
  const [allSongs, setAllSongs] = useState<Song[]>([]); // user's repertório songs
  const [loading, setLoading] = useState(true);

  // Live Mode State
  const [liveModeData, setLiveModeData] = useState<{ songs: Song[]; startIndex: number } | null>(null);

  // Add Songs Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedSongIds, setSelectedSongIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // -------------------------------------------------------------
  // Real-time listener for Setlist Header
  // -------------------------------------------------------------
  useEffect(() => {
    if (!user || !setlistId) return;

    const setlistRef = doc(db, 'setlists', setlistId);
    const unsubscribeSetlist = onSnapshot(
      setlistRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setSetlist({ id: snapshot.id, ...data } as { id: string; name: string; date: unknown; observations?: string });
          // Only hydrate observations on first load (when still empty) to avoid overwriting user edits
          setObservations(prev => prev === '' ? (data.observations || '') : prev);

        } else {
          showToast('Setlist não encontrado.', 'error');
          router.push('/setlist');
        }
      },
      (error) => {
        console.error('Error fetching setlist:', error);
        showToast('Erro ao carregar setlist. Tente novamente.', 'error');
      }
    );

    return () => unsubscribeSetlist();
  }, [user, setlistId, router, showToast]);

  // -------------------------------------------------------------
  // Real-time listener for user's repertório and setlist songs
  // -------------------------------------------------------------
  useEffect(() => {
    if (!user || !setlistId) return;

    // Listen to all user songs in repertório
    const songsQuery = query(
      collection(db, 'songs'),
      where('userId', '==', user.id),
      orderBy('title')
    );

    let allFetchedSongs: Song[] = [];

    const unsubscribeSongs = onSnapshot(
      songsQuery,
      (snapshot) => {
        const list: Song[] = [];
        snapshot.forEach((doc) => {
          const d = doc.data();
          list.push({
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
        allFetchedSongs = list;
        setAllSongs(list);
      },
      (error) => {
        console.error('Error listening to songs:', error);
        showToast('Erro ao carregar músicas do repertório.', 'error');
      }
    );

    // Listen to songs added to this setlist
    const setlistSongsQuery = query(
      collection(db, 'setlist_songs'),
      where('setlistId', '==', setlistId),
      orderBy('orderIndex', 'asc')
    );

    const unsubscribeSetlistSongs = onSnapshot(
      setlistSongsQuery,
      (snapshot) => {
        const list: SetlistSongItem[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          // Find matching song details from repertório
          const songObj = allFetchedSongs.find(s => s.id === data.songId);
          if (songObj) {
            list.push({
              id: docSnap.id,
              songId: data.songId,
              orderIndex: data.orderIndex,
              song: songObj
            });
          } else {
            // Fallback if song is deleted or not loaded yet
            list.push({
              id: docSnap.id,
              songId: data.songId,
              orderIndex: data.orderIndex,
              song: {
                id: data.songId,
                user_id: '',
                title: 'Música Excluída',
                artist: '',
                original_key: '',
                content: { title: 'Música Excluída', artist: '', key: '', sections: [] },
                raw_text: '',
                created_at: '',
                updated_at: ''
              } as Song
            });
          }
        });

        // Filter out deleted placeholder songs if they occur
        const cleanList = list.filter(item => item.song.title !== 'Música Excluída');
        setSetlistSongs(cleanList);
        setLoading(false);
      },
      (error) => {
        console.error('Error listening to setlist songs:', error);
        showToast('Erro ao carregar músicas do setlist.', 'error');
        setLoading(false);
      }
    );

    return () => {
      unsubscribeSongs();
      unsubscribeSetlistSongs();
    };
  }, [user, setlistId, showToast]);

  // -------------------------------------------------------------
  // Sync drag-and-drop state locally to avoid snap-backs
  // -------------------------------------------------------------
  useEffect(() => {
    const fetchedIds = setlistSongs.map(s => s.songId).join(',');
    const localIds = localSongs.map(s => s.songId).join(',');
    
    if (fetchedIds !== localIds) {
      setLocalSongs(setlistSongs);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setlistSongs]);

  // -------------------------------------------------------------
  // Portuguese Date Formatting
  // -------------------------------------------------------------
  const formatDate = (dateValue: unknown) => {
    if (!dateValue) return '';
    let d: Date;
    
    if (dateValue && typeof (dateValue as Record<string, unknown>).toDate === 'function') {
      d = (dateValue as { toDate: () => Date }).toDate();
    } else if (dateValue instanceof Date) {
      d = dateValue;
    } else if (dateValue && typeof dateValue === 'object' && 'seconds' in dateValue) {
      d = new Date((dateValue as { seconds: number }).seconds * 1000);
    } else {
      d = new Date(String(dateValue));
    }

    if (isNaN(d.getTime())) return '';

    const formatted = d.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  // -------------------------------------------------------------
  // Delete Setlist
  // -------------------------------------------------------------
  const handleDeleteSetlist = async () => {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      // Auto-reset confirm state after 4 seconds if user doesn't confirm
      setTimeout(() => setDeleteConfirm(false), 4000);
      return;
    }
    if (!user) return;
    try {
      const batch = writeBatch(db);
      // Delete all setlist_songs documents
      setlistSongs.forEach(item => {
        batch.delete(doc(db, 'setlist_songs', `${setlistId}_${item.songId}`));
      });
      // Delete the setlist document itself
      batch.delete(doc(db, 'setlists', setlistId));
      await batch.commit();
      showToast('Setlist excluído.', 'success');
      router.push('/setlist');
    } catch (err) {
      console.error(err);
      showToast('Erro ao excluir setlist. Tente novamente.', 'error');
    }
  };

  // -------------------------------------------------------------
  // Drag and Drop Firestore Saver
  // -------------------------------------------------------------
  const handleReorder = async (newOrderedItems: SetlistSongItem[]) => {
    setLocalSongs(newOrderedItems);
    if (!user) return;

    try {
      const batch = writeBatch(db);
      newOrderedItems.forEach((item, index) => {
        const docRef = doc(db, 'setlist_songs', `${setlistId}_${item.songId}`);
        batch.update(docRef, { orderIndex: index });
      });
      await batch.commit();
    } catch (error) {
      console.error('Error saving order:', error);
      showToast('Erro ao salvar ordem. Tente novamente.', 'error');
    }
  };

  // -------------------------------------------------------------
  // Remove Song from Setlist
  // -------------------------------------------------------------
  const handleRemoveSong = async (songId: string) => {
    if (!user) return;
    try {
      const batch = writeBatch(db);
      
      // Delete the target song doc
      const targetRef = doc(db, 'setlist_songs', `${setlistId}_${songId}`);
      batch.delete(targetRef);
      
      // Re-index remaining songs
      const remaining = setlistSongs
        .filter(s => s.songId !== songId)
        .sort((a, b) => a.orderIndex - b.orderIndex);
        
      remaining.forEach((item, index) => {
        const docRef = doc(db, 'setlist_songs', `${setlistId}_${item.songId}`);
        batch.update(docRef, { orderIndex: index });
      });
      
      await batch.commit();
      showToast('Música removida da setlist.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Erro ao remover música. Tente novamente.', 'error');
    }
  };

  // -------------------------------------------------------------
  // Debounced Observations Auto-saving
  // -------------------------------------------------------------
  const handleObservationsChange = (text: string) => {
    setObservations(text);
    setSaveStatus('idle');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      try {
        const docRef = doc(db, 'setlists', setlistId);
        await updateDoc(docRef, {
          observations: text,
          updatedAt: serverTimestamp()
        });
        setSaveStatus('saved');
        // Clear saved status visual representation after 3 seconds
        setTimeout(() => setSaveStatus('idle'), 3000);
      } catch (err) {
        console.error(err);
        showToast('Erro ao salvar observações. Tente novamente.', 'error');
        setSaveStatus('idle');
      }
    }, 1000);
  };

  // -------------------------------------------------------------
  // Add Songs Selection Logic
  // -------------------------------------------------------------
  const openAddSongsModal = () => {
    const currentIds = setlistSongs.map(s => s.songId);
    setSelectedSongIds(currentIds);
    setSearchTerm('');
    setIsAddModalOpen(true);
  };

  const handleToggleSelectSong = (songId: string) => {
    setSelectedSongIds(prev => 
      prev.includes(songId) 
        ? prev.filter(id => id !== songId) 
        : [...prev, songId]
    );
  };

  const handleSaveAddSongs = async () => {
    if (!user) return;
    try {
      const batch = writeBatch(db);
      const currentSongIds = setlistSongs.map(s => s.songId);

      // Songs to remove
      const toRemove = currentSongIds.filter(id => !selectedSongIds.includes(id));
      toRemove.forEach(songId => {
        const docRef = doc(db, 'setlist_songs', `${setlistId}_${songId}`);
        batch.delete(docRef);
      });

      // Songs to keep
      const keptSongs = setlistSongs.filter(s => selectedSongIds.includes(s.songId));
      keptSongs.sort((a, b) => a.orderIndex - b.orderIndex);
      keptSongs.forEach((item, index) => {
        const docRef = doc(db, 'setlist_songs', `${setlistId}_${item.songId}`);
        batch.update(docRef, { orderIndex: index });
      });

      // Songs to add
      const toAdd = selectedSongIds.filter(id => !currentSongIds.includes(id));
      toAdd.forEach((songId, index) => {
        const docRef = doc(db, 'setlist_songs', `${setlistId}_${songId}`);
        batch.set(docRef, {
          userId: user.id,
          setlistId,
          songId,
          orderIndex: keptSongs.length + index
        });
      });

      await batch.commit();
      showToast('Setlist atualizado com sucesso!', 'success');
      setIsAddModalOpen(false);
    } catch (error) {
      console.error(error);
      showToast('Erro ao adicionar músicas. Tente novamente.', 'error');
    }
  };

  // Group user repertório by artist for the modal list
  const getGroupedSongs = () => {
    const filtered = allSongs.filter(s => 
      s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.artist && s.artist.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const groups: Record<string, Song[]> = {};
    filtered.forEach(song => {
      const artist = song.artist?.trim() || 'Sem Artista';
      if (!groups[artist]) groups[artist] = [];
      groups[artist].push(song);
    });

    const sortedArtists = Object.keys(groups).sort((a, b) => {
      if (a === 'Sem Artista') return 1;
      if (b === 'Sem Artista') return -1;
      return a.localeCompare(b);
    });

    sortedArtists.forEach(artist => {
      groups[artist].sort((a, b) => a.title.localeCompare(b.title));
    });

    return { groups, sortedArtists };
  };

  if (!setlist || loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    );
  }

  const { groups, sortedArtists } = getGroupedSongs();

  // Full-screen Live Mode Render
  if (liveModeData) {
    return (
      <LiveMode
        songs={liveModeData.songs}
        initialIndex={liveModeData.startIndex}
        onClose={() => setLiveModeData(null)}
      />
    );
  }

  return (
    <div className="page-enter space-y-6 pb-20">
      {/* Back & Header */}
      <div className="space-y-4">
        <button 
          onClick={() => router.push('/setlist')}
          className="btn-ghost !px-0 flex items-center gap-1.5 text-sm font-medium"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Voltar para setlists
        </button>

        <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
              {setlist.name}
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              {formatDate(setlist.date)}
            </p>
          </div>
          {/* Delete setlist button — requires double tap to confirm */}
          <button
            onClick={handleDeleteSetlist}
            className={`btn-ghost !p-2.5 rounded-full flex-shrink-0 ml-3 transition-all duration-200 ${
              deleteConfirm
                ? 'bg-red-500/15 text-red-400 ring-1 ring-red-500/40'
                : 'text-slate-500 hover:text-red-400'
            }`}
            title={deleteConfirm ? 'Toque novamente para confirmar' : 'Excluir setlist'}
            aria-label={deleteConfirm ? 'Confirmar exclusão' : 'Excluir setlist'}
          >
            {deleteConfirm ? (
              <span className="text-[11px] font-bold px-1">Confirmar</span>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        {localSongs.length > 0 && (
          <button
            onClick={() => setLiveModeData({ songs: localSongs.map(s => s.song), startIndex: 0 })}
            className="btn-primary flex-1 flex items-center justify-center gap-2 text-sm"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
            ▶ Ao Vivo
          </button>
        )}
        <button
          onClick={openAddSongsModal}
          className={`${localSongs.length > 0 ? 'btn-secondary flex-1' : 'btn-primary w-full'} flex items-center justify-center gap-2 text-sm`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Adicionar músicas
        </button>
      </div>

      {/* Drag & Drop Songs List */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-lg" style={{ color: 'var(--foreground)' }}>
          Músicas ({localSongs.length})
        </h3>

        {localSongs.length === 0 ? (
          <div className="text-center py-10 card p-6 bg-transparent border-dashed">
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              Nenhuma música neste setlist. Toque em &quot;Adicionar músicas&quot; para selecionar.
            </p>
          </div>
        ) : (
          <Reorder.Group 
            axis="y" 
            values={localSongs} 
            onReorder={handleReorder}
            className="space-y-2"
          >
            {localSongs.map((item, idx) => (
              <DetailSongItem
                key={item.songId}
                item={item}
                idx={idx}
                onPlay={() => setLiveModeData({ songs: localSongs.map(s => s.song), startIndex: idx })}
                onRemove={() => handleRemoveSong(item.songId)}
              />
            ))}
          </Reorder.Group>
        )}
      </div>

      {/* Observations / notes field */}
      <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-bold text-lg" style={{ color: 'var(--foreground)' }}>
            Observações e direção
          </h3>
          {saveStatus === 'saving' && (
            <span className="text-xs flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <div className="w-3.5 h-3.5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
              Salvando...
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--accent)' }}>
              ✓ Salvo
            </span>
          )}
        </div>

        <textarea
          value={observations}
          onChange={(e) => handleObservationsChange(e.target.value)}
          placeholder="Descreva a dinâmica das músicas, direção do culto, transições, notas para a equipe..."
          className="input-field min-h-[140px] resize-y font-sans leading-relaxed"
        />
      </div>

      {/* Grouped Add Songs Modal Overlay */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#05070c] animate-fade-in">
          {/* Header */}
          <div className="p-4 border-b flex items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold font-display truncate text-white">Selecionar músicas</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {selectedSongIds.length} {selectedSongIds.length === 1 ? 'música selecionada' : 'músicas selecionadas'}
              </p>
            </div>
            
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="btn-ghost !p-2 rounded-full bg-white/5 text-slate-300"
              aria-label="Fechar"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Search bar */}
          <div className="p-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="relative">
              <svg
                width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                className="absolute left-4 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              >
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar música ou artista..."
                className="input-field !pl-11"
              />
            </div>
          </div>

          {/* Grouped Lists */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {sortedArtists.length === 0 ? (
              <p className="text-sm text-center py-10" style={{ color: 'var(--muted)' }}>
                Nenhuma música encontrada.
              </p>
            ) : (
              sortedArtists.map(artist => (
                <div key={artist} className="space-y-2">
                  {/* Artist Header Folder Representation */}
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-white/5 pb-1">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
                    </svg>
                    {artist}
                  </div>

                  {/* Group items */}
                  <div className="grid grid-cols-1 gap-2 pl-2">
                    {groups[artist].map(song => {
                      const isSelected = selectedSongIds.includes(song.id);
                      return (
                        <div
                          key={song.id}
                          onClick={() => handleToggleSelectSong(song.id)}
                          className={`flex items-center justify-between p-3.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                            isSelected 
                              ? 'border-indigo-500 bg-indigo-500/10' 
                              : 'border-slate-800 bg-slate-900/50 hover:bg-slate-900'
                          }`}
                        >
                          <div className="min-w-0 pr-4">
                            <span className="font-semibold text-sm text-white truncate block">
                              {song.title}
                            </span>
                            {song.artist && (
                              <span className="text-xs block mt-0.5" style={{ color: 'var(--muted)' }}>
                                {song.artist}
                              </span>
                            )}
                          </div>
                          
                          {/* Checkmark or empty circle */}
                          <div className="flex-shrink-0 flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold bg-white/5 text-indigo-400 px-1.5 py-0.5 rounded">
                              {song.original_key || '—'}
                            </span>
                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                              isSelected 
                                ? 'bg-indigo-500 border-indigo-500 text-white' 
                                : 'border-slate-700'
                            }`}>
                              {isSelected && (
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Bottom Bar Action */}
          <div className="p-4 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              onClick={handleSaveAddSongs}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3.5 text-sm font-bold shadow-lg"
            >
              Adicionar {selectedSongIds.length} {selectedSongIds.length === 1 ? 'música' : 'músicas'} ao setlist
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------
// Sub-component for individual reorderable setlist song item
// -----------------------------------------------------------------
interface DetailSongItemProps {
  item: { song: Song; songId: string; orderIndex: number };
  idx: number;
  onPlay: () => void;
  onRemove: () => void;
}

function DetailSongItem({ item, idx, onPlay, onRemove }: DetailSongItemProps) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={dragControls}
      className="flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer bg-[var(--surface)] hover:bg-[var(--surface-hover)] border-[var(--border)] group"
      onClick={onPlay}
      style={{ touchAction: 'none' }} // Stops mobile touch scroll conflict when dragging
    >
      {/* Order numbering */}
      <span className="text-xs font-bold w-6 text-center" style={{ color: 'var(--muted)' }}>
        {idx + 1}
      </span>
      
      {/* Title & Artist */}
      <div className="flex-1 min-w-0 pr-4">
        <span className="text-sm font-bold block truncate" style={{ color: 'var(--foreground)' }}>
          {item.song.title}
        </span>
        {item.song.artist && (
          <span className="text-xs block mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
            {item.song.artist}
          </span>
        )}
      </div>

      <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded" style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}>
        {item.song.original_key || '—'}
      </span>

      {/* Drag handle */}
      <div
        className="p-2 text-slate-400 hover:text-slate-200 cursor-grab active:cursor-grabbing text-lg leading-none select-none transition-colors"
        onPointerDown={(e) => {
          e.stopPropagation();
          dragControls.start(e);
        }}
      >
        ⠿
      </div>

      {/* Remove button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="opacity-0 group-hover:opacity-100 transition-opacity btn-ghost !p-2 text-slate-400 hover:text-red-400"
        aria-label="Remover da setlist"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
    </Reorder.Item>
  );
}
