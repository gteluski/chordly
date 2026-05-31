'use client';

import { useState, useEffect, useRef } from 'react';
import { db } from '@/lib/firebase';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  serverTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { v4 as uuidv4 } from 'uuid';
import SetlistCard from '@/components/SetlistCard';

interface SetlistData {
  id: string;
  name: string;
  date?: unknown;
  observations?: string;
  createdAt?: unknown;
}

export default function SetlistPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [setlists, setSetlists] = useState<SetlistData[]>([]);
  const [songCounts, setSongCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [dateString, setDateString] = useState('');
  const [saving, setSaving] = useState(false);

  const dateInputRef = useRef<HTMLInputElement>(null);

  // -------------------------------------------------------------
  // Real-time listener for Setlists
  // -------------------------------------------------------------
  useEffect(() => {
    if (!user) return;

    const setlistsQuery = query(
      collection(db, 'setlists'),
      where('userId', '==', user.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeSetlists = onSnapshot(
      setlistsQuery,
      (snapshot) => {
        const list: SetlistData[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as SetlistData);
        });
        setSetlists(list);
        setLoading(false);
      },
      (error) => {
        console.error('Error listening to setlists:', error);
        showToast('Erro ao carregar setlists. Tente novamente.', 'error');
        setLoading(false);
      }
    );

    // Real-time listener for setlist song counts
    const songsQuery = query(
      collection(db, 'setlist_songs'),
      where('userId', '==', user.id)
    );

    const unsubscribeSongs = onSnapshot(
      songsQuery,
      (snapshot) => {
        const counts: Record<string, number> = {};
        snapshot.forEach((doc) => {
          const data = doc.data();
          const sid = data.setlistId;
          if (sid) {
            counts[sid] = (counts[sid] || 0) + 1;
          }
        });
        setSongCounts(counts);
      },
      (error) => {
        console.error('Error listening to setlist songs:', error);
      }
    );

    return () => {
      unsubscribeSetlists();
      unsubscribeSongs();
    };
  }, [user, showToast]);

  // -------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------
  const handleCalendarClick = () => {
    if (dateInputRef.current) {
      if (typeof dateInputRef.current.showPicker === 'function') {
        dateInputRef.current.showPicker();
      } else {
        dateInputRef.current.click();
      }
    }
  };

  const handleCreateSetlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Usuário não autenticado.', 'error');
      return;
    }
    if (!name.trim() || !dateString) return;

    setSaving(true);
    try {
      const setlistId = uuidv4();
      
      // Parse local date input (YYYY-MM-DD) to date object using UTC noon to prevent timezone offsets
      const [year, month, day] = dateString.split('-').map(Number);
      const selectedDate = new Date(year, month - 1, day, 12, 0, 0);

      await setDoc(doc(db, 'setlists', setlistId), {
        userId: user.id,
        name: name.trim(),
        date: Timestamp.fromDate(selectedDate),
        observations: '',
        songs: [], // maintain backward compatibility if other places read this
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      showToast('Setlist criado com sucesso!', 'success');
      
      // Reset state and close modal
      setName('');
      setDateString('');
      setIsModalOpen(false);
    } catch (error) {
      console.error('Error creating setlist:', error);
      showToast('Erro ao criar setlist. Tente novamente.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const getFormattedSelectedDate = () => {
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-').map(Number);
    const d = new Date(year, month - 1, day, 12, 0, 0);
    const formatted = d.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    return `Data: ${formatted}`;
  };

  const isFormValid = name.trim() && dateString;

  return (
    <div className="page-enter relative min-h-[70vh]">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
          Setlists
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          Organize suas músicas para os cultos
        </p>
      </div>

      {/* Setlists Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
        </div>
      ) : setlists.length === 0 ? (
        <div className="text-center py-20 card p-8 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl mb-4 flex items-center justify-center" style={{ background: 'var(--input-bg)' }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.5">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
          </div>
          <h3 className="font-display font-bold text-lg mb-1" style={{ color: 'var(--foreground)' }}>
            Nenhum setlist criado
          </h3>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Toque em + para começar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {setlists.map((setlist) => (
            <SetlistCard
              key={setlist.id}
              setlist={setlist}
              songCount={songCounts[setlist.id] || 0}
            />
          ))}
        </div>
      )}

      {/* Floating Add Action Button */}
      <button
        onClick={() => setIsModalOpen(true)}
        className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 w-14 h-14 rounded-full flex items-center justify-center z-40 transition-all duration-200 hover:scale-110 active:scale-95 bg-gradient-to-tr from-indigo-600 to-purple-500 shadow-lg shadow-indigo-500/30 border border-white/10"
        aria-label="Criar Novo Setlist"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>

      {/* Modal / Bottom Sheet */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setIsModalOpen(false)}
          />

          {/* Modal Container */}
          <div 
            className="bg-[var(--surface)] border border-[var(--border)] w-full max-w-md rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl z-10 transition-all duration-300 animate-slide-up sm:animate-scale-in"
            style={{ 
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display font-bold text-xl" style={{ color: 'var(--foreground)' }}>
                Novo Setlist
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="btn-ghost !p-1.5"
                aria-label="Fechar"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreateSetlist} className="space-y-5">
              {/* Name field */}
              <div>
                <label className="text-xs font-bold mb-1.5 block tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                  Nome do setlist
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Culto Domingo Manhã"
                  className="input-field"
                  autoFocus
                />
              </div>

              {/* Date Selector Row */}
              <div>
                <label className="text-xs font-bold mb-1.5 block tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                  Data do Culto
                </label>
                
                <div className="flex gap-2 items-center">
                  {/* Fake input trigger calendar */}
                  <button
                    type="button"
                    onClick={handleCalendarClick}
                    className="btn-secondary !py-3 flex-1 flex items-center justify-between gap-3 text-sm text-left truncate font-medium"
                  >
                    <span className={dateString ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'}>
                      {dateString ? dateString : 'Selecionar data'}
                    </span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                  </button>
                  
                  {/* Hidden Native Date Input */}
                  <input
                    type="date"
                    ref={dateInputRef}
                    value={dateString}
                    onChange={(e) => setDateString(e.target.value)}
                    className="opacity-0 absolute pointer-events-none w-0 h-0"
                  />
                </div>

                {/* Formatted Date Display */}
                {dateString && (
                  <p className="text-xs font-medium mt-2 capitalize" style={{ color: 'var(--accent)' }}>
                    {getFormattedSelectedDate()}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 justify-end pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary text-sm !px-5"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!isFormValid || saving}
                  className={`btn-primary text-sm !px-5 ${
                    (!isFormValid || saving) ? 'opacity-40 pointer-events-none' : ''
                  }`}
                >
                  {saving ? 'Criando...' : 'Criar Setlist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
