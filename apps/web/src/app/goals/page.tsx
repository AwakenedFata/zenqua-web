'use client';

import { t } from '@zenqua/copy-catalog';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { CheckCircleIcon } from '../../components/ui/Icons';
import {
  ErrorBannerView,
  LoadingCardSkeleton,
  OwnerOnlyNotice,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { type GoalsListResponse, mapApiErrorToIndonesian } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { formatLitersPerDay, formatShortDay, formatTimezoneLabel } from '../../lib/format';

export default function GoalsPage() {
  const { api, activeHousehold } = useAuth();
  const [data, setData] = useState<GoalsListResponse | null>(null);
  const [targetLiters, setTargetLiters] = useState('450');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  const loadGoals = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listGoals(householdId);
      setData(res);
      if (res.activeGoal) {
        setTargetLiters(String(Math.round(Number(res.activeGoal.targetLitersPerDay))));
      }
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
        const res = await api.listGoals(householdId);
        if (!active) return;
        setData(res);
        if (res.activeGoal) {
          setTargetLiters(String(Math.round(Number(res.activeGoal.targetLitersPerDay))));
        }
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

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setSavedNotice(null);
    if (!householdId || !isOwner) return;

    const num = Number(targetLiters.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Target harian harus lebih besar dari 0 Liter/hari.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createGoal(householdId, {
        targetLitersPerDay: String(num),
        ...(effectiveFrom ? { effectiveFrom } : {}),
      });
      setSavedNotice('Target harian baru berhasil disimpan.');
      setEffectiveFrom('');
      await loadGoals();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Target Pemakaian Harian</h1>
            <p className="page-subtitle">
              Target berlaku untuk total semua {t('meter.primaryLabel').toLowerCase()} rumah tangga
              sesuai zona waktu rumah Anda.
            </p>
          </div>
        </div>

        {error && <ErrorBannerView message={error} onRetry={() => void loadGoals()} />}

        {savedNotice && (
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{savedNotice}</span>
          </div>
        )}

        {loading ? (
          <LoadingCardSkeleton rows={4} />
        ) : (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <section className="card stack">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <h2 className="card-title">Target Harian Aktif</h2>
                {data?.activeGoal ? (
                  <StatusBadge tone="success">Aktif</StatusBadge>
                ) : (
                  <StatusBadge tone="neutral" showIcon={false}>
                    Belum Diatur
                  </StatusBadge>
                )}
              </div>
              <p className="kpi-value tabular">
                {data?.activeGoal ? formatLitersPerDay(data.activeGoal.targetLitersPerDay) : '—'}
              </p>
              <p className="card-desc">
                {data?.activeGoal
                  ? `Berlaku sejak ${formatShortDay(data.activeGoal.effectiveFrom)} · Zona waktu: ${formatTimezoneLabel(data.householdTimezone)}.`
                  : 'Belum ada target harian. Tetapkan target untuk memantau perbandingan harian di grafik.'}
              </p>
            </section>

            <section className="card stack">
              <h2 className="card-title">Tetapkan Target Harian Baru</h2>
              {!isOwner ? (
                <OwnerOnlyNotice />
              ) : (
                <form className="form-stack" onSubmit={handleSubmit} noValidate>
                  <div className="field">
                    <label htmlFor="goal-liters" className="field-label">
                      Target Harian (Liter/hari)
                    </label>
                    <input
                      id="goal-liters"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      className="input input-large-number tabular"
                      value={targetLiters}
                      onChange={(e) => setTargetLiters(e.target.value)}
                      required
                    />
                    <span className="field-hint">
                      Perubahan target tidak mengubah penilaian hari-hari sebelumnya.
                    </span>
                  </div>

                  <div className="field">
                    <label htmlFor="goal-date" className="field-label">
                      Mulai Berlaku Tanggal (Opsional — default hari ini)
                    </label>
                    <input
                      id="goal-date"
                      type="date"
                      className="input"
                      value={effectiveFrom}
                      onChange={(e) => setEffectiveFrom(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Menyimpan...' : 'Simpan Target Harian'}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}

        {data && (
          <section className="card stack">
            <h2 className="card-title">Riwayat Target Harian</h2>
            {data.history.length === 0 ? (
              <p className="card-desc">Belum ada riwayat target yang tersimpan.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table responsive-cards">
                  <thead>
                    <tr>
                      <th>Mulai Berlaku</th>
                      <th className="num-col">Target Harian</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.map((g) => {
                      const isCurrent = data.activeGoal?.id === g.id;
                      return (
                        <tr key={g.id}>
                          <td data-label="Mulai Berlaku">{formatShortDay(g.effectiveFrom)}</td>
                          <td data-label="Target Harian" className="num-col">
                            {formatLitersPerDay(g.targetLitersPerDay)}
                          </td>
                          <td data-label="Status">
                            {isCurrent ? (
                              <StatusBadge tone="success">Berlaku Sekarang</StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral" showIcon={false}>
                                Riwayat
                              </StatusBadge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
