'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-context';
import { CloseIcon, LeafBatteryIcon, MenuIcon, PlusIcon, WaterDropIcon } from '../ui/Icons';
import { ModalDialog } from '../ui/ModalDialog';
import { ErrorBannerView, LoadingCardSkeleton } from '../ui/StateViews';

const NAV_GROUPS = [
  {
    label: 'Pemantauan',
    items: [
      { href: '/dashboard', label: 'Ringkasan Air' },
      { href: '/readings/new', label: 'Catat Meteran' },
      { href: '/readings', label: 'Riwayat Catatan' },
      { href: '/meters', label: 'Meteran Air' },
    ],
  },
  {
    label: 'Wawasan & Hemat',
    items: [
      { href: '/analytics', label: 'Laporan' },
      { href: '/goals', label: 'Target Harian' },
      { href: '/alerts', label: 'Peringatan' },
      { href: '/recommendations', label: 'Saran Hemat Air' },
      { href: '/assistant', label: 'Tanya Tirta AI' },
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      { href: '/settings/household', label: 'Rumah & Anggota' },
      { href: '/settings/profile', label: 'Profil & Preferensi' },
      { href: '/help', label: 'Bantuan & Efisiensi' },
    ],
  },
] as const;

interface AppShellProps {
  children: ReactNode;
  requireHousehold?: boolean;
}

export function AppShell({ children, requireHousehold = true }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    status,
    profile,
    households,
    activeHousehold,
    authError,
    refreshMe,
    setActiveHouseholdId,
    powerSaver,
    togglePowerSaver,
  } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/auth/sign-in');
    } else if (
      status === 'authenticated' &&
      !authError &&
      requireHousehold &&
      households.length === 0 &&
      pathname !== '/onboarding'
    ) {
      router.replace('/onboarding');
    }
  }, [status, authError, requireHousehold, households.length, pathname, router]);

  const isNavActive = (href: string) => {
    if (href === '/readings') return pathname === '/readings';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  if (status === 'loading') {
    return (
      <div className="app-standalone-wide">
        <LoadingCardSkeleton rows={4} />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="app-standalone-narrow">
        <div className="card">
          <h1 className="card-title">Mengalihkan ke halaman masuk...</h1>
          <p className="card-desc">Silakan masuk untuk membuka data air rumah tangga Anda.</p>
          <div style={{ marginTop: 14 }}>
            <Link href="/auth/sign-in" className="btn btn-primary">
              Masuk ke ZenQua
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (authError && households.length === 0) {
    return (
      <div className="app-standalone-narrow">
        <ErrorBannerView message={authError} onRetry={() => void refreshMe()} />
      </div>
    );
  }

  if (requireHousehold && households.length === 0) {
    return (
      <div className="app-standalone-narrow">
        <div className="card">
          <h1 className="card-title">Siapkan Rumah Tangga Anda</h1>
          <p className="card-desc">
            Anda belum terhubung ke rumah tangga mana pun. Lanjutkan ke penyiapan awal atau gabung
            dengan kode undangan.
          </p>
          <div style={{ marginTop: 14 }}>
            <Link href="/onboarding" className="btn btn-primary">
              Buka Penyiapan Awal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <nav aria-label="Navigasi utama ZenQua">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="sidebar-nav-group">
          <div className="sidebar-group-label">{group.label}</div>
          {group.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="sidebar-link"
              aria-current={isNavActive(item.href) ? 'page' : undefined}
              onClick={onNavigate}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <div className="app-shell">
        <aside className="app-sidebar no-print" aria-label="Navigasi samping ZenQua">
          <div className="sidebar-brand">
            <Link href="/dashboard" className="brand-lockup">
              <span className="brand-mark brand-mark-teal">
                <WaterDropIcon />
              </span>
              <span>{t('brand.productName')}</span>
            </Link>
          </div>

          {renderSidebarLinks()}

          <div className="sidebar-footer">
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {profile?.displayName ?? 'Pengguna ZenQua'}
            </div>
            {activeHousehold && (
              <div style={{ marginTop: 2 }}>
                {activeHousehold.role === 'OWNER' ? t('role.owner') : t('role.member')}
              </div>
            )}
          </div>
        </aside>

        <div className="app-main-col">
          <header className="app-topbar glass-light no-print">
            <div className="topbar-left">
              <button
                type="button"
                className="btn btn-secondary btn-sm mobile-menu-btn"
                aria-label="Buka menu navigasi"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <MenuIcon />
              </button>

              {households.length > 1 && activeHousehold ? (
                <>
                  <label className="sr-only" htmlFor="topbar-household-switch">
                    Pilih rumah tangga aktif
                  </label>
                  <select
                    id="topbar-household-switch"
                    className="household-select"
                    value={activeHousehold.householdId}
                    onChange={(e) => setActiveHouseholdId(e.target.value)}
                  >
                    {households.map((h) => (
                      <option key={h.householdId} value={h.householdId}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </>
              ) : activeHousehold ? (
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: '0.9375rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeHousehold.name}
                </span>
              ) : null}
            </div>

            <div className="topbar-right">
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-pill topbar-power-btn"
                aria-pressed={powerSaver}
                aria-label={powerSaver ? t('powerSaver.activeLabel') : t('powerSaver.toggleLabel')}
                onClick={togglePowerSaver}
                title={t('powerSaver.settingsLabel')}
              >
                <LeafBatteryIcon />
                <span className="hide-mobile">
                  {powerSaver ? t('powerSaver.activeLabel') : t('powerSaver.toggleLabel')}
                </span>
              </button>

              <Link href="/readings/new" className="btn btn-primary btn-sm topbar-cta">
                <PlusIcon />
                <span className="topbar-cta-full">{t('reading.addCta')}</span>
                <span className="topbar-cta-short" aria-hidden="true">
                  Catat
                </span>
              </Link>
            </div>
          </header>

          <main id="main-content" className="app-content" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>

      <ModalDialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        variant="drawer"
        ariaLabel="Menu navigasi"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 8px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            marginBottom: 12,
          }}
        >
          <Link href="/dashboard" className="brand-lockup" onClick={() => setDrawerOpen(false)}>
            <span className="brand-mark brand-mark-teal">
              <WaterDropIcon />
            </span>
            <span>{t('brand.productName')}</span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Tutup menu navigasi"
            onClick={() => setDrawerOpen(false)}
          >
            <CloseIcon />
          </button>
        </div>

        {renderSidebarLinks(() => setDrawerOpen(false))}
      </ModalDialog>
    </>
  );
}
