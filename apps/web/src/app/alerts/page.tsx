'use client';

import { t } from '@zenqua/copy-catalog';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { BaselineProgressBar } from '../../components/ui/BaselineProgressBar';
import { AlertTriangleIcon, InfoCircleIcon } from '../../components/ui/Icons';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  type AlertItem,
  type AlertsListResponse,
  type AlertSeverity,
  type AlertStatus,
  mapApiErrorToIndonesian,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import {
  formatIndonesianNumber,
  formatLiters,
  formatLitersPerDay,
  formatShortDateTime,
} from '../../lib/format';

function statusBadgeForAlert(status: AlertStatus): {
  label: string;
  tone: 'danger' | 'info' | 'neutral';
} {
  if (status === 'OPEN') return { label: 'Perlu Dicek', tone: 'danger' };
  if (status === 'ACKNOWLEDGED') return { label: 'Sudah Dicek', tone: 'info' };
  return { label: 'Selesai', tone: 'neutral' };
}

function severityLabel(sev: AlertSeverity): string {
  if (sev === 'HIGH') return 'Lonjakan Tinggi';
  if (sev === 'MEDIUM') return 'Lonjakan Sedang';
  return 'Lonjakan Ringan';
}

export default function AlertsPage() {
  const { api, activeHousehold } = useAuth();
  const [statusFilter, setStatusFilter] = useState<AlertStatus | ''>('');
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | ''>('');
  const [data, setData] = useState<AlertsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;

  const loadAlerts = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAlerts(householdId, {
        status: statusFilter || undefined,
        severity: severityFilter || undefined,
        page: 1,
        pageSize: 30,
      });
      setData(res);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId, statusFilter, severityFilter]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      try {
        const res = await api.listAlerts(householdId, {
          status: statusFilter || undefined,
          severity: severityFilter || undefined,
          page: 1,
          pageSize: 30,
        });
        if (!active) return;
        setData(res);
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
  }, [api, householdId, statusFilter, severityFilter]);

  async function handleUpdateAlert(alert: AlertItem, nextStatus: 'ACKNOWLEDGED' | 'DISMISSED') {
    if (!householdId) return;
    setUpdatingId(alert.id);
    setError(null);
    try {
      await api.updateAlertStatus(householdId, alert.id, { status: nextStatus });
      await loadAlerts();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Peringatan Pemakaian</h1>
            <p className="page-subtitle">
              Menandai lonjakan pemakaian dibandingkan kebiasaan masing-masing meteran air.
            </p>
          </div>
        </div>

        <div className="banner banner-info">
          <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: '0.875rem' }}>{t('anomaly.nonDiagnosticNotice')}</span>
        </div>

        {data && data.meterBaselines.length > 0 && (
          <section className="card stack" aria-labelledby="readiness-heading">
            <h2 id="readiness-heading" className="card-title">
              Status Pemantauan Tiap Meteran
            </h2>
            <div className="grid-2">
              {data.meterBaselines.map((b) => (
                <div key={b.waterMeterId} className="card-subtle" style={{ padding: 14 }}>
                  <BaselineProgressBar baseline={b} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card" aria-label="Filter peringatan">
          <div
            style={{
              display: 'flex',
              gap: 16,
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div className="pill-row">
              {(
                [
                  { value: '', label: 'Semua Status' },
                  { value: 'OPEN', label: 'Perlu Dicek' },
                  { value: 'ACKNOWLEDGED', label: 'Sudah Dicek' },
                  { value: 'DISMISSED', label: 'Selesai' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  className="pill-btn"
                  aria-pressed={statusFilter === opt.value}
                  onClick={() => {
                    setStatusFilter(opt.value);
                    setLoading(true);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="field" style={{ minWidth: 190 }}>
              <label htmlFor="alert-sev-filter" className="sr-only">
                Filter tingkat lonjakan
              </label>
              <select
                id="alert-sev-filter"
                className="select"
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value as AlertSeverity | '');
                  setLoading(true);
                }}
              >
                <option value="">Semua Tingkat Lonjakan</option>
                <option value="HIGH">Lonjakan Tinggi</option>
                <option value="MEDIUM">Lonjakan Sedang</option>
                <option value="LOW">Lonjakan Ringan</option>
              </select>
            </div>
          </div>
        </section>

        {error && <ErrorBannerView message={error} onRetry={() => void loadAlerts()} />}

        {loading && !data ? (
          <LoadingCardSkeleton rows={4} />
        ) : data && data.alerts.length === 0 ? (
          <EmptyStateCard
            title="Tidak Ada Peringatan pada Filter Ini"
            description="Pemakaian air yang tercatat masih dalam pola kebiasaan normal meteran Anda, atau sistem masih mengumpulkan 7 catatan berkala per meteran."
          />
        ) : data ? (
          <div className="stack">
            {data.alerts.map((al) => {
              const badge = statusBadgeForAlert(al.status);
              const ev = al.evidenceSnapshot;
              return (
                <article key={al.id} className="card stack">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <AlertTriangleIcon
                        width={20}
                        height={20}
                        style={{ color: 'var(--status-danger-fg)', flexShrink: 0, marginTop: 2 }}
                      />
                      <div>
                        <h2 className="card-title">{t('anomaly.heading')}</h2>
                        <p className="card-desc" style={{ marginTop: 2 }}>
                          <strong>{al.meterName}</strong> · {severityLabel(al.severity)} ·{' '}
                          {formatShortDateTime(al.triggeredAt, activeHousehold?.timezone)}
                        </p>
                      </div>
                    </div>
                    <div className="pill-row">
                      <StatusBadge tone="warning" showIcon={false}>
                        {t('anomaly.statusLabel')}
                      </StatusBadge>
                      <StatusBadge tone={badge.tone} showIcon={false}>
                        {badge.label}
                      </StatusBadge>
                    </div>
                  </div>

                  <p style={{ margin: 0, fontSize: '0.9375rem' }}>{al.message}</p>
                  <p className="card-desc" style={{ margin: 0 }}>
                    {t('anomaly.nonDiagnosticNotice')}
                  </p>

                  {ev && (
                    <details className="card-subtle" style={{ padding: 14 }}>
                      <summary
                        style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.9375rem' }}
                      >
                        {t('anomaly.evidenceTitle')}
                      </summary>
                      <dl
                        style={{
                          margin: '12px 0 0',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: 12,
                          fontSize: '0.875rem',
                        }}
                      >
                        <div>
                          <dt style={{ color: 'var(--text-secondary)' }}>Pemakaian Tercatat</dt>
                          <dd style={{ margin: '2px 0 0', fontWeight: 700 }} className="tabular">
                            {formatLitersPerDay(ev.actualRateLitersPerDay)} (total{' '}
                            {formatLiters(ev.deltaLiters)})
                          </dd>
                        </div>
                        <div>
                          <dt style={{ color: 'var(--text-secondary)' }}>
                            Pola Normal Meteran Ini
                          </dt>
                          <dd style={{ margin: '2px 0 0', fontWeight: 700 }} className="tabular">
                            {formatLitersPerDay(ev.baselineMedianLitersPerDay)} (dari{' '}
                            {ev.baselineIntervalCount} catatan)
                          </dd>
                        </div>
                        <div>
                          <dt style={{ color: 'var(--text-secondary)' }}>Perbandingan</dt>
                          <dd style={{ margin: '2px 0 0', fontWeight: 700 }} className="tabular">
                            {formatIndonesianNumber(ev.relativeRatio, 2)}x lebih tinggi (+
                            {formatLitersPerDay(ev.absoluteDeltaLitersPerDay)})
                          </dd>
                        </div>
                        <div>
                          <dt style={{ color: 'var(--text-secondary)' }}>Rentang Waktu Catatan</dt>
                          <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                            {formatShortDateTime(ev.intervalStartAt, activeHousehold?.timezone)} –{' '}
                            {formatShortDateTime(ev.intervalEndAt, activeHousehold?.timezone)}
                          </dd>
                        </div>
                      </dl>
                    </details>
                  )}

                  {al.status !== 'DISMISSED' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {al.status === 'OPEN' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={updatingId === al.id}
                          onClick={() => void handleUpdateAlert(al, 'ACKNOWLEDGED')}
                        >
                          Tandai Sudah Dicek
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={updatingId === al.id}
                        onClick={() => void handleUpdateAlert(al, 'DISMISSED')}
                      >
                        Tandai Selesai
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
