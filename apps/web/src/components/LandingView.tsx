'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { HydrologicalChart } from '../components/charts/HydrologicalChart';
import { LeafBatteryIcon, WaterDropIcon } from '../components/ui/Icons';
import { StatusBadge } from '../components/ui/StatusBadge';
import { UnderwaterBackdrop } from '../components/underwater/UnderwaterBackdrop';
import { type UnderwaterMode } from '../components/underwater/water-shader';
import { type DailySeriesBucket } from '../lib/api-client';

const SAMPLE_SERIES: DailySeriesBucket[] = [
  {
    date: '2026-12-01',
    liters: '380',
    targetLiters: '450',
    measurementKind: 'MEASURED',
    measurementLabel: 'Catatan Langsung',
    intervalSpanDaysMax: 1,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-02',
    liters: '410',
    targetLiters: '450',
    measurementKind: 'MEASURED',
    measurementLabel: 'Catatan Langsung',
    intervalSpanDaysMax: 1,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-03',
    liters: '395',
    targetLiters: '450',
    measurementKind: 'ESTIMATED',
    measurementLabel: 'Perkiraan Harian',
    intervalSpanDaysMax: 3,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-04',
    liters: '395',
    targetLiters: '450',
    measurementKind: 'ESTIMATED',
    measurementLabel: 'Perkiraan Harian',
    intervalSpanDaysMax: 3,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-05',
    liters: '435',
    targetLiters: '450',
    measurementKind: 'MEASURED',
    measurementLabel: 'Catatan Langsung',
    intervalSpanDaysMax: 1,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-06',
    liters: '620',
    targetLiters: '450',
    measurementKind: 'MEASURED',
    measurementLabel: 'Catatan Langsung',
    intervalSpanDaysMax: 1,
    contributingIntervalCount: 1,
  },
  {
    date: '2026-12-07',
    liters: '405',
    targetLiters: '450',
    measurementKind: 'MEASURED',
    measurementLabel: 'Catatan Langsung',
    intervalSpanDaysMax: 1,
    contributingIntervalCount: 1,
  },
];

const SAMPLE_ANOMALY_DATES = new Set(['2026-12-06']);

export function LandingView() {
  const { status, powerSaver, togglePowerSaver } = useAuth();
  const [waterMode, setWaterMode] = useState<UnderwaterMode>('fallback');
  const navWrapRef = useRef<HTMLDivElement | null>(null);
  const [navClearancePx, setNavClearancePx] = useState<number | null>(null);

  useEffect(() => {
    const el = navWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const syncHeight = () => {
      const measured = Math.ceil(el.getBoundingClientRect().height);
      if (measured > 0) {
        setNavClearancePx(measured + 20);
      }
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const modeNotice =
    waterMode === 'power-saver'
      ? 'Mode hemat baterai aktif: animasi air dimatikan agar perangkat lebih irit daya.'
      : waterMode === 'paused'
        ? 'Efek air dijeda otomatis saat Anda melihat penjelasan di bawah agar baterai tetap hemat.'
        : waterMode === 'live'
          ? 'Efek air aktif — gerakkan kursor atau sentuh layar untuk melihat riak cahaya alami.'
          : 'Tampilan air tenang statis aktif pada perangkat ini.';

  const isSignedIn = status === 'authenticated';

  return (
    <div style={{ position: 'relative' }}>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <div ref={navWrapRef} className="landing-nav-wrap">
        <header className="landing-nav glass-uw-nav">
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

          <nav className="landing-nav-actions" aria-label="Navigasi beranda">
            {isSignedIn ? (
              <Link href="/dashboard" className="btn btn-sm btn-uw-primary landing-nav-cta-full">
                Buka Ringkasan Air
              </Link>
            ) : (
              <>
                <Link href="/auth/sign-in" className="btn btn-sm glass-uw-btn btn-uw-glass">
                  Masuk
                </Link>
                <Link href="/auth/sign-up" className="btn btn-sm btn-uw-primary">
                  Daftar Gratis
                </Link>
              </>
            )}
          </nav>
        </header>
      </div>

      <main
        id="main-content"
        tabIndex={-1}
        style={
          navClearancePx !== null
            ? ({ '--landing-nav-clearance': `${navClearancePx}px` } as CSSProperties)
            : undefined
        }
      >
        <UnderwaterBackdrop variant="landing" onModeChange={setWaterMode}>
          <section className="landing-hero-wrap" aria-labelledby="landing-heading">
            <div className="landing-hero-card glass-uw-hero">
              <div className="landing-eyebrow">
                <WaterDropIcon width={15} height={15} />
                <span>Pemantauan Air Rumah Tangga Tanpa Alat Tambahan</span>
              </div>

              <h1 id="landing-heading" className="landing-h1">
                Pahami air rumah Anda, hemat dari catatan meteran harian.
              </h1>

              <p className="landing-lead">
                {powerSaver
                  ? 'Mode hemat baterai sedang aktif agar perangkat lebih irit daya. Cukup catat angka meteran air secara berkala untuk memantau pemakaian harian, membedakan data langsung dan perkiraan, serta mengenali lonjakan lebih awal.'
                  : 'Cukup catat angka meteran air rumah Anda secara berkala. ZenQua mengubahnya menjadi ringkasan harian yang jujur, peringatan pemakaian tidak biasa, laporan siap cetak, dan saran hemat air yang praktis.'}
              </p>

              <div className="landing-cta-row">
                {isSignedIn ? (
                  <Link href="/dashboard" className="btn btn-uw-primary">
                    Buka Ringkasan Air
                  </Link>
                ) : (
                  <>
                    <Link href="/auth/sign-up" className="btn btn-uw-primary">
                      Mulai Catat Air Sekarang
                    </Link>
                    <Link href="/auth/sign-in" className="btn glass-uw-btn btn-uw-glass">
                      Sudah Punya Akun? Masuk
                    </Link>
                  </>
                )}
              </div>

              <div className="landing-status-bar glass-uw-status" role="status" aria-live="polite">
                <LeafBatteryIcon style={{ flexShrink: 0 }} />
                <span>{modeNotice}</span>
              </div>
            </div>

            <aside
              className="landing-preview-card card"
              aria-label="Contoh ringkasan pemakaian air"
            >
              <div className="card-header">
                <div>
                  <h2 className="card-title">Ringkasan Harian yang Jujur</h2>
                  <p className="card-desc">
                    Setiap angka membedakan catatan langsung dan perkiraan harian.
                  </p>
                </div>
                <StatusBadge tone="neutral" showIcon={false}>
                  Data contoh
                </StatusBadge>
              </div>

              <div className="preview-kpi-grid" style={{ marginBottom: 14 }}>
                <div className="card-subtle" style={{ padding: 12 }}>
                  <p className="kpi-label">Rata-rata Harian</p>
                  <p className="kpi-value tabular" style={{ fontSize: '1.375rem' }}>
                    434 L/hari
                  </p>
                  <p className="kpi-meta">Target: 450 L/hari</p>
                </div>
                <div className="card-subtle" style={{ padding: 12 }}>
                  <p className="kpi-label">Pemantauan Pola</p>
                  <p className="kpi-value" style={{ fontSize: '1rem', marginTop: 4 }}>
                    <StatusBadge tone="warning">1 hari lebih tinggi</StatusBadge>
                  </p>
                  <p className="kpi-meta">6 Des perlu dicek ulang</p>
                </div>
              </div>

              <HydrologicalChart
                series={SAMPLE_SERIES}
                title="Contoh grafik pemakaian air 7 hari"
                anomalyDates={SAMPLE_ANOMALY_DATES}
              />
            </aside>
          </section>
        </UnderwaterBackdrop>

        <section id="cara-kerja" className="landing-below-fold" aria-label="Cara kerja ZenQua">
          <div className="container-narrow">
            <div style={{ maxWidth: '62ch' }}>
              <StatusBadge tone="info" showIcon={false}>
                Cara Kerja ZenQua
              </StatusBadge>
              <h2
                style={{
                  margin: '12px 0 8px',
                  fontSize: 'clamp(1.375rem, 2.4vw, 2rem)',
                  letterSpacing: '-0.02em',
                }}
              >
                Tiga langkah sederhana tanpa sensor mahal
              </h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Dirancang agar seluruh anggota keluarga mudah membaca kondisi air rumah setiap
                minggu maupun setiap bulan.
              </p>
            </div>

            <div className="steps-grid">
              <article className="card">
                <StatusBadge tone="success" showIcon={false}>
                  Langkah 1 · Catat
                </StatusBadge>
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Catat Angka Meteran dalam 15 Detik
                </h3>
                <p className="card-desc" style={{ marginTop: 8 }}>
                  Masukkan angka m³ atau Liter langsung dari meteran PDAM atau sumur. ZenQua
                  otomatis mengonversi ke Liter, menjaga urutan catatan, dan memandu konfirmasi bila
                  meteran diganti atau kembali ke nol.
                </p>
              </article>

              <article className="card">
                <StatusBadge tone="info" showIcon={false}>
                  Langkah 2 · Pahami
                </StatusBadge>
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Lihat Tren, Target, dan Laporan Jelas
                </h3>
                <p className="card-desc" style={{ marginTop: 8 }}>
                  Grafik memisahkan <strong>{t('measurement.direct')}</strong> dan{' '}
                  <strong>{t('measurement.dailyEstimate')}</strong> secara terbuka. Meteran tambahan
                  dipantau terpisah agar total rumah tidak pernah terhitung ganda.
                </p>
              </article>

              <article className="card">
                <StatusBadge tone="warning" showIcon={false}>
                  Langkah 3 · Hemat
                </StatusBadge>
                <h3 className="card-title" style={{ marginTop: 12 }}>
                  Kenali Lonjakan &amp; Terapkan Saran Praktis
                </h3>
                <p className="card-desc" style={{ marginTop: 8 }}>
                  Setelah 7 catatan berkala per meteran, ZenQua menandai pemakaian tidak biasa
                  lengkap dengan rincian perbandingannya, disertai saran hemat air berbasis catatan
                  rumah Anda.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div
          className="container-narrow"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong>{t('brand.productName')}</strong> — Proyek UAS Smart Water Conservation (Green
            Computing &amp; Sustainable AI).
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <Link href="/auth/sign-in">Masuk</Link>
            <Link href="/auth/sign-up">Daftar</Link>
            <Link href="/help">Bantuan &amp; Efisiensi</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
