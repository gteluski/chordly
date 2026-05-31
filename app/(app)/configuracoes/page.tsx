'use client';

import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { useTheme } from '@/components/ThemeProvider';
import { useToast } from '@/components/Toast';
import { db, auth as firebaseAuth } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';

export default function ConfiguracoesPage() {
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();

  const [name, setName] = useState(profile?.name || '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleUpdateProfile = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const docRef = doc(db, 'profiles', user.id);
      await updateDoc(docRef, { name });
      showToast('Perfil atualizado!', 'success');
    } catch {
      showToast('Erro ao atualizar perfil', 'error');
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      showToast('A senha deve ter pelo menos 6 caracteres', 'error');
      return;
    }
    setSaving(true);
    try {
      const currentUser = firebaseAuth.currentUser;
      if (currentUser) {
        await updatePassword(currentUser, newPassword);
        showToast('Senha alterada com sucesso!', 'success');
        setNewPassword('');
      } else {
        showToast('Erro ao alterar senha: usuário não autenticado', 'error');
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Erro ao alterar senha';
      showToast(message, 'error');
    }
    setSaving(false);
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  return (
    <div className="page-enter">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-display font-black" style={{ color: 'var(--foreground)' }}>
          Configurações
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          Personalize sua experiência
        </p>
      </div>

      <div className="space-y-6">
        {/* Theme Toggle */}
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--input-bg)' }}>
                {theme === 'dark' ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--accent)' }}>
                    <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: '#F59E0B' }}>
                    <circle cx="12" cy="12" r="5" />
                    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
                  </svg>
                )}
              </div>
              <div>
                <h3 className="font-display font-bold text-sm" style={{ color: 'var(--foreground)' }}>
                  Tema
                </h3>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {theme === 'dark' ? 'Modo escuro' : 'Modo claro'}
                </p>
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className="relative w-14 h-7 rounded-full transition-colors duration-300"
              style={{ background: theme === 'dark' ? 'var(--accent)' : 'var(--border)' }}
              aria-label="Alternar tema"
            >
              <div
                className="absolute top-0.5 w-6 h-6 rounded-full bg-white transition-transform duration-300 shadow-sm"
                style={{ left: theme === 'dark' ? 'calc(100% - 1.625rem)' : '0.125rem' }}
              />
            </button>
          </div>
        </div>

        {/* Profile */}
        <div className="card p-5">
          <h3 className="font-display font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--foreground)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--accent)' }}>
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Perfil
          </h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                Nome
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                Email
              </label>
              <input
                type="email"
                value={user?.email || ''}
                className="input-field opacity-60"
                disabled
              />
            </div>
            {profile?.role && (
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                  Função
                </label>
                <span
                  className="inline-flex px-3 py-1 rounded-lg text-xs font-bold capitalize"
                  style={{ background: 'var(--input-bg)', color: 'var(--accent)' }}
                >
                  {profile.role}
                </span>
              </div>
            )}
            <button
              onClick={handleUpdateProfile}
              disabled={saving}
              className="btn-primary text-sm disabled:opacity-50"
            >
              Salvar Perfil
            </button>
          </div>
        </div>

        {/* Change Password */}
        <div className="card p-5">
          <h3 className="font-display font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--foreground)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--accent)' }}>
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
            Alterar Senha
          </h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold mb-1.5 block" style={{ color: 'var(--muted)' }}>
                Nova Senha
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
                minLength={6}
              />
            </div>
            <button
              onClick={handleChangePassword}
              disabled={saving || !newPassword}
              className="btn-primary text-sm disabled:opacity-50"
            >
              Alterar Senha
            </button>
          </div>
        </div>

        {/* App Info */}
        <div className="card p-5">
          <h3 className="font-display font-bold mb-2" style={{ color: 'var(--foreground)' }}>
            Sobre
          </h3>
          <div className="space-y-2 text-sm" style={{ color: 'var(--muted)' }}>
            <p>Chordly v1.0.0</p>
            <p>Gerenciador de cifras e acordes para bandas de louvor</p>
          </div>
        </div>

        {/* Sign Out */}
        <button
          onClick={handleSignOut}
          className="btn-danger w-full text-sm flex items-center justify-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
            <path d="M16 17l5-5-5-5" />
            <path d="M21 12H9" />
          </svg>
          Sair da Conta
        </button>
      </div>
    </div>
  );
}
