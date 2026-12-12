'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthChrome } from '../../../components/auth/AuthChrome';
import { AlertTriangleIcon, CheckCircleIcon } from '../../../components/ui/Icons';
import { AuthClientError, updatePasswordWithToken } from '../../../lib/supabase-auth';

function readRecoveryTokenFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(window.location.search);
  return hashParams.get('access_token') ?? queryParams.get('token') ?? '';
}

export default function UpdatePasswordPage() {
  const [recoveryToken] = useState<string>(() => readRecoveryTokenFromUrl());
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (recoveryToken && typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [recoveryToken]);

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    const token = recoveryToken || readRecoveryTokenFromUrl();
    if (!token) {
      setError('Tautan pemulihan tidak ditemukan atau sudah kedaluwarsa. Minta tautan baru.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePasswordWithToken(token, newPassword);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof AuthClientError
          ? err.message
          : 'Gagal memperbarui kata sandi. Minta tautan pemulihan baru.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthChrome
      title="Buat Kata Sandi Baru"
      subtitle="Masukkan kata sandi baru untuk mengamankan akun ZenQua Anda."
    >
      {done ? (
        <div className="stack">
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.</span>
          </div>
          <Link href="/auth/sign-in" className="btn btn-primary">
            Masuk Sekarang
          </Link>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="banner banner-danger" role="alert">
              <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor="new-password" className="field-label">
              Kata Sandi Baru
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Minimal 8 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-new-password" className="field-label">
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="confirm-new-password"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Ketik ulang kata sandi baru"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
          </button>

          <p style={{ margin: 0, fontSize: '0.875rem', textAlign: 'center' }}>
            <Link href="/auth/reset-password">Minta tautan pemulihan baru</Link>
          </p>
        </form>
      )}
    </AuthChrome>
  );
}
