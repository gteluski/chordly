'use client';

import { useState, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { db, storage, auth } from '@/lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { parseTxtToChordChart } from '@/lib/parseTxt';
import type { ChordChartData, Song } from '@/lib/types';
import ChordChart from '@/components/ChordChart';
import ChordEditor from '@/components/ChordEditor';

type Step = 'import' | 'preview' | 'edit';

export default function EditarPageWrapper() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    }>
      <EditarPage />
    </Suspense>
  );
}

function EditarPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');

  const [step, setStep] = useState<Step>('import');
  const [rawText, setRawText] = useState('');
  const [chartData, setChartData] = useState<ChordChartData | null>(null);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [saving, setSaving] = useState(false);

  // Load existing song for editing
  useEffect(() => {
    if (editId && user) {
      const docRef = doc(db, 'songs', editId);
      getDoc(docRef).then((docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const song = {
            id: docSnap.id,
            user_id: data.userId,
            title: data.title,
            artist: data.artist,
            original_key: data.originalKey,
            content: data.content,
            raw_text: data.rawText,
            created_at: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().toISOString() : data.createdAt) : '',
            updated_at: data.updatedAt ? (data.updatedAt.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt) : '',
          } as Song;
          setEditingSong(song);
          setChartData(song.content);
          setRawText(song.raw_text);
          setStep('edit');
        }
      });
    }
  }, [editId, user]);

  const handleFileImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    setRawText(text);

    const parsed = parseTxtToChordChart(text);
    setChartData(parsed);
    setStep('preview');
  }, []);

  const handleTextPaste = useCallback(() => {
    if (!rawText.trim()) return;
    const parsed = parseTxtToChordChart(rawText);
    setChartData(parsed);
    setStep('preview');
  }, [rawText]);

  const handleSave = useCallback(async (data?: ChordChartData) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      showToast('Você precisa estar logado para salvar.', 'error');
      return;
    }
    const toSave = data || chartData;
    if (!toSave) return;

    setSaving(true);

    try {
      const songId = editingSong ? editingSong.id : uuidv4();
      
      // Upload rawText to Storage
      try {
        const fileBlob = new Blob([rawText], { type: 'text/plain' });
        const storageRef = ref(storage, `users/${currentUser.uid}/songs/${songId}/original.txt`);
        await uploadBytes(storageRef, fileBlob);
      } catch (err) {
        console.error("Error uploading to Firebase Storage:", err);
      }

      const songData = {
        userId: currentUser.uid,
        title: toSave.title,
        artist: toSave.artist || null,
        originalKey: toSave.key,
        content: toSave,
        rawText: rawText,
        updatedAt: serverTimestamp(),
      };

      if (editingSong) {
        // Update existing song
        await setDoc(doc(db, 'songs', songId), songData, { merge: true });
      } else {
        // Create new song
        await setDoc(doc(db, 'songs', songId), {
          ...songData,
          createdAt: serverTimestamp(),
        });
      }
      showToast('Música salva no repertório com sucesso!', 'success');
      router.push('/repertorio');
    } catch (error) {
      console.error('Erro ao salvar:', error);
      showToast('Erro ao salvar a música. Tente novamente.', 'error');
    }
    setSaving(false);
  }, [chartData, rawText, editingSong, showToast, router]);

  const handleEditorSave = useCallback(
    (updated: ChordChartData) => {
      setChartData(updated);
      handleSave(updated);
    },
    [handleSave]
  );

  return (
    <div className="page-enter">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
          {editingSong ? 'Editar Cifra' : 'Importar Cifra'}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {step === 'import' && 'Importe um arquivo .txt ou cole a cifra abaixo'}
          {step === 'preview' && 'Visualize como ficará sua cifra'}
          {step === 'edit' && 'Edite os acordes e seções da cifra'}
        </p>
      </div>

      {/* Step indicator */}
      {!editingSong && (
        <div className="flex items-center gap-2 mb-8">
          {(['import', 'preview', 'edit'] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step === s ? 'text-white' : ''
                }`}
                style={
                  step === s
                    ? { background: 'linear-gradient(135deg, #6C63FF, #8B83FF)' }
                    : { background: 'var(--input-bg)', color: 'var(--muted)' }
                }
              >
                {i + 1}
              </div>
              <span
                className={`text-xs font-medium hidden sm:inline ${step === s ? '' : ''}`}
                style={{ color: step === s ? 'var(--foreground)' : 'var(--muted)' }}
              >
                {s === 'import' ? 'Importar' : s === 'preview' ? 'Visualizar' : 'Editar'}
              </span>
              {i < 2 && (
                <div className="w-8 h-px" style={{ background: 'var(--border)' }} />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Step: Import */}
      {step === 'import' && (
        <div className="space-y-6 animate-fade-in">
          {/* File import */}
          <div className="card p-6">
            <h3 className="font-display font-bold mb-3" style={{ color: 'var(--foreground)' }}>
              Importar arquivo .txt
            </h3>
            <label className="block">
              <input
                type="file"
                accept=".txt,.text"
                onChange={handleFileImport}
                className="hidden"
                id="file-import"
              />
              <div
                className="border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border)' }}
                onClick={() => document.getElementById('file-import')?.click()}
              >
                <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: 'var(--input-bg)' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--accent)' }}>
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                    <path d="M17 8l-5-5-5 5" />
                    <path d="M12 3v12" />
                  </svg>
                </div>
                <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                  Clique para selecionar um arquivo .txt
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  Suporta cifras com acordes acima das letras e seções em colchetes
                </p>
              </div>
            </label>
          </div>

          {/* Or paste */}
          <div className="flex items-center gap-4">
            <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>ou</span>
            <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
          </div>

          <div className="card p-6">
            <h3 className="font-display font-bold mb-3" style={{ color: 'var(--foreground)' }}>
              Colar cifra
            </h3>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Cole sua cifra aqui...

Exemplo:
Grande é o Senhor - Adhemar de Campos

[Intro]
G  D  Em  C

[Verso]
    G             D
Grande é o Senhor
    Em            C
E mui digno de louvor`}
              className="input-field !h-48 resize-none font-mono text-sm"
            />
            <button
              onClick={handleTextPaste}
              disabled={!rawText.trim()}
              className="btn-primary mt-4 text-sm disabled:opacity-50"
            >
              Processar Cifra
            </button>
          </div>
        </div>
      )}

      {/* Step: Preview */}
      {step === 'preview' && chartData && (
        <div className="animate-fade-in">
          <ChordChart data={chartData} />

          <div className="flex gap-3 mt-8 sticky bottom-24 lg:bottom-8 z-30">
            <button onClick={() => setStep('import')} className="btn-secondary flex-1 text-center">
              Voltar
            </button>
            <button onClick={() => setStep('edit')} className="btn-secondary flex-1 text-center">
              Editar
            </button>
            <button
              onClick={() => handleSave()}
              disabled={saving}
              className="btn-primary flex-1 text-center disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      )}

      {/* Step: Edit */}
      {step === 'edit' && chartData && (
        <ChordEditor
          data={chartData}
          onSave={handleEditorSave}
          onCancel={() => editingSong ? router.push('/repertorio') : setStep('preview')}
          isSaving={saving}
        />
      )}
    </div>
  );
}
