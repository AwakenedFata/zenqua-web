'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AuthChrome } from '../../../components/auth/AuthChrome';
import { AlertTriangleIcon, CheckCircleIcon } from '../../../components/ui/Icons';
import { AuthClientError, requestPasswordRecovery } from '../../../lib/supabase-auth';

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!email.trim().includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/auth/update-password`
          : undefined;
      await requestPasswordRecovery(email, redirectTo);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof AuthClientError
          ? err.message
          : 'Permintaan pemulihan belum bisa diproses saat ini.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthChrome
      title="Atur Ulang Kata Sandi"
      subtitle="Masukkan alamat email akun Anda untuk menerima tautan pemulihan kata sandi."
    >
      {sent ? (
        <div className="stack">
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              Jika email tersebut terdaftar di ZenQua, tautan atur ulang kata sandi telah dikirim.
              Periksa kotak masuk atau folder spam Anda.
            </div>
          </div>
          <Link href="/auth/sign-in" className="btn btn-primary">
            Kembali ke Halaman Masuk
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
            <label htmlFor="reset-email" className="field-label">
              Alamat Email
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Mengirim tautan...' : 'Kirim Tautan Pemulihan'}
          </button>

          <p style={{ margin: 0, fontSize: '0.875rem', textAlign: 'center' }}>
            <Link href="/auth/sign-in">Kembali ke halaman masuk</Link>
          </p>
        </form>
      )}
    </AuthChrome>
  );
}
