'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppShell } from '../../../components/shell/AppShell';
import { BaselineProgressBar } from '../../../components/ui/BaselineProgressBar';
import { ErrorBannerView, LoadingCardSkeleton } from '../../../components/ui/StateViews';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import {
  mapApiErrorToIndonesian,
  type MeterAnomalyBaseline,
  type MeterReadingItem,
  type WaterMeterItem,
} from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-context';
import { formatIndonesianNumber, formatLiters, formatShortDateTime } from '../../../lib/format';

export default function MeterDetailPage() {
  const params = useParams<{ meterId: string }>();
  const meterId = params?.meterId;
  const { api, activeHousehold } = useAuth();
  const [meter, setMeter] = useState<WaterMeterItem | null>(null);
  const [baseline, setBaseline] = useState<MeterAnomalyBaseline | null>(null);
  const [readings, setReadings] = useState<MeterReadingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId || !meterId) return;
      try {
        const [meterRes, baseRes, readingsRes] = await Promise.all([
          api.getMeter(householdId, meterId),
          api.listAnomalyBaselines(householdId),
          api.listReadings(householdId, { waterMeterId: meterId, page: 1, pageSize: 10 }),
        ]);
        if (!active) return;
        setMeter(meterRes.meter);
        setBaseline(baseRes.baselines.find((b) => b.waterMeterId === meterId) ?? null);
        setReadings(readingsRes.data);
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
  }, [api, householdId, meterId]);

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <Link href="/meters" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
              &larr; Kembali ke Meteran Air
            </Link>
            <h1 className="page-title" style={{ marginTop: 4 }}>
              {meter?.name ?? 'Detail Meteran'}
            </h1>
          </div>
          {meter && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {meter.isActive && (
                <Link href={`/readings/new?meterId=${meter.id}`} className="btn btn-primary">
                  {t('reading.addCta')}
                </Link>
              )}
              {isOwner && (
                <Link href={`/meters/${meter.id}/edit`} className="btn btn-secondary">
                  Ubah Pengaturan
                </Link>
              )}
            </div>
          )}
        </div>

        {error && <ErrorBannerView message={error} />}

        {loading ? (
          <LoadingCardSkeleton rows={4} />
        ) : meter ? (
          <>
            <div className="grid-2">
              <section className="card stack">
                <h2 className="card-title">Informasi Meteran</h2>
                <div className="pill-row">
                  <StatusBadge
                    tone={meter.contributesToHouseholdTotal ? 'info' : 'neutral'}
                    showIcon={false}
                  >
                    {meter.contributesToHouseholdTotal
                      ? `${t('meter.primaryLabel')} · ${t('meter.primaryHint')}`
                      : `${t('meter.additionalLabel')} · ${t('meter.additionalHint')}`}
                  </StatusBadge>
                  <StatusBadge tone={meter.isActive ? 'success' : 'neutral'} showIcon={false}>
                    {meter.isActive ? 'Aktif' : 'Nonaktif'}
                  </StatusBadge>
                </div>
                <dl
                  style={{
                    margin: 0,
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr',
                    gap: '8px 16px',
                    fontSize: '0.9375rem',
                  }}
                >
                  <dt style={{ color: 'var(--text-secondary)' }}>Lokasi</dt>
                  <dd style={{ margin: 0, fontWeight: 600 }}>{meter.locationLabel ?? '—'}</dd>
                  <dt style={{ color: 'var(--text-secondary)' }}>Satuan Meteran</dt>
                  <dd style={{ margin: 0, fontWeight: 600 }}>
                    {meter.sourceUnit === 'CUBIC_METER' ? 'Meter Kubik (m³)' : 'Liter (L)'}
                  </dd>
                  <dt style={{ color: 'var(--text-secondary)' }}>Catatan Terakhir</dt>
                  <dd style={{ margin: 0, fontWeight: 600 }} className="tabular">
                    {meter.latestReading
                      ? `${formatIndonesianNumber(meter.latestReading.rawValue, 3)} ${meter.latestReading.rawUnit === 'CUBIC_METER' ? 'm³' : 'L'} (${formatLiters(meter.latestReading.canonicalLiters)})`
                      : 'Belum ada catatan'}
                  </dd>
                </dl>
              </section>

              <section className="card stack">
                <h2 className="card-title">Kesiapan Deteksi Lonjakan</h2>
                {baseline ? (
                  <BaselineProgressBar baseline={baseline} />
                ) : (
                  <p className="card-desc">
                    Meteran nonaktif tidak masuk dalam pemantauan lonjakan aktif.
                  </p>
                )}
              </section>
            </div>

            <section className="card stack">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <h2 className="card-title">10 Catatan Terakhir Meteran Ini</h2>
                <Link
                  href={`/readings?meterId=${meter.id}`}
                  style={{ fontSize: '0.875rem', fontWeight: 600 }}
                >
                  Lihat semua riwayat
                </Link>
              </div>
              {readings.length === 0 ? (
                <p className="card-desc">Belum ada catatan untuk meteran ini.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table responsive-cards">
                    <thead>
                      <tr>
                        <th>Waktu</th>
                        <th className="num-col">Angka Meteran</th>
                        <th className="num-col">{t('reading.totalLitersLabel')}</th>
                        <th>Status</th>
                        <th>Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {readings.map((r) => (
                        <tr key={r.id}>
                          <td data-label="Waktu">
                            {formatShortDateTime(r.recordedAt, activeHousehold?.timezone)}
                          </td>
                          <td data-label="Angka Meteran" className="num-col">
                            {formatIndonesianNumber(r.rawValue, 3)}{' '}
                            {r.rawUnit === 'CUBIC_METER' ? 'm³' : 'L'}
                          </td>
                          <td data-label={t('reading.totalLitersLabel')} className="num-col">
                            {formatLiters(r.canonicalLiters)}
                          </td>
                          <td data-label="Status">
                            {r.qualityStatus === 'METER_REPLACED' ? (
                              <StatusBadge tone="warning" showIcon={false}>
                                Meteran Baru
                              </StatusBadge>
                            ) : r.qualityStatus === 'CORRECTED' ? (
                              <StatusBadge tone="info" showIcon={false}>
                                Dikoreksi
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="success" showIcon={false}>
                                Valid
                              </StatusBadge>
                            )}
                          </td>
                          <td data-label="Catatan">{r.notes ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
