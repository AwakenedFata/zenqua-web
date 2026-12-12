'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../../components/shell/AppShell';
import { AlertTriangleIcon, CheckCircleIcon, InfoCircleIcon } from '../../../components/ui/Icons';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import {
  EmptyStateCard,
  ErrorBannerView,
  LoadingCardSkeleton,
} from '../../../components/ui/StateViews';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import {
  ApiClientError,
  type CreateReadingResponse,
  mapApiErrorToIndonesian,
  type WaterMeterItem,
} from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-context';
import {
  computeCanonicalPreviewLiters,
  formatIndonesianNumber,
  formatLiters,
  formatShortDateTime,
} from '../../../lib/format';

function defaultLocalDateTimeValue(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

const RESET_REASON_PRESETS = [
  'Meteran diganti baru oleh PDAM',
  'Angka meteran kembali ke nol (reset)',
  'Perbaikan atau penggantian meteran internal',
] as const;

function NewReadingContent() {
  const searchParams = useSearchParams();
  const initialMeterParam = searchParams.get('meterId') ?? '';
  const { api, activeHousehold } = useAuth();

  const [meters, setMeters] = useState<WaterMeterItem[]>([]);
  const [selectedMeterId, setSelectedMeterId] = useState(initialMeterParam);
  const [meterDetail, setMeterDetail] = useState<WaterMeterItem | null>(null);
  const [recordedAtLocal, setRecordedAtLocal] = useState(defaultLocalDateTimeValue);
  const [rawValue, setRawValue] = useState('');
  const [notes, setNotes] = useState('');

  // Reset confirmation dialog (DEC-009)
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetReason, setResetReason] = useState<string>(RESET_REASON_PRESETS[0]);
  const [modalError, setModalError] = useState<string | null>(null);

  const [loadingMeters, setLoadingMeters] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CreateReadingResponse | null>(null);

  const householdId = activeHousehold?.householdId ?? null;

  useEffect(() => {
    let active = true;
    async function loadMeters() {
      if (!householdId) return;
      try {
        const res = await api.listMeters(householdId, { activeOnly: true, page: 1, pageSize: 100 });
        if (!active) return;
        setMeters(res.data);
        setSelectedMeterId((prev) => {
          if (prev && res.data.some((m) => m.id === prev)) return prev;
          return res.data[0]?.id ?? '';
        });
      } catch (err) {
        if (active) setError(mapApiErrorToIndonesian(err));
      } finally {
        if (active) setLoadingMeters(false);
      }
    }
    void loadMeters();
    return () => {
      active = false;
    };
  }, [api, householdId]);

  useEffect(() => {
    let active = true;
    async function loadMeterDetail() {
      if (!householdId || !selectedMeterId) return;
      try {
        const res = await api.getMeter(householdId, selectedMeterId);
        if (active) setMeterDetail(res.meter);
      } catch {
        // non-blocking hint fetch
      }
    }
    void loadMeterDetail();
    return () => {
      active = false;
    };
  }, [api, householdId, selectedMeterId]);

  const selectedMeter = meters.find((m) => m.id === selectedMeterId) ?? meterDetail ?? null;
  const activeUnit = selectedMeter?.sourceUnit ?? 'CUBIC_METER';
  const preview = computeCanonicalPreviewLiters(rawValue, activeUnit);

  const priorCanonicalLiters = meterDetail?.latestReading
    ? Number(meterDetail.latestReading.canonicalLiters)
    : null;
  const looksLowerThanLatest =
    preview.valid &&
    preview.previewLiters !== null &&
    priorCanonicalLiters !== null &&
    preview.previewLiters < priorCanonicalLiters;

  async function submitReading(confirmReset: boolean) {
    if (!householdId || !selectedMeter) return;
    setError(null);
    setModalError(null);

    if (!preview.valid || !preview.normalizedDecimal) {
      setError(
        'Masukkan angka meteran yang valid (angka positif, maksimal 3 angka di belakang koma).',
      );
      return;
    }

    const parsedDate = new Date(recordedAtLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Tanggal dan jam pencatatan belum valid.');
      return;
    }

    if (confirmReset && resetReason.trim().length < 3) {
      setModalError('Tuliskan alasan singkat mengapa angka meteran kembali ke nol atau diganti.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createReading(householdId, selectedMeter.id, {
        recordedAt: parsedDate.toISOString(),
        rawValue: preview.normalizedDecimal,
        rawUnit: selectedMeter.sourceUnit,
        notes: notes.trim() || null,
        ...(confirmReset ? { confirmReset: true, resetReason: resetReason.trim() } : {}),
      });
      setReceipt(res);
      setResetModalOpen(false);
      setModalError(null);
      setRawValue('');
      setNotes('');
      setRecordedAtLocal(defaultLocalDateTimeValue());
      // Refresh meter detail for next entry
      const updated = await api.getMeter(householdId, selectedMeter.id);
      setMeterDetail(updated.meter);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'RESET_CONFIRMATION_REQUIRED') {
        setModalError(null);
        setResetModalOpen(true);
      } else if (confirmReset) {
        setModalError(mapApiErrorToIndonesian(err));
      } else {
        setError(mapApiErrorToIndonesian(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(ev: FormEvent) {
    ev.preventDefault();
    void submitReading(false);
  }

  return (
    <AppShell>
      <div style={{ maxWidth: 680, margin: '0 auto' }} className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">{t('reading.addCta')}</h1>
            <p className="page-subtitle">
              Masukkan angka yang tertera pada meteran air rumah Anda. Hitungan pemakaian dihitung
              otomatis oleh server.
            </p>
          </div>
          <Link href="/readings" className="btn btn-secondary btn-sm">
            {t('reading.historyTitle')}
          </Link>
        </div>

        {loadingMeters ? (
          <LoadingCardSkeleton rows={4} />
        ) : meters.length === 0 ? (
          <EmptyStateCard
            title="Belum Ada Meteran Aktif"
            description="Tambahkan atau aktifkan minimal satu meteran air sebelum menyimpan catatan baru."
            ctaLabel="Kelola Meteran Air"
            ctaHref="/meters"
          />
        ) : (
          <>
            {receipt && (
              <div
                className="card stack"
                role="status"
                style={{ borderColor: 'var(--status-success-border)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircleIcon
                    width={20}
                    height={20}
                    style={{ color: 'var(--status-success-fg)' }}
                  />
                  <strong style={{ fontSize: '1rem', color: 'var(--status-success-fg)' }}>
                    Catatan Meteran Berhasil Disimpan
                  </strong>
                </div>

                <div className="grid-2">
                  <div className="card-subtle" style={{ padding: 12 }}>
                    <div className="kpi-label">{t('reading.totalLitersLabel')}</div>
                    <div className="kpi-value tabular" style={{ fontSize: '1.375rem' }}>
                      {formatLiters(receipt.reading.canonicalLiters)}
                    </div>
                  </div>
                  <div className="card-subtle" style={{ padding: 12 }}>
                    <div className="kpi-label">Status Pemantauan Meteran</div>
                    <div style={{ marginTop: 6 }}>
                      <StatusBadge
                        tone={
                          receipt.anomalyEvaluation.anomalyBaselineStatus === 'READY'
                            ? 'success'
                            : receipt.anomalyEvaluation.anomalyBaselineStatus === 'RESET_PENDING'
                              ? 'warning'
                              : 'info'
                        }
                      >
                        {receipt.anomalyEvaluation.label}
                      </StatusBadge>
                    </div>
                  </div>
                </div>

                {receipt.triggeredAlert && (
                  <div className="banner banner-warning" role="alert">
                    <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{t('anomaly.heading')}</strong> ·{' '}
                      <span>{t('anomaly.statusLabel')}</span>
                      <p style={{ margin: '4px 0 8px', fontSize: '0.875rem' }}>
                        {receipt.triggeredAlert.message}
                      </p>
                      <Link href="/alerts" className="btn btn-secondary btn-sm">
                        Buka {t('anomaly.evidenceTitle')}
                      </Link>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link href="/dashboard" className="btn btn-primary btn-sm">
                    Lihat Ringkasan Air
                  </Link>
                  <Link href="/readings" className="btn btn-secondary btn-sm">
                    Lihat Riwayat
                  </Link>
                </div>
              </div>
            )}

            {error && <ErrorBannerView message={error} />}

            <form className="card form-stack" onSubmit={handleFormSubmit} noValidate>
              <div className="field">
                <label htmlFor="reading-meter" className="field-label">
                  Pilih Meteran Air
                </label>
                <select
                  id="reading-meter"
                  className="select"
                  value={selectedMeterId}
                  onChange={(e) => {
                    setSelectedMeterId(e.target.value);
                    setError(null);
                  }}
                >
                  {meters.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.sourceUnit === 'CUBIC_METER' ? 'm³' : 'L'} ·{' '}
                      {m.contributesToHouseholdTotal
                        ? t('meter.primaryLabel')
                        : t('meter.additionalLabel')}
                      )
                    </option>
                  ))}
                </select>
              </div>

              {meterDetail?.latestReading && (
                <div className="banner banner-neutral">
                  <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.875rem' }}>
                    <strong>Catatan terakhir:</strong>{' '}
                    <span className="tabular">
                      {formatIndonesianNumber(meterDetail.latestReading.rawValue, 3)}{' '}
                      {meterDetail.latestReading.rawUnit === 'CUBIC_METER' ? 'm³' : 'L'} (
                      {formatLiters(meterDetail.latestReading.canonicalLiters)})
                    </span>{' '}
                    pada{' '}
                    {formatShortDateTime(
                      meterDetail.latestReading.recordedAt,
                      activeHousehold?.timezone,
                    )}
                    .
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="reading-value" className="field-label">
                  {t('reading.fieldLabel')} ({activeUnit === 'CUBIC_METER' ? 'm³' : 'Liter'})
                </label>
                <input
                  id="reading-value"
                  type="text"
                  inputMode="decimal"
                  className="input input-large-number tabular"
                  placeholder={activeUnit === 'CUBIC_METER' ? 'Contoh: 125,450' : 'Contoh: 125450'}
                  value={rawValue}
                  onChange={(e) => setRawValue(e.target.value)}
                  required
                />
                <span className="field-hint">{t('reading.fieldHint')}</span>
                {preview.valid && preview.previewLiters !== null && (
                  <span
                    className="field-hint tabular"
                    style={{ color: 'var(--brand-deep)', fontWeight: 700 }}
                  >
                    Pratinjau {t('reading.totalLitersLabel')}:{' '}
                    {formatIndonesianNumber(preview.previewLiters, 1)} L (1 m³ = 1.000 L)
                  </span>
                )}
              </div>

              {looksLowerThanLatest && (
                <div className="banner banner-warning" role="status">
                  <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: '0.875rem' }}>
                    Angka ini lebih kecil dari catatan terakhir. Jika meteran baru diganti atau
                    kembali ke nol, klik <strong>{t('reading.submitCta')}</strong> lalu konfirmasi
                    pada jendela <strong>{t('reading.resetTitle')}</strong>.
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="reading-time" className="field-label">
                  Tanggal &amp; Jam Pencatatan
                </label>
                <input
                  id="reading-time"
                  type="datetime-local"
                  className="input"
                  value={recordedAtLocal}
                  onChange={(e) => setRecordedAtLocal(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reading-notes" className="field-label">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="reading-notes"
                  className="textarea"
                  rows={2}
                  maxLength={500}
                  placeholder="Contoh: Setelah mencuci mobil atau menyiram taman"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Menyimpan catatan...' : t('reading.submitCta')}
              </button>
            </form>
          </>
        )}
      </div>

      {/* Explicit Meter Reset / Replacement Confirmation Modal (DEC-009, A11Y-C-1) */}
      <ModalDialog
        open={resetModalOpen}
        onClose={() => {
          setResetModalOpen(false);
          setModalError(null);
        }}
        preventClose={submitting}
        ariaLabelledBy="reset-dialog-title"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangleIcon width={22} height={22} style={{ color: 'var(--status-warning-fg)' }} />
          <h2 id="reset-dialog-title" className="card-title">
            {t('reading.resetTitle')}
          </h2>
        </div>

        <p className="card-desc" style={{ margin: 0, color: 'var(--text-primary)' }}>
          Angka meteran yang Anda masukkan lebih kecil dari catatan sebelumnya. ZenQua tidak
          menganggapnya sebagai pemakaian negatif. Jika meteran benar-benar diganti atau kembali ke
          nol, pilih alasannya di bawah agar hitungan dimulai bersih dari catatan ini.
        </p>

        {modalError && (
          <div className="banner banner-danger" role="alert">
            <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{modalError}</span>
          </div>
        )}

        {meterDetail?.latestReading && (
          <div className="banner banner-neutral" style={{ fontSize: '0.8125rem' }}>
            Catatan sebelumnya:{' '}
            <strong className="tabular">
              {formatIndonesianNumber(meterDetail.latestReading.rawValue, 3)}{' '}
              {meterDetail.latestReading.rawUnit === 'CUBIC_METER' ? 'm³' : 'L'} (
              {formatLiters(meterDetail.latestReading.canonicalLiters)})
            </strong>{' '}
            pada{' '}
            {formatShortDateTime(meterDetail.latestReading.recordedAt, activeHousehold?.timezone)}.
          </div>
        )}

        <div className="field">
          <label htmlFor="reset-reason-select" className="field-label">
            Alasan Penggantian / Reset Meteran
          </label>
          <select
            id="reset-reason-select"
            className="select"
            value={
              RESET_REASON_PRESETS.includes(resetReason as (typeof RESET_REASON_PRESETS)[number])
                ? resetReason
                : '__custom__'
            }
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                setResetReason(e.target.value);
              } else {
                setResetReason('');
              }
            }}
          >
            {RESET_REASON_PRESETS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value="__custom__">Tulis alasan lainnya...</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="reset-reason-text" className="field-label">
            Keterangan Audit (Wajib)
          </label>
          <input
            id="reset-reason-text"
            type="text"
            className="input"
            maxLength={240}
            value={resetReason}
            onChange={(e) => setResetReason(e.target.value)}
            placeholder="Contoh: Petugas PDAM mengganti meteran pada 9 Des"
          />
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={submitting}
            onClick={() => {
              setResetModalOpen(false);
              setModalError(null);
            }}
          >
            {t('action.cancel')} &amp; Perbaiki Angka
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting || resetReason.trim().length < 3}
            onClick={() => void submitReading(true)}
          >
            {submitting ? 'Menyimpan...' : 'Konfirmasi Meteran Baru'}
          </button>
        </div>
      </ModalDialog>
    </AppShell>
  );
}

export default function NewReadingPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Memuat formulir catat meteran...</div>}>
      <NewReadingContent />
    </Suspense>
  );
}
