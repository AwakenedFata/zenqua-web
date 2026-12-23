'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { LeafBatteryIcon, WaterDropIcon } from '../../components/ui/Icons';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { type AiQuotaStatusResponse } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

function HelpBody() {
  const { api, status, activeHousehold, powerSaver, togglePowerSaver } = useAuth();
  const [quota, setQuota] = useState<AiQuotaStatusResponse | null>(null);

  useEffect(() => {
    let active = true;
    async function loadQuota() {
      if (status !== 'authenticated') {
        setQuota(null);
        return;
      }
      try {
        const res = await api.getAiQuotaStatus(activeHousehold?.householdId ?? null);
        if (active) setQuota(res);
      } catch {
        // Non-blocking: Screen 18 stays fully readable even if quota endpoint is temporarily unreachable
      }
    }
    void loadQuota();
    return () => {
      active = false;
    };
  }, [api, status, activeHousehold?.householdId]);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Panduan Penggunaan &amp; {t('efficiency.panelTitle')}</h1>
          <p className="page-subtitle">
            Penjelasan sederhana cara membaca meteran air, arti label data ZenQua, dan transparansi
            efisiensi aplikasi.
          </p>
        </div>
      </div>

      <article className="card prose-read">
        <h2 style={{ marginTop: 0 }}>1. Cara Membaca Meteran Air di Rumah</h2>
        <p>
          Pada meteran PDAM umum, angka berwarna hitam menunjukkan meter kubik (m³), sedangkan tiga
          angka merah menunjukkan pecahan liter. Contoh: angka <code>00125</code> hitam dan{' '}
          <code>450</code> merah ditulis <strong>125,450 m³</strong>, yang otomatis dikonversi
          ZenQua menjadi <strong>125.450 Liter</strong> (1 m³ = 1.000 Liter).
        </p>

        <h2>
          2. Perbedaan {t('measurement.direct')} dan {t('measurement.dailyEstimate')}
        </h2>
        <ul>
          <li>
            <strong>{t('measurement.direct')}:</strong> muncul saat jarak antar catatan sekitar 1
            hari (maksimal 30 jam), sehingga pemakaian harian langsung berasal dari catatan Anda.
          </li>
          <li>
            <strong>{t('measurement.dailyEstimate')}:</strong> muncul saat Anda mencatat setiap
            beberapa hari sekali. ZenQua membagi selisih pemakaian secara merata sebagai rata-rata
            harian dan menandainya dengan pola arsir pada grafik agar tidak tertukar dengan
            pengukuran otomatis harian.
          </li>
        </ul>

        <h2>
          3. {t('meter.primaryLabel')} vs. {t('meter.additionalLabel')}
        </h2>
        <p>
          Total pemakaian rumah hanya menjumlahkan <strong>{t('meter.primaryLabel')}</strong> (air
          yang belum melewati meteran utama lain). Jika rumah Anda punya meteran cabang (misalnya
          untuk taman atau kamar kos), daftarkan sebagai{' '}
          <strong>{t('meter.additionalLabel')}</strong> agar tetap terpantau tanpa dihitung dua kali
          pada total rumah.
        </p>

        <h2>4. Arti Peringatan Lonjakan Pemakaian</h2>
        <p>
          Setelah setiap meteran mengumpulkan <strong>7 catatan berkala</strong>, ZenQua mengenali
          kebiasaan normal meteran tersebut. Peringatan <strong>{t('anomaly.statusLabel')}</strong>{' '}
          menandakan pemakaian jauh lebih tinggi dari pola biasanya—
          <strong>bukan diagnosis pasti pipa bocor</strong>. Selalu periksa{' '}
          <strong>{t('anomaly.evidenceTitle')}</strong> dan aktivitas rumah pada tanggal tersebut.
        </p>

        <h2>5. Privasi Data Rumah Tangga</h2>
        <p>
          Data rumah tangga Anda terpisah ketat antar akun dan rumah.{' '}
          <strong>{t('ai.privacyNotice')}</strong>
        </p>
      </article>

      {/* Approved Screen 18 Efisiensi & AI Technical Transparency Panel (DEC-023 Option A) */}
      <section className="card stack" aria-labelledby="efficiency-panel-heading">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LeafBatteryIcon width={20} height={20} style={{ color: 'var(--brand-primary)' }} />
            <div>
              <h2 id="efficiency-panel-heading" className="card-title">
                {t('efficiency.panelTitle')}
              </h2>
              <p className="card-desc">
                Kontrol teknis terukur yang diterapkan ZenQua untuk menjaga aplikasi tetap ringan
                dan hemat sumber daya.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-pressed={powerSaver}
            onClick={togglePowerSaver}
          >
            {powerSaver ? t('powerSaver.activeLabel') : t('powerSaver.toggleLabel')}
          </button>
        </div>

        <div className="grid-2">
          <div className="card-subtle stack" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Efek Visual Hemat Daya</strong>
              <StatusBadge tone={powerSaver ? 'success' : 'info'} showIcon={false}>
                {powerSaver ? t('powerSaver.activeLabel') : 'Otomatis Terbatas'}
              </StatusBadge>
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: '0.875rem',
                color: 'var(--text-secondary)',
              }}
            >
              <li>
                Efek air hanya berjalan pada halaman beranda dan masuk, bukan di halaman data.
              </li>
              <li>
                Kecepatan animasi dibatasi maksimal 30 bingkai per detik dengan skala layar
                terbatas.
              </li>
              <li>
                Berhenti otomatis saat digulir ke bawah, tab tidak aktif, atau tombol{' '}
                {t('powerSaver.toggleLabel')} dinyalakan.
              </li>
            </ul>
          </div>

          <div className="card-subtle stack" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Penggunaan Saran &amp; AI Terkendali</strong>
              <StatusBadge
                tone={quota?.activeMode === 'GROQ_ACTIVE' ? 'success' : 'info'}
                showIcon={false}
              >
                {quota?.activeMode === 'GROQ_ACTIVE'
                  ? `${t('brand.assistantName')} Aktif`
                  : t('ai.fallbackTag')}
              </StatusBadge>
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: '0.875rem',
                color: 'var(--text-secondary)',
              }}
            >
              <li>
                Saran hemat air disimpan sementara selama{' '}
                {quota?.limits.recommendationCacheTtlHours ?? 6} jam di server untuk mengurangi
                hitungan berulang.
              </li>
              <li>
                Tidak ada panggilan AI otomatis saat membuka atau menyegarkan halaman ringkasan.
              </li>
              {quota?.householdDaily ? (
                <li>
                  Kuota AI rumah hari ini: <strong>{quota.householdDaily.used}</strong> terpakai /{' '}
                  <strong>{quota.householdDaily.limit}</strong> batas harian (sisa{' '}
                  <strong>{quota.householdDaily.remaining}</strong>).
                </li>
              ) : (
                <li>
                  Batas panggilan per pengguna &amp; harian aktif; fitur inti tetap berjalan penuh
                  tanpa AI.
                </li>
              )}
              {quota && (
                <li>
                  Model aktif: <code>{quota.model}</code> · batas jawaban maks.{' '}
                  {quota.limits.maxOutputTokens} token · riwayat konteks maks.{' '}
                  {quota.limits.historyWindowMessages} pesan.
                </li>
              )}
              {quota?.recentHouseholdStats && quota.recentHouseholdStats.totalCallsLast24h > 0 && (
                <li>
                  24 jam terakhir: {quota.recentHouseholdStats.totalCallsLast24h} permintaan (
                  {quota.recentHouseholdStats.fallbackCallsLast24h} mode praktis), total{' '}
                  {quota.recentHouseholdStats.totalTokensLast24h} token
                  {quota.recentHouseholdStats.avgLatencyMs !== null
                    ? `, rata-rata respons ${quota.recentHouseholdStats.avgLatencyMs} ms`
                    : ''}
                  .
                </li>
              )}
            </ul>
          </div>
        </div>

        <p className="kpi-meta" style={{ margin: 0 }}>
          Catatan kejujuran: ZenQua hanya menampilkan kontrol teknis yang benar-benar terpasang dan
          terukur, tanpa mengklaim angka penghematan listrik atau emisi karbon yang tidak diukur
          langsung.
        </p>
      </section>
    </div>
  );
}

export default function HelpPage() {
  const { status, households } = useAuth();

  if (status === 'authenticated' && households.length > 0) {
    return (
      <AppShell>
        <HelpBody />
      </AppShell>
    );
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--surface-canvas)' }}>
      <header className="app-topbar glass-light help-public-topbar">
        <Link href="/" className="brand-lockup">
          <span className="brand-mark brand-mark-teal">
            <WaterDropIcon />
          </span>
          <span>{t('brand.productName')}</span>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/" className="btn btn-secondary btn-sm">
            Beranda
          </Link>
          <Link href="/auth/sign-in" className="btn btn-primary btn-sm">
            Masuk
          </Link>
        </div>
      </header>
      <main className="app-content">
        <HelpBody />
      </main>
    </div>
  );
}
