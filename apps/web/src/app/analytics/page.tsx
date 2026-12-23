'use client';

import { t } from '@zenqua/copy-catalog';
import { useCallback, useEffect, useState } from 'react';
import { HydrologicalChart } from '../../components/charts/HydrologicalChart';
import { AppShell } from '../../components/shell/AppShell';
import { AlertTriangleIcon, InfoCircleIcon } from '../../components/ui/Icons';
import { ErrorBannerView, LoadingCardSkeleton } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  type AnalyticsPeriod,
  type AnalyticsResponse,
  ApiClientError,
  mapApiErrorToIndonesian,
  type ReportSummaryResponse,
  type WaterMeterItem,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import {
  formatLiters,
  formatLitersPerDay,
  formatShortDateTime,
  formatShortDay,
  toZonedIsoDate,
} from '../../lib/format';

const ANALYTICS_PERIODS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: '7d', label: '7 Hari' },
  { value: '14d', label: '14 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'this_month', label: 'Bulan Ini' },
  { value: 'last_month', label: 'Bulan Lalu' },
];

export default function AnalyticsReportPage() {
  const { api, activeHousehold, profile } = useAuth();
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [customMode, setCustomMode] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [meterFilter, setMeterFilter] = useState('');

  const [meters, setMeters] = useState<WaterMeterItem[]>([]);
  const [analyticsRes, setAnalyticsRes] = useState<AnalyticsResponse | null>(null);
  const [reportSummary, setReportSummary] = useState<ReportSummaryResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const preferredUnit = profile?.preferredUnit ?? 'LITER';

  useEffect(() => {
    let active = true;
    async function loadMeters() {
      if (!householdId) return;
      try {
        const mRes = await api.listMeters(householdId, { page: 1, pageSize: 100 });
        if (active) setMeters(mRes.data);
      } catch {
        // Non-blocking: analytics query surfaces network errors
      }
    }
    void loadMeters();
    return () => {
      active = false;
    };
  }, [api, householdId]);

  const loadAnalytics = useCallback(async () => {
    if (!householdId) return;
    if (customMode && (!customFrom || !customTo)) return;
    setLoading(true);
    setError(null);
    try {
      const query = customMode
        ? { from: customFrom, to: customTo, waterMeterId: meterFilter || undefined }
        : { period, waterMeterId: meterFilter || undefined };

      const aRes = await api.getAnalytics(householdId, query);
      setAnalyticsRes(aRes);

      const summary = await api.getReportSummary(householdId, {
        from: aRes.analytics.fromDate,
        to: aRes.analytics.toDate,
      });
      setReportSummary(summary);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId, period, customMode, customFrom, customTo, meterFilter]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      if (customMode && (!customFrom || !customTo)) return;
      try {
        const query = customMode
          ? { from: customFrom, to: customTo, waterMeterId: meterFilter || undefined }
          : { period, waterMeterId: meterFilter || undefined };

        const aRes = await api.getAnalytics(householdId, query);
        const summary = await api.getReportSummary(householdId, {
          from: aRes.analytics.fromDate,
          to: aRes.analytics.toDate,
        });
        if (!active) return;
        setAnalyticsRes(aRes);
        setReportSummary(summary);
        setError(null);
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
  }, [api, householdId, period, customMode, customFrom, customTo, meterFilter]);

  async function handleDownloadCsv() {
    if (!householdId || !analyticsRes) return;
    setDownloadingCsv(true);
    setCsvFeedback(null);
    try {
      const { filename, content } = await api.downloadReportCsv(householdId, {
        from: analyticsRes.analytics.fromDate,
        to: analyticsRes.analytics.toDate,
        waterMeterId: meterFilter || undefined,
      });
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setCsvFeedback({ tone: 'success', text: `Tabel berhasil diunduh (${filename}).` });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 429) {
        setCsvFeedback({
          tone: 'warning',
          text: err.retryAfterSeconds
            ? `${t('error.rateLimitCsv')} (${err.retryAfterSeconds} detik)`
            : t('error.rateLimitCsv'),
        });
      } else {
        setCsvFeedback({ tone: 'danger', text: mapApiErrorToIndonesian(err) });
      }
    } finally {
      setDownloadingCsv(false);
    }
  }

  const a = analyticsRes?.analytics;
  const cmp = a?.priorPeriodComparison;

  return (
    <AppShell>
      <div className="stack-lg">
        {/* Print-only Formal A4 Report Header */}
        <div
          className="print-only"
          style={{ borderBottom: '2px solid #123b3a', paddingBottom: 12, marginBottom: 16 }}
        >
          <h1 style={{ margin: 0, fontSize: '18pt' }}>
            {t('report.title')} — {t('brand.productName')}
          </h1>
          {reportSummary && (
            <p style={{ margin: '4px 0 0', fontSize: '10pt', color: 'var(--text-secondary)' }}>
              Rumah Tangga: <strong>{reportSummary.household.name}</strong> · Periode:{' '}
              {formatShortDay(reportSummary.period.fromDate)} –{' '}
              {formatShortDay(reportSummary.period.toDate)} ({reportSummary.period.periodDays} hari)
              · Dicetak:{' '}
              {formatShortDateTime(reportSummary.generatedAt, reportSummary.household.timezone)}
            </p>
          )}
        </div>

        <div className="page-header no-print" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">{t('report.title')}</h1>
            <p className="page-subtitle">
              Analitik harian, rincian per meteran, dan laporan siap cetak atau unduh tabel.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!analyticsRes}
              onClick={() => window.print()}
            >
              {t('report.printCta')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={
                downloadingCsv ||
                !analyticsRes ||
                (reportSummary !== null && !reportSummary.csvExportAvailable)
              }
              onClick={() => void handleDownloadCsv()}
            >
              {downloadingCsv ? 'Menyiapkan tabel...' : t('report.csvCta')}
            </button>
          </div>
        </div>

        {csvFeedback && (
          <div
            className={`banner banner-${csvFeedback.tone} no-print`}
            role={csvFeedback.tone === 'danger' ? 'alert' : 'status'}
          >
            <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{csvFeedback.text}</span>
          </div>
        )}

        {/* Filter Bar */}
        <section className="card stack no-print" aria-label="Filter laporan">
          <div className="pill-row">
            {ANALYTICS_PERIODS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="pill-btn"
                aria-pressed={!customMode && period === opt.value}
                onClick={() => {
                  setCustomMode(false);
                  setPeriod(opt.value);
                  setLoading(true);
                }}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className="pill-btn"
              aria-pressed={customMode}
              onClick={() => setCustomMode(true)}
            >
              Pilih Tanggal
            </button>
          </div>

          <div className={customMode ? 'filter-grid' : 'filter-single-col'}>
            <div className="field">
              <label htmlFor="report-meter-scope" className="field-label">
                Cakupan Meteran
              </label>
              <select
                id="report-meter-scope"
                className="select"
                value={meterFilter}
                onChange={(e) => {
                  setMeterFilter(e.target.value);
                  setLoading(true);
                }}
              >
                <option value="">Total Rumah ({t('meter.primaryLabel')})</option>
                {meters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (
                    {m.contributesToHouseholdTotal
                      ? t('meter.primaryLabel')
                      : t('meter.additionalLabel')}
                    )
                  </option>
                ))}
              </select>
            </div>

            {customMode && (
              <>
                <div className="field">
                  <label htmlFor="report-from" className="field-label">
                    Dari Tanggal
                  </label>
                  <input
                    id="report-from"
                    type="date"
                    className="input"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="report-to" className="field-label">
                    Sampai Tanggal
                  </label>
                  <input
                    id="report-to"
                    type="date"
                    className="input"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {error && <ErrorBannerView message={error} onRetry={() => void loadAnalytics()} />}

        {loading && !a ? (
          <LoadingCardSkeleton rows={5} />
        ) : a && analyticsRes ? (
          <>
            <div className="banner banner-info">
              <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: '0.875rem' }}>{t('report.transparencyNote')}</span>
            </div>

            <section className="grid-4" aria-label="Ringkasan periode laporan">
              <div className="card">
                <p className="kpi-label">Total Periode</p>
                <p className="kpi-value tabular">{formatLiters(a.totalLiters, preferredUnit)}</p>
                <p className="kpi-meta">
                  {formatShortDay(a.fromDate)} – {formatShortDay(a.toDate)}
                </p>
              </div>
              <div className="card">
                <p className="kpi-label">Rata-rata Harian</p>
                <p className="kpi-value tabular">
                  {a.dailyAverageLiters ? formatLitersPerDay(a.dailyAverageLiters) : '—'}
                </p>
                <p className="kpi-meta">
                  {a.dataMeasurementKind === 'MIXED'
                    ? t('measurement.mixed')
                    : (a.dataMeasurementLabel ?? 'Belum ada catatan')}
                </p>
              </div>
              <div className="card">
                <p className="kpi-label">Perbandingan Periode Lalu</p>
                <p className="kpi-value tabular">
                  {cmp?.status === 'AVAILABLE' && cmp.deltaPercent !== null
                    ? `${cmp.deltaPercent > 0 ? '+' : ''}${cmp.deltaPercent}%`
                    : '—'}
                </p>
                <p className="kpi-meta">
                  {cmp?.status === 'AVAILABLE' && cmp.previousTotalLiters
                    ? `Sebelumnya: ${formatLiters(cmp.previousTotalLiters, preferredUnit)}`
                    : 'Data periode lalu belum cukup'}
                </p>
              </div>
              <div className="card">
                <p className="kpi-label">{analyticsRes.forecast.label}</p>
                <p className="kpi-value tabular">
                  {analyticsRes.forecast.projectedTotalLiters !== null
                    ? formatLiters(analyticsRes.forecast.projectedTotalLiters, preferredUnit)
                    : '—'}
                </p>
                <p className="kpi-meta">
                  {analyticsRes.forecast.forecastSufficiencyStatus === 'INSUFFICIENT'
                    ? t('forecast.insufficientHint')
                    : analyticsRes.forecast.coverageNote}
                </p>
              </div>
            </section>

            <section className="card stack">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="card-title">Grafik Harian</h2>
                  <p className="card-desc">
                    {analyticsRes.scope === 'SINGLE_METER'
                      ? 'Menampilkan satu meteran terpilih.'
                      : `Total ${a.contributingMetersCount} ${t('meter.primaryLabel').toLowerCase()}. ${a.excludedSubMetersCount > 0 ? `${a.excludedSubMetersCount} ${t('meter.additionalLabel').toLowerCase()} dipisahkan pada tabel di bawah.` : ''}`}
                  </p>
                </div>
              </div>
              <HydrologicalChart
                series={a.series}
                preferredUnit={preferredUnit}
                anomalyDates={
                  new Set(
                    reportSummary?.alertsSummary.items
                      .map((al) => toZonedIsoDate(al.triggeredAt, a.timezone))
                      .filter((d): d is string => Boolean(d)) ?? [],
                  )
                }
              />
            </section>

            <section className="card stack">
              <h2 className="card-title">Rincian Per Meteran Air</h2>
              <div className="table-wrap">
                <table className="data-table responsive-cards">
                  <thead>
                    <tr>
                      <th scope="col">Meteran</th>
                      <th scope="col">Peran</th>
                      <th scope="col" className="num-col">
                        Total Periode
                      </th>
                      <th scope="col" className="num-col">
                        Rata-rata/Hari
                      </th>
                      <th scope="col">Jenis Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.perMeterBreakdown.map((row) => (
                      <tr key={row.waterMeterId}>
                        <td data-label="Meteran">
                          <div className="td-value-stack">
                            <strong>{row.meterName}</strong>
                            {row.locationLabel && (
                              <div
                                style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}
                              >
                                {row.locationLabel}
                              </div>
                            )}
                          </div>
                        </td>
                        <td data-label="Peran">
                          <StatusBadge
                            tone={row.contributesToHouseholdTotal ? 'info' : 'neutral'}
                            showIcon={false}
                          >
                            {row.meterRoleLabel}
                          </StatusBadge>
                        </td>
                        <td data-label="Total Periode" className="num-col">
                          {formatLiters(row.totalLiters, preferredUnit)}
                        </td>
                        <td data-label="Rata-rata/Hari" className="num-col">
                          {row.dailyAverageLiters
                            ? formatLitersPerDay(row.dailyAverageLiters)
                            : '—'}
                        </td>
                        <td data-label="Jenis Data">
                          {row.measurementKind === 'MIXED'
                            ? t('measurement.mixed')
                            : (row.measurementLabel ?? '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {reportSummary && reportSummary.alertsSummary.totalInPeriod > 0 && (
              <section className="card stack">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangleIcon
                    width={18}
                    height={18}
                    style={{ color: 'var(--status-warning-fg)' }}
                  />
                  <h2 className="card-title">
                    Peringatan pada Periode Ini ({reportSummary.alertsSummary.totalInPeriod})
                  </h2>
                </div>
                <div className="stack">
                  {reportSummary.alertsSummary.items.map((al) => (
                    <div key={al.id} className="card-subtle" style={{ padding: 12 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <strong>
                          {al.meterName} — {al.title}
                        </strong>
                        <StatusBadge tone="warning" showIcon={false}>
                          {al.statusLabel}
                        </StatusBadge>
                      </div>
                      <p className="card-desc" style={{ marginTop: 4 }}>
                        {al.message}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
