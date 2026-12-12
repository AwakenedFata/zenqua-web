'use client';

import { t } from '@zenqua/copy-catalog';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { CheckCircleIcon, InfoCircleIcon } from '../../components/ui/Icons';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  mapApiErrorToIndonesian,
  type RecommendationFeedback,
  type RecommendationItem,
  type RecommendationsListResponse,
  type RecommendationStatus,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';

export default function RecommendationsPage() {
  const { api, activeHousehold } = useAuth();
  const [tab, setTab] = useState<RecommendationStatus>('ACTIVE');
  const [data, setData] = useState<RecommendationsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;

  const loadRecs = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listRecommendations(householdId, tab);
      setData(res);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId, tab]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      try {
        const res = await api.listRecommendations(householdId, tab);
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
  }, [api, householdId, tab]);

  async function handleRefresh() {
    if (!householdId) return;
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.refreshRecommendations(householdId);
      setTab('ACTIVE');
      setData(res);
      setNotice('Saran hemat air telah diperbarui berdasarkan catatan rumah terbaru.');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setRefreshing(false);
    }
  }

  async function handleFeedback(rec: RecommendationItem, feedback: RecommendationFeedback) {
    if (!householdId) return;
    setBusyId(rec.id);
    setError(null);
    setNotice(null);
    try {
      await api.submitRecommendationFeedback(householdId, rec.id, feedback);
      setNotice(
        feedback === 'COMPLETED'
          ? 'Saran ditandai selesai dan dipindahkan ke tab Selesai.'
          : feedback === 'HELPFUL'
            ? 'Terima kasih, masukan Anda tersimpan.'
            : 'Saran disembunyikan dari daftar aktif.',
      );
      await loadRecs();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">{t('recommendations.title')}</h1>
            <p className="page-subtitle">
              Langkah penghematan praktis yang disusun dari catatan pemakaian air rumah Anda.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            {refreshing ? 'Memperbarui saran...' : 'Perbarui Saran'}
          </button>
        </div>

        <div className="banner banner-info">
          <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.875rem' }}>
            <strong>{data?.sourceTag ?? t('ai.fallbackTag')}</strong> ·{' '}
            {data?.cacheHit
              ? 'Menggunakan hasil tersimpan agar lebih hemat daya server.'
              : 'Baru disusun dari catatan rumah terbaru.'}
          </div>
        </div>

        <div className="pill-row" role="group" aria-label="Filter saran hemat air">
          <button
            type="button"
            aria-pressed={tab === 'ACTIVE'}
            className="pill-btn"
            onClick={() => {
              setTab('ACTIVE');
              setLoading(true);
            }}
          >
            Saran Aktif
          </button>
          <button
            type="button"
            aria-pressed={tab === 'COMPLETED'}
            className="pill-btn"
            onClick={() => {
              setTab('COMPLETED');
              setLoading(true);
            }}
          >
            Sudah Diterapkan
          </button>
        </div>

        {notice && (
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{notice}</span>
          </div>
        )}

        {error && <ErrorBannerView message={error} onRetry={() => void loadRecs()} />}

        {loading && !data ? (
          <LoadingCardSkeleton rows={4} />
        ) : data && data.recommendations.length === 0 ? (
          <EmptyStateCard
            title={tab === 'COMPLETED' ? 'Belum Ada Saran Selesai' : 'Belum Ada Saran Aktif'}
            description={
              tab === 'COMPLETED'
                ? 'Tandai saran yang sudah Anda terapkan di rumah agar riwayat penghematan tersimpan di sini.'
                : 'Klik Perbarui Saran untuk menyusun rekomendasi berdasarkan catatan air rumah Anda.'
            }
          />
        ) : data ? (
          <div className="stack">
            {data.recommendations
              .filter(
                (rec, idx, arr) => arr.findIndex((other) => other.title === rec.title) === idx,
              )
              .map((rec) => {
                const snap = rec.evidenceSnapshot ?? {};
                const isHouseholdSpecific = snap.basis === 'HOUSEHOLD_DATA';
                const recordedFeedback = typeof snap.feedback === 'string' ? snap.feedback : null;
                return (
                  <article key={rec.id} className="card stack">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <h2 className="card-title">{rec.title}</h2>
                        <p className="card-desc" style={{ marginTop: 4 }}>
                          {rec.summary}
                        </p>
                      </div>
                      <div className="pill-row">
                        <StatusBadge
                          tone={isHouseholdSpecific ? 'info' : 'neutral'}
                          showIcon={false}
                        >
                          {isHouseholdSpecific
                            ? t('recommendations.basisHousehold')
                            : t('recommendations.basisGeneral')}
                        </StatusBadge>
                        <StatusBadge tone="neutral" showIcon={false}>
                          {t('ai.fallbackTag')}
                        </StatusBadge>
                      </div>
                    </div>

                    {Array.isArray(rec.actionSteps) && rec.actionSteps.length > 0 && (
                      <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-primary)' }}>
                        {rec.actionSteps.map((stepText, idx) => (
                          <li key={idx} style={{ marginBottom: 4 }}>
                            {stepText}
                          </li>
                        ))}
                      </ol>
                    )}

                    {tab === 'ACTIVE' && (
                      <div
                        style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
                      >
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === rec.id}
                          onClick={() => void handleFeedback(rec, 'COMPLETED')}
                        >
                          Tandai Selesai
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === rec.id}
                          onClick={() => void handleFeedback(rec, 'HELPFUL')}
                        >
                          {recordedFeedback === 'HELPFUL' ? 'Membantu (Tersimpan)' : 'Membantu'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={busyId === rec.id}
                          onClick={() => void handleFeedback(rec, 'NOT_HELPFUL')}
                        >
                          Kurang Cocok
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
