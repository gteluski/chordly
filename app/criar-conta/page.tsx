'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/Toast';
import { auth, db } from '@/lib/firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import Link from 'next/link';
import { Component as EtheralShadow } from '@/components/ui/etheral-shadow';

export default function CriarContaPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  if (authLoading || user) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const currentUser = userCredential.user;

      // Create user profile in Firestore
      await setDoc(doc(db, 'profiles', currentUser.uid), {
        name,
        email,
        role: 'editor',
        createdAt: serverTimestamp(),
      });

      showToast('Conta criada com sucesso!', 'success');
      router.push('/setlist');
    } catch (error: unknown) {
      console.error('Erro ao criar conta:', error);
      
      const firebaseError = error as { code?: string };
      let message = 'Erro ao criar conta. Tente novamente.';
      if (firebaseError?.code === 'auth/email-already-in-use') {
        message = 'Este e-mail já está cadastrado.';
      } else if (firebaseError?.code === 'auth/weak-password') {
        message = 'A senha deve ter no mínimo 6 caracteres.';
      }
      
      setErrorMsg(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Dynamic Background Animation */}
      <EtheralShadow
        color="rgba(108, 99, 255, 0.12)"
        animation={{ scale: 60, speed: 20 }}
        noise={{ opacity: 0.05, scale: 1.0 }}
        sizing="fill"
        showTitle={false}
        className="absolute inset-0 z-0 pointer-events-none"
      />

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-6"
            style={{
              background: 'linear-gradient(135deg, #6C63FF 0%, #8B83FF 50%, #EC4899 100%)',
              boxShadow: '0 12px 40px rgba(108, 99, 255, 0.4)',
            }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <h1 className="text-4xl font-display font-black tracking-tight" style={{ color: 'var(--foreground)' }}>
            Chordly
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--muted)' }}>
            Cifras & acordes para sua banda de louvor
          </p>
        </div>

        {/* Card */}
        <div className="card p-8" style={{ background: 'var(--glass-bg)', backdropFilter: 'blur(20px)' }}>
          <h2 className="text-xl font-display font-bold mb-6" style={{ color: 'var(--foreground)' }}>
            Criar Conta
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                Nome do usuário
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                E-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@gmail.com"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                Senha
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="input-field"
                required
                minLength={6}
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-red-400 mt-2">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-center disabled:opacity-50 disabled:transform-none"
            >
              {loading ? 'Criando conta...' : 'Criar conta'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/"
              className="text-sm font-medium transition-colors hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              Já tem uma conta? Entrar
            </Link>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs mt-8" style={{ color: 'var(--muted)' }}>
          © 2024 Chordly. Feito com ♪ para músicos.
        </p>
      </div>
    </div>
  );
}
