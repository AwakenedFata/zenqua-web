'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-context';
import { getWebPublicEnv } from '../../lib/env';
import { InfoCircleIcon, LeafBatteryIcon, WaterDropIcon } from '../ui/Icons';
import { UnderwaterBackdrop } from '../underwater/UnderwaterBackdrop';

export function AuthChrome({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { powerSaver, togglePowerSaver } = useAuth();
  const env = getWebPublicEnv();

  return (
    <UnderwaterBackdrop variant="auth">
      <div className="landing-nav-wrap auth-nav-wrap">
        <header className="landing-nav landing-nav-auth glass-uw-nav">
          <Link href="/" className="brand-lockup">
            <span className="brand-mark">
              <WaterDropIcon />
            </span>
            <span>{t('brand.productName')}</span>
          </Link>

          <button
            type="button"
            className="btn btn-sm glass-uw-btn btn-uw-glass landing-nav-power"
            aria-pressed={powerSaver}
            onClick={togglePowerSaver}
          >
            <LeafBatteryIcon />
            <span>{powerSaver ? t('powerSaver.activeLabel') : t('powerSaver.toggleLabel')}</span>
          </button>

          <div className="landing-nav-actions landing-nav-actions-single">
            <Link href="/" className="btn btn-sm glass-uw-btn btn-uw-glass">
              Kembali ke Beranda
            </Link>
          </div>
        </header>
      </div>

      <main className="auth-center">
        <div className="auth-card">
          <h1 className="page-title" style={{ fontSize: '1.375rem' }}>
            {title}
          </h1>
          <p className="page-subtitle" style={{ marginBottom: 20 }}>
            {subtitle}
          </p>

          {!env.supabaseConfigured && (
            <div className="banner banner-warning" role="status" style={{ marginBottom: 16 }}>
              <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: '0.875rem' }}>
                Layanan autentikasi belum dikonfigurasi pada lingkungan ini. Isi kredensial publik
                autentikasi di variabel lingkungan untuk mengaktifkan login langsung.
              </div>
            </div>
          )}

          {children}
        </div>
      </main>
    </UnderwaterBackdrop>
  );
}
