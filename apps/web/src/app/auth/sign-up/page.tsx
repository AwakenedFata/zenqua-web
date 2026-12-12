'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthChrome } from '../../../components/auth/AuthChrome';
import { AlertTriangleIcon, CheckCircleIcon } from '../../../components/ui/Icons';
import { useAuth } from '../../../lib/auth-context';
import { AuthClientError, signUpWithEmail } from '../../../lib/supabase-auth';

export default function SignUpPage() {
  const router = useRouter();
  const { applySession } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);

    if (displayName.trim().length < 2) {
      setError('Masukkan nama panggilan atau nama tampilan minimal 2 huruf.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpWithEmail({ email, password, displayName });
      if (result.session) {
        const me = await applySession(result.session);
        if (me) {
          router.replace(me.households.length > 0 ? '/dashboard' : '/onboarding');
        } else {
          router.replace('/onboarding');
        }
      } else {
        setConfirmationSent(true);
      }
    } catch (err) {
      setError(
        err instanceof AuthClientError
          ? err.message
          : 'Pendaftaran belum bisa diproses saat ini. Coba lagi sebentar.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthChrome
      title="Buat Akun ZenQua"
      subtitle="Mulai catat meteran air rumah Anda secara teratur dan transparan."
    >
      {confirmationSent ? (
        <div className="stack">
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Pendaftaran diterima.</strong> Periksa kotak masuk email Anda untuk
              mengonfirmasi akun, lalu masuk kembali ke ZenQua.
            </div>
          </div>
          <Link href="/auth/sign-in" className="btn btn-primary">
            Ke Halaman Masuk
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
            <label htmlFor="signup-name" className="field-label">
              Nama Tampilan
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              className="input"
              placeholder="Contoh: Sari Wulandari"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="signup-email" className="field-label">
              Alamat Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="signup-password" className="field-label">
              Kata Sandi
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <span className="field-hint">Gunakan minimal 8 karakter agar akun aman.</span>
          </div>

          <div className="field">
            <label htmlFor="signup-confirm" className="field-label">
              Ulangi Kata Sandi
            </label>
            <input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Ketik ulang kata sandi"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Membuat akun...' : 'Daftar Akun'}
          </button>

          <p
            style={{
              margin: '4px 0 0',
              fontSize: '0.875rem',
              color: 'var(--text-secondary)',
              textAlign: 'center',
            }}
          >
            Sudah punya akun?{' '}
            <Link href="/auth/sign-in" style={{ fontWeight: 600 }}>
              Masuk di sini
            </Link>
          </p>
        </form>
      )}
    </AuthChrome>
  );
}
