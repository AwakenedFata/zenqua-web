'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { AlertTriangleIcon, PlusIcon } from '../../components/ui/Icons';
import { ModalDialog } from '../../components/ui/ModalDialog';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
} from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  mapApiErrorToIndonesian,
  type MeterReadingItem,
  type PaginationMeta,
  type WaterMeterItem,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { formatIndonesianNumber, formatLiters, formatShortDateTime } from '../../lib/format';

function ReadingsHistoryContent() {
  const searchParams = useSearchParams();
  const initialMeter = searchParams.get('meterId') ?? '';
  const { api, activeHousehold, profile } = useAuth();

  const [meters, setMeters] = useState<WaterMeterItem[]>([]);
  const [readings, setReadings] = useState<MeterReadingItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [meterFilter, setMeterFilter] = useState(initialMeter);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit/correction modal state
  const [editing, setEditing] = useState<MeterReadingItem | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  useEffect(() => {
    let active = true;
    async function loadMeters() {
      if (!householdId) return;
      try {
        const mRes = await api.listMeters(householdId, { page: 1, pageSize: 100 });
        if (active) setMeters(mRes.data);
      } catch {
        // Non-blocking: reading list will report network failures cleanly
      }
    }
    void loadMeters();
    return () => {
      active = false;
    };
  }, [api, householdId]);

  const loadList = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const rRes = await api.listReadings(householdId, {
        page,
        pageSize: 20,
        waterMeterId: meterFilter || undefined,
        from: fromDate ? `${fromDate}T00:00:00.000Z` : undefined,
        to: toDate ? `${toDate}T23:59:59.999Z` : undefined,
      });
      setReadings(rRes.data);
      setPagination(rRes.pagination);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setLoading(false);
    }
  }, [api, householdId, page, meterFilter, fromDate, toDate]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId) return;
      try {
        const rRes = await api.listReadings(householdId, {
          page,
          pageSize: 20,
          waterMeterId: meterFilter || undefined,
          from: fromDate ? `${fromDate}T00:00:00.000Z` : undefined,
          to: toDate ? `${toDate}T23:59:59.999Z` : undefined,
        });
        if (!active) return;
        setReadings(rRes.data);
        setPagination(rRes.pagination);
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
  }, [api, householdId, page, meterFilter, fromDate, toDate]);

  const meterMap = new Map(meters.map((m) => [m.id, m]));

  function openEditModal(item: MeterReadingItem) {
    setEditing(item);
    setEditValue(item.rawValue);
    setEditNotes(item.notes ?? '');
    setEditReason('');
    setModalError(null);
  }

  async function handleSaveCorrection(ev: FormEvent) {
    ev.preventDefault();
    if (!householdId || !editing) return;
    setSavingEdit(true);
    setModalError(null);
    try {
      await api.updateReading(householdId, editing.id, {
        rawValue: editValue.trim().replace(',', '.'),
        notes: editNotes.trim() || null,
        ...(editReason.trim().length >= 3 ? { correctionReason: editReason.trim() } : {}),
      });
      setEditing(null);
      setModalError(null);
      await loadList();
    } catch (err) {
      setModalError(mapApiErrorToIndonesian(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(item: MeterReadingItem) {
    if (!householdId || !isOwner) return;
    if (
      !window.confirm(
        'Hapus catatan meteran ini secara permanen? Tindakan ini tercatat di log audit.',
      )
    ) {
      return;
    }
    try {
      await api.deleteReading(householdId, item.id);
      await loadList();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">{t('reading.historyTitle')}</h1>
            <p className="page-subtitle">
              Daftar seluruh catatan angka meteran beserta status koreksi dan batas meteran baru.
            </p>
          </div>
          <Link href="/readings/new" className="btn btn-primary">
            <PlusIcon />
            <span>{t('reading.addCta')}</span>
          </Link>
        </div>

        <section className="card" aria-label="Filter riwayat catatan">
          <div className="grid-3">
            <div className="field">
              <label htmlFor="filter-meter" className="field-label">
                Meteran Air
              </label>
              <select
                id="filter-meter"
                className="select"
                value={meterFilter}
                onChange={(e) => {
                  setMeterFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Meteran</option>
                {meters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-from" className="field-label">
                Dari Tanggal
              </label>
              <input
                id="filter-from"
                type="date"
                className="input"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-to" className="field-label">
                Sampai Tanggal
              </label>
              <input
                id="filter-to"
                type="date"
                className="input"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </section>

        {error && <ErrorBannerView message={error} onRetry={() => void loadList()} />}

        {loading ? (
          <LoadingCardSkeleton rows={5} />
        ) : readings.length === 0 ? (
          <EmptyStateCard
            title="Belum Ada Catatan Meteran"
            description="Mulai catat angka meteran air Anda untuk melihat riwayat dan grafik harian."
            ctaLabel={t('reading.addCta')}
            ctaHref="/readings/new"
          />
        ) : (
          <section className="card stack">
            <div className="table-wrap">
              <table className="data-table responsive-cards">
                <thead>
                  <tr>
                    <th scope="col">Waktu</th>
                    <th scope="col">Meteran</th>
                    <th scope="col" className="num-col">
                      Angka Meteran
                    </th>
                    <th scope="col" className="num-col">
                      {t('reading.totalLitersLabel')}
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">Catatan</th>
                    <th scope="col">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {readings.map((r) => {
                    const meter = meterMap.get(r.waterMeterId);
                    const canEdit = isOwner || r.recordedByUserId === profile?.userId;
                    return (
                      <Fragment key={r.id}>
                        {r.qualityStatus === 'METER_REPLACED' && (
                          <tr className="reset-divider-row">
                            <td colSpan={7}>{t('reading.resetDivider')}</td>
                          </tr>
                        )}
                        <tr>
                          <td data-label="Waktu">
                            {formatShortDateTime(r.recordedAt, activeHousehold?.timezone)}
                          </td>
                          <td data-label="Meteran">
                            <strong>{meter?.name ?? 'Meteran'}</strong>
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
                          <td data-label="Aksi">
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => openEditModal(r)}
                                >
                                  Koreksi
                                </button>
                              )}
                              {isOwner && (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => void handleDelete(r)}
                                >
                                  Hapus
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  Halaman {pagination.page} dari {pagination.totalPages} ({pagination.totalItems}{' '}
                  catatan)
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => {
          setEditing(null);
          setModalError(null);
        }}
        preventClose={savingEdit}
        ariaLabelledBy="edit-reading-title"
        panelClassName="modal-panel"
      >
        {editing && (
          <form className="form-stack" onSubmit={handleSaveCorrection}>
            <h2 id="edit-reading-title" className="card-title">
              Koreksi Catatan Meteran
            </h2>
            <p className="card-desc" style={{ margin: 0 }}>
              Perubahan angka akan menandai catatan ini sebagai <strong>Dikoreksi</strong> dan
              tercatat di riwayat audit rumah tangga.
            </p>

            {modalError && (
              <div className="banner banner-danger" role="alert">
                <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{modalError}</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="corr-val" className="field-label">
                {t('reading.fieldLabel')} ({editing.rawUnit === 'CUBIC_METER' ? 'm³' : 'L'})
              </label>
              <input
                id="corr-val"
                type="text"
                inputMode="decimal"
                className="input tabular"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="corr-notes" className="field-label">
                Catatan
              </label>
              <input
                id="corr-notes"
                type="text"
                className="input"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="corr-reason" className="field-label">
                Alasan Koreksi (Opsional)
              </label>
              <input
                id="corr-reason"
                type="text"
                className="input"
                placeholder="Contoh: Salah ketik satu angka di meteran"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={savingEdit}
                onClick={() => {
                  setEditing(null);
                  setModalError(null);
                }}
              >
                {t('action.cancel')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                {savingEdit ? 'Menyimpan...' : t('action.save')}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </AppShell>
  );
}

export default function ReadingsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Memuat riwayat catatan...</div>}>
      <ReadingsHistoryContent />
    </Suspense>
  );
}
