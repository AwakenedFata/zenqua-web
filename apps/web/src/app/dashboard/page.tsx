'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { HydrologicalChart } from '../../components/charts/HydrologicalChart';
import { AppShell } from '../../components/shell/AppShell';
import { BaselineProgressBar } from '../../components/ui/BaselineProgressBar';
import { AlertTriangleIcon, InfoCircleIcon, PlusIcon } from '../../components/ui/Icons';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  type DashboardPeriod,
  type DashboardResponse,
  mapApiErrorToIndonesian,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import {
  formatLiters,
  formatLitersPerDay,
  formatShortDateTime,
  formatShortDay,
  toZonedIsoDate,
} from '../../lib/format';

const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: '7d', label: '7 Hari' },
  { value: '14d', label: '14 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'this_month', label: 'Bulan Ini' },
];

function measurementBadgeLabel(kind: DashboardResponse['analytics']['dataMeasurementKind']): {
  label: string;
  tone: 'success' | 'info' | 'neutral';
} {
  if (kind === 'MEASURED') return { label: t('measurement.direct'), tone: 'success' };
  if (kind === 'ESTIMATED') return { label: t('measurement.dailyEstimate'), tone: 'info' };
  if (kind === 'MIXED') return { label: t('measurement.mixed'), tone: 'info' };
  return { label: 'Belum ada data', tone: 'neutral' };
}

export default function DashboardPage() {
  const { api, activeHousehold, profile } = useAuth();
  const [period, setPeriod] = useState<DashboardPeriod>('14d');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const preferredUnit = profile?.preferredUnit ?? 'LITER';
  const householdId = activeHousehold?.householdId ?? null;

  const loadDashboard = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard(householdId, period);
      setData(res);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId, period]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      try {
        const res = await api.getDashboard(householdId, period);
        if (active) {
          setData(res);
          setError(null);
        }
      } catch (err) {
        if (active) setError(mapApiErrorToIndonesian(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [api, householdId, period]);

  const handlePeriodChange = (next: DashboardPeriod) => {
    setPeriod(next);
    setLoading(true);
  };

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Ringkasan Air</h1>
            <p className="page-subtitle">
              {data
                ? `${data.household.name} · Periode ${formatShortDay(data.analytics.fromDate)} – ${formatShortDay(data.analytics.toDate)}`
                : 'Memuat ringkasan pemakaian air rumah Anda...'}
            </p>
          </div>

          <div className="pill-row" role="group" aria-label="Pilih rentang waktu ringkasan">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="pill-btn"
                aria-pressed={period === opt.value}
                onClick={() => handlePeriodChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBannerView message={error} onRetry={() => void loadDashboard()} />}

        {loading && !data ? (
          <div className="dashboard-grid">
            <div className="stack">
              <LoadingCardSkeleton rows={3} />
              <LoadingCardSkeleton rows={5} />
            </div>
            <div className="stack">
              <LoadingCardSkeleton rows={3} />
              <LoadingCardSkeleton rows={3} />
            </div>
          </div>
        ) : data &&
          data.analytics.contributingMetersCount === 0 &&
          data.meterBaselines.length === 0 ? (
          <EmptyStateCard
            title="Belum Ada Meteran Air"
            description="Tambahkan meteran air pertama rumah Anda agar ZenQua dapat mulai mencatat pemakaian harian dan memberi saran hemat air."
            ctaLabel="Tambah Meteran Pertama"
            ctaHref="/meters/new"
          />
        ) : data ? (
          <>
            {data.openAlertsSummary.openCount > 0 && data.openAlertsSummary.latestAlert && (
              <div className="banner banner-danger" role="alert">
                <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 3 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{t('anomaly.heading')}</strong>
                    <StatusBadge tone="danger" showIcon={false}>
                      {data.openAlertsSummary.openCount} peringatan aktif
                    </StatusBadge>
                  </div>
                  <p style={{ margin: '4px 0 8px', fontSize: '0.875rem' }}>
                    {data.openAlertsSummary.latestAlert.meterName}:{' '}
                    {data.openAlertsSummary.latestAlert.message}
                  </p>
                  <Link href="/alerts" className="btn btn-secondary btn-sm">
                    Lihat {t('anomaly.evidenceTitle')}
                  </Link>
                </div>
              </div>
            )}

            <div className="dashboard-grid">
              {/* Left 8 columns: KPI strip + Hydrological Chart */}
              <div className="dashboard-main stack-lg">
                <section aria-label="Ringkasan angka utama" className="dashboard-kpi-grid">
                  {/* Card 1: Total & Daily Average */}
                  <div className="card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <p className="kpi-label" style={{ margin: 0 }}>
                        Total Pemakaian
                      </p>
                      <StatusBadge
                        tone={measurementBadgeLabel(data.analytics.dataMeasurementKind).tone}
                        showIcon={false}
                      >
                        {measurementBadgeLabel(data.analytics.dataMeasurementKind).label}
                      </StatusBadge>
                    </div>
                    <p className="kpi-value tabular">
                      {formatLiters(data.analytics.totalLiters, preferredUnit)}
                    </p>
                    <p className="kpi-meta tabular">
                      Rata-rata:{' '}
                      {data.analytics.dailyAverageLiters
                        ? formatLitersPerDay(data.analytics.dailyAverageLiters)
                        : 'Belum cukup catatan'}
                    </p>
                  </div>

                  {/* Card 2: Daily Target */}
                  <div className="card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <p className="kpi-label" style={{ margin: 0 }}>
                        Target Harian
                      </p>
                      {data.analytics.targetStatus === 'ON_TARGET' && (
                        <StatusBadge tone="success">Sesuai Target</StatusBadge>
                      )}
                      {data.analytics.targetStatus === 'OVER_TARGET' && (
                        <StatusBadge tone="warning">Di Atas Target</StatusBadge>
                      )}
                      {data.analytics.targetStatus === 'NO_TARGET' && (
                        <StatusBadge tone="neutral" showIcon={false}>
                          Belum Diatur
                        </StatusBadge>
                      )}
                    </div>
                    <p className="kpi-value tabular">
                      {data.analytics.activeTargetLitersPerDay
                        ? formatLitersPerDay(data.analytics.activeTargetLitersPerDay)
                        : '—'}
                    </p>
                    <p className="kpi-meta">
                      {data.analytics.activeTargetLitersPerDay ? (
                        <Link href="/goals">Lihat riwayat target</Link>
                      ) : (
                        <Link href="/goals">Atur target harian rumah</Link>
                      )}
                    </p>
                  </div>

                  {/* Card 3: Independent Monthly Forecast */}
                  <div className="card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <p className="kpi-label" style={{ margin: 0 }}>
                        {data.forecast.label}
                      </p>
                      <StatusBadge
                        tone={
                          data.forecast.forecastSufficiencyStatus === 'USABLE'
                            ? 'info'
                            : data.forecast.forecastSufficiencyStatus === 'LOW_CONFIDENCE'
                              ? 'warning'
                              : 'neutral'
                        }
                        showIcon={false}
                      >
                        {data.forecast.forecastSufficiencyStatus === 'INSUFFICIENT'
                          ? 'Menunggu data'
                          : 'Perkiraan'}
                      </StatusBadge>
                    </div>
                    <p className="kpi-value tabular">
                      {data.forecast.projectedTotalLiters !== null
                        ? formatLiters(data.forecast.projectedTotalLiters, preferredUnit)
                        : '—'}
                    </p>
                    <p className="kpi-meta">
                      {data.forecast.forecastSufficiencyStatus === 'INSUFFICIENT'
                        ? t('forecast.insufficientHint')
                        : data.forecast.coverageNote}
                    </p>
                  </div>
                </section>

                <section className="card" aria-labelledby="chart-heading">
                  <div className="card-header">
                    <div>
                      <h2 id="chart-heading" className="card-title">
                        Grafik Pemakaian Air Harian
                      </h2>
                      <p className="card-desc">
                        Menghitung {data.analytics.contributingMetersCount}{' '}
                        {t('meter.primaryLabel').toLowerCase()}.
                        {data.analytics.excludedSubMetersCount > 0
                          ? ` ${data.analytics.excludedSubMetersCount} ${t('meter.additionalLabel').toLowerCase()} dipantau terpisah agar tidak dihitung ganda.`
                          : ''}
                      </p>
                    </div>
                    <Link href="/analytics" className="btn btn-secondary btn-sm">
                      Buka {t('report.title')}
                    </Link>
                  </div>

                  <HydrologicalChart
                    series={data.analytics.series}
                    preferredUnit={preferredUnit}
                    anomalyDates={
                      new Set(
                        data.openAlertsSummary.latestAlert
                          ? [
                              toZonedIsoDate(
                                data.openAlertsSummary.latestAlert.triggeredAt,
                                data.analytics.timezone,
                              ),
                            ].filter((d): d is string => Boolean(d))
                          : [],
                      )
                    }
                  />

                  <p className="kpi-meta" style={{ marginTop: 12 }}>
                    Catatan terakhir:{' '}
                    {formatShortDateTime(data.analytics.lastReadingAt, data.household.timezone)}
                  </p>
                </section>
              </div>

              {/* Right 4 columns: Per-meter baselines, Top 2 recommendations, Tirta AI */}
              <aside className="stack-lg">
                <section className="card" aria-labelledby="baseline-heading">
                  <div className="card-header">
                    <div>
                      <h2 id="baseline-heading" className="card-title">
                        Pemantauan Pola Normal
                      </h2>
                      <p className="card-desc">Dihitung terpisah untuk setiap meteran air aktif.</p>
                    </div>
                    <Link href="/meters" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                      Kelola
                    </Link>
                  </div>

                  {data.meterBaselines.length === 0 ? (
                    <p className="card-desc">Belum ada meteran aktif.</p>
                  ) : (
                    <div className="stack">
                      {data.meterBaselines.map((b) => (
                        <BaselineProgressBar key={b.waterMeterId} baseline={b} compact />
                      ))}
                    </div>
                  )}

                  <div style={{ marginTop: 14 }}>
                    <Link
                      href="/readings/new"
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%' }}
                    >
                      <PlusIcon />
                      <span>{t('reading.addCta')} Sekarang</span>
                    </Link>
                  </div>
                </section>

                <section className="card" aria-labelledby="recs-heading">
                  <div className="card-header">
                    <div>
                      <h2 id="recs-heading" className="card-title">
                        {t('recommendations.title')}
                      </h2>
                      <p className="card-desc">{t('ai.fallbackTag')}</p>
                    </div>
                    <Link href="/recommendations" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                      Semua
                    </Link>
                  </div>

                  {data.topRecommendations.length === 0 ? (
                    <p className="card-desc">
                      Catat meteran secara berkala untuk mendapatkan saran hemat air yang lebih
                      sesuai.
                    </p>
                  ) : (
                    <div className="stack">
                      {data.topRecommendations
                        .filter(
                          (rec, idx, arr) =>
                            arr.findIndex((other) => other.title === rec.title) === idx,
                        )
                        .slice(0, 2)
                        .map((rec) => (
                          <article key={rec.id} className="card-subtle" style={{ padding: 14 }}>
                            <h3 style={{ margin: 0, fontSize: '0.9375rem', fontWeight: 700 }}>
                              {rec.title}
                            </h3>
                            <p className="card-desc" style={{ marginTop: 4 }}>
                              {rec.summary}
                            </p>
                          </article>
                        ))}
                    </div>
                  )}
                </section>

                <section className="card-subtle" aria-labelledby="tirta-card-heading">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <InfoCircleIcon
                      width={18}
                      height={18}
                      style={{ color: 'var(--brand-primary)' }}
                    />
                    <h2 id="tirta-card-heading" className="card-title">
                      {t('ai.chatTitle')}
                    </h2>
                  </div>
                  <p className="card-desc" style={{ marginBottom: 12 }}>
                    {t('ai.privacyNotice')}
                  </p>
                  <Link href="/assistant" className="btn btn-secondary btn-sm">
                    Buka Halaman {t('brand.assistantName')}
                  </Link>
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
