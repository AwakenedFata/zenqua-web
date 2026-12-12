'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { BaselineProgressBar } from '../../components/ui/BaselineProgressBar';
import { PlusIcon } from '../../components/ui/Icons';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
  OwnerOnlyNotice,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  mapApiErrorToIndonesian,
  type MeterAnomalyBaseline,
  type WaterMeterItem,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export default function MetersPage() {
  const { api, activeHousehold } = useAuth();
  const [meters, setMeters] = useState<WaterMeterItem[]>([]);
  const [baselines, setBaselines] = useState<Record<string, MeterAnomalyBaseline>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  const loadData = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const [meterRes, baseRes] = await Promise.all([
        api.listMeters(householdId, { page: 1, pageSize: 100 }),
        api.listAnomalyBaselines(householdId),
      ]);
      setMeters(meterRes.data);
      const map: Record<string, MeterAnomalyBaseline> = {};
      for (const b of baseRes.baselines) {
        map[b.waterMeterId] = b;
      }
      setBaselines(map);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      try {
        const [meterRes, baseRes] = await Promise.all([
          api.listMeters(householdId, { page: 1, pageSize: 100 }),
          api.listAnomalyBaselines(householdId),
        ]);
        if (!active) return;
        setMeters(meterRes.data);
        const map: Record<string, MeterAnomalyBaseline> = {};
        for (const b of baseRes.baselines) {
          map[b.waterMeterId] = b;
        }
        setBaselines(map);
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
  }, [api, householdId]);

  async function handleToggleStatus(meter: WaterMeterItem) {
    if (!householdId || !isOwner) return;
    setTogglingId(meter.id);
    setError(null);
    try {
      await api.updateMeterStatus(householdId, meter.id, !meter.isActive);
      await loadData();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setTogglingId(null);
    }
  }

  const primaryMeters = meters.filter((m) => m.contributesToHouseholdTotal);
  const additionalMeters = meters.filter((m) => !m.contributesToHouseholdTotal);

  const renderMeterCard = (meter: WaterMeterItem) => {
    const base = baselines[meter.id];
    return (
      <article key={meter.id} className="card stack">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <Link
              href={`/meters/${meter.id}`}
              style={{
                fontSize: '1.0625rem',
                fontWeight: 700,
                textDecoration: 'none',
                color: 'var(--text-primary)',
              }}
            >
              {meter.name}
            </Link>
            <p className="card-desc">
              {meter.locationLabel ? `${meter.locationLabel} · ` : ''}
              Satuan: {meter.sourceUnit === 'CUBIC_METER' ? 'm³' : 'Liter'} ·{' '}
              {meter.readingsCount ?? 0} catatan
            </p>
          </div>
          <div className="pill-row">
            <StatusBadge
              tone={meter.contributesToHouseholdTotal ? 'info' : 'neutral'}
              showIcon={false}
            >
              {meter.contributesToHouseholdTotal
                ? t('meter.primaryLabel')
                : t('meter.additionalLabel')}
            </StatusBadge>
            <StatusBadge tone={meter.isActive ? 'success' : 'neutral'} showIcon={false}>
              {meter.isActive ? 'Aktif' : 'Nonaktif'}
            </StatusBadge>
          </div>
        </div>

        {base && <BaselineProgressBar baseline={base} />}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {meter.isActive && (
            <Link href={`/readings/new?meterId=${meter.id}`} className="btn btn-primary btn-sm">
              {t('reading.addCta')}
            </Link>
          )}
          <Link href={`/meters/${meter.id}`} className="btn btn-secondary btn-sm">
            Detail
          </Link>
          {isOwner && (
            <>
              <Link href={`/meters/${meter.id}/edit`} className="btn btn-secondary btn-sm">
                Ubah
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={togglingId === meter.id}
                onClick={() => void handleToggleStatus(meter)}
              >
                {togglingId === meter.id
                  ? 'Memperbarui...'
                  : meter.isActive
                    ? 'Nonaktifkan'
                    : 'Aktifkan'}
              </button>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Meteran Air</h1>
            <p className="page-subtitle">
              Kelola {t('meter.primaryLabel').toLowerCase()} dan{' '}
              {t('meter.additionalLabel').toLowerCase()} rumah tangga Anda tanpa perhitungan ganda.
            </p>
          </div>

          {isOwner && (
            <Link href="/meters/new" className="btn btn-primary">
              <PlusIcon />
              <span>Tambah Meteran</span>
            </Link>
          )}
        </div>

        {!isOwner && (
          <OwnerOnlyNotice text="Penambahan atau perubahan pengaturan meteran hanya dapat dilakukan oleh Pemilik Rumah. Anda tetap dapat mencatat angka meteran kapan saja." />
        )}

        {error && <ErrorBannerView message={error} onRetry={() => void loadData()} />}

        {loading ? (
          <LoadingCardSkeleton rows={4} />
        ) : meters.length === 0 ? (
          <EmptyStateCard
            title="Belum Ada Meteran Terdaftar"
            description="Tambahkan meteran utama rumah Anda (misalnya PDAM atau sumur) untuk mulai memantau air."
            ctaLabel={isOwner ? 'Tambah Meteran Pertama' : undefined}
            ctaHref={isOwner ? '/meters/new' : undefined}
          />
        ) : (
          <>
            <section className="stack" aria-labelledby="primary-meters-heading">
              <div>
                <h2 id="primary-meters-heading" className="card-title">
                  {t('meter.primaryLabel')} ({primaryMeters.length})
                </h2>
                <p className="card-desc">{t('meter.primaryHint')} pada grafik dan ringkasan.</p>
              </div>
              {primaryMeters.length === 0 ? (
                <div className="card-subtle">Belum ada meteran utama.</div>
              ) : (
                <div className="grid-2">{primaryMeters.map(renderMeterCard)}</div>
              )}
            </section>

            <section className="stack" aria-labelledby="additional-meters-heading">
              <div>
                <h2 id="additional-meters-heading" className="card-title">
                  {t('meter.additionalLabel')} ({additionalMeters.length})
                </h2>
                <p className="card-desc">
                  {t('meter.additionalHint')}. Cocok untuk taman, kos-kosan, atau lantai atas.
                </p>
              </div>
              {additionalMeters.length === 0 ? (
                <div className="card-subtle">
                  Belum ada meteran tambahan. Jika Anda memiliki meteran cabang di dalam rumah,
                  tambahkan di sini agar total air rumah tidak terhitung dua kali.
                </div>
              ) : (
                <div className="grid-2">{additionalMeters.map(renderMeterCard)}</div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
