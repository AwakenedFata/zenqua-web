'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthChrome } from '../../../components/auth/AuthChrome';
import { AlertTriangleIcon } from '../../../components/ui/Icons';
import { useAuth } from '../../../lib/auth-context';
import { AuthClientError, signInWithPassword } from '../../../lib/supabase-auth';

export default function SignInPage() {
  const router = useRouter();
  const { applySession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Masukkan email dan kata sandi Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await signInWithPassword(email, password);
      const me = await applySession(session);
      if (!me) {
        setError(
          'Berhasil autentikasi, tetapi server ZenQua belum dapat dihubungi. Periksa koneksi Anda lalu coba lagi.',
        );
        return;
      }
      if (me.households.length > 0) {
        router.replace('/dashboard');
      } else {
        router.replace('/onboarding');
      }
    } catch (err) {
      setError(
        err instanceof AuthClientError
          ? err.message
          : 'Email atau kata sandi belum cocok. Cek kembali lalu coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthChrome
      title="Masuk ke ZenQua"
      subtitle="Lanjutkan pemantauan pemakaian air rumah tangga Anda."
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="banner banner-danger" role="alert">
            <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label htmlFor="signin-email" className="field-label">
            Alamat Email
          </label>
          <input
            id="signin-email"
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <label htmlFor="signin-password" className="field-label">
              Kata Sandi
            </label>
            <Link href="/auth/reset-password" style={{ fontSize: '0.8125rem' }}>
              Lupa kata sandi?
            </Link>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="input"
              style={{ flex: 1, minWidth: 0 }}
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flexShrink: 0 }}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? 'Sembunyi' : 'Lihat'}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Memeriksa akun...' : 'Masuk'}
        </button>

        <p
          style={{
            margin: '4px 0 0',
            fontSize: '0.875rem',
            color: 'var(--text-secondary)',
            textAlign: 'center',
          }}
        >
          Belum punya akun ZenQua?{' '}
          <Link href="/auth/sign-up" style={{ fontWeight: 600 }}>
            Daftar gratis
          </Link>
        </p>
      </form>
    </AuthChrome>
  );
}
