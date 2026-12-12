'use client';

import { t } from '@zenqua/copy-catalog';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { AlertTriangleIcon, CheckCircleIcon } from '../../components/ui/Icons';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { mapApiErrorToIndonesian, type VolumeUnit } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { computeCanonicalPreviewLiters, formatIndonesianNumber } from '../../lib/format';

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialInviteParam = searchParams.get('invite') ?? '';
  const { api, refreshMe, setActiveHouseholdId } = useAuth();

  const [mode, setMode] = useState<'create' | 'invite'>(initialInviteParam ? 'invite' : 'create');
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Household
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [householdName, setHouseholdName] = useState('Rumah Keluarga');
  const [timezone, setTimezone] = useState('Asia/Jakarta');

  // Step 2: Goal (skippable)
  const [dailyTarget, setDailyTarget] = useState('450');

  // Step 3: First meter + optional initial reading
  const [meterName, setMeterName] = useState('Meteran Utama PDAM');
  const [meterLocation, setMeterLocation] = useState('Halaman Depan');
  const [sourceUnit, setSourceUnit] = useState<VolumeUnit>('CUBIC_METER');
  const [initialReading, setInitialReading] = useState('');

  // Invite branch — scrub ?invite=... query param immediately after reading (SEC-LOW-1)
  const [inviteCode, setInviteCode] = useState(initialInviteParam);

  useEffect(() => {
    if (initialInviteParam && typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [initialInviteParam]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const initialPreview = computeCanonicalPreviewLiters(initialReading, sourceUnit);

  async function handleStep1(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!householdName.trim()) {
      setError('Masukkan nama rumah tangga Anda.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createHousehold({ name: householdName.trim(), timezone });
      setHouseholdId(res.household.id);
      setActiveHouseholdId(res.household.id);
      await refreshMe();
      setStep(2);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStep2(skip: boolean) {
    setError(null);
    if (skip || !householdId) {
      setStep(3);
      return;
    }
    const num = Number(dailyTarget.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Masukkan angka target harian yang lebih besar dari 0 Liter.');
      return;
    }
    setSubmitting(true);
    try {
      await api.createGoal(householdId, { targetLitersPerDay: String(num) });
      setStep(3);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStep3(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!householdId) return;
    if (!meterName.trim()) {
      setError('Masukkan nama meteran air pertama Anda.');
      return;
    }
    if (initialReading.trim() && !initialPreview.valid) {
      setError('Format angka meteran awal belum valid. Gunakan angka positif (contoh: 124,5).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createMeter(householdId, {
        name: meterName.trim(),
        locationLabel: meterLocation.trim() || null,
        sourceUnit,
        contributesToHouseholdTotal: true,
      });

      if (initialReading.trim() && initialPreview.normalizedDecimal) {
        await api.createReading(householdId, created.meter.id, {
          recordedAt: new Date().toISOString(),
          rawValue: initialPreview.normalizedDecimal,
          rawUnit: sourceUnit,
          notes: 'Catatan awal saat menyiapkan rumah tangga',
        });
      }

      await refreshMe();
      router.replace('/dashboard');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAcceptInvite(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    const cleaned = inviteCode.trim();
    if (cleaned.length < 16) {
      setError('Masukkan kode undangan lengkap yang dibagikan Pemilik Rumah.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.acceptInvitation(cleaned);
      setActiveHouseholdId(res.membership.householdId);
      await refreshMe();
      setNotice('Berhasil bergabung ke rumah tangga. Membuka ringkasan air...');
      router.replace('/dashboard');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell requireHousehold={false}>
      <div style={{ maxWidth: 680, margin: '0 auto' }} className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Siapkan Rumah Tangga Anda</h1>
            <p className="page-subtitle">
              Buat profil rumah baru atau bergabung ke rumah tangga keluarga dengan kode undangan.
            </p>
          </div>
        </div>

        <div className="pill-row" role="group" aria-label="Pilih cara bergabung">
          <button
            type="button"
            aria-pressed={mode === 'create'}
            className="pill-btn"
            onClick={() => {
              setMode('create');
              setError(null);
            }}
          >
            Buat Rumah Baru
          </button>
          <button
            type="button"
            aria-pressed={mode === 'invite'}
            className="pill-btn"
            onClick={() => {
              setMode('invite');
              setError(null);
            }}
          >
            Punya Kode Undangan?
          </button>
        </div>

        {error && (
          <div className="banner banner-danger" role="alert">
            <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{notice}</span>
          </div>
        )}

        {mode === 'invite' ? (
          <form className="card form-stack" onSubmit={handleAcceptInvite} noValidate>
            <div>
              <h2 className="card-title">Gabung dengan Kode Undangan</h2>
              <p className="card-desc">
                Tempelkan kode undangan yang dikirim oleh {t('role.owner')} lewat WhatsApp atau
                pesan.
              </p>
            </div>

            <div className="field">
              <label htmlFor="invite-token" className="field-label">
                Kode Undangan
              </label>
              <input
                id="invite-token"
                type="text"
                className="input"
                placeholder="Tempelkan kode undangan di sini"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Memeriksa kode...' : 'Gabung Rumah Tangga'}
            </button>
          </form>
        ) : (
          <div className="card stack">
            <div className="pill-row">
              <StatusBadge tone={step === 1 ? 'info' : 'success'} showIcon={step > 1}>
                1. Nama Rumah
              </StatusBadge>
              <StatusBadge
                tone={step === 2 ? 'info' : step > 2 ? 'success' : 'neutral'}
                showIcon={step > 2}
              >
                2. Target Harian
              </StatusBadge>
              <StatusBadge tone={step === 3 ? 'info' : 'neutral'} showIcon={false}>
                3. Meteran Pertama
              </StatusBadge>
            </div>

            {step === 1 && (
              <form className="form-stack" onSubmit={handleStep1} noValidate>
                <div className="field">
                  <label htmlFor="onb-house-name" className="field-label">
                    Nama Rumah Tangga
                  </label>
                  <input
                    id="onb-house-name"
                    type="text"
                    className="input"
                    placeholder="Contoh: Rumah Sari & Keluarga"
                    value={householdName}
                    onChange={(e) => setHouseholdName(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="onb-tz" className="field-label">
                    Zona Waktu Rumah
                  </label>
                  <select
                    id="onb-tz"
                    className="select"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option value="Asia/Jakarta">WIB (Waktu Indonesia Barat)</option>
                    <option value="Asia/Makassar">WITA (Waktu Indonesia Tengah)</option>
                    <option value="Asia/Jayapura">WIT (Waktu Indonesia Timur)</option>
                  </select>
                  <span className="field-hint">
                    Dipakai agar batas hari grafik dan target harian sesuai waktu rumah Anda.
                  </span>
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Menyimpan rumah...' : 'Lanjut ke Target Harian'}
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="form-stack">
                <div>
                  <h2 className="card-title">Atur Target Pemakaian Harian (Opsional)</h2>
                  <p className="card-desc">
                    Referensi rumah tangga 3–4 orang umumnya sekitar 400–600 Liter/hari. Anda dapat
                    mengubahnya kapan saja.
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="onb-target" className="field-label">
                    Target Harian (Liter/hari)
                  </label>
                  <input
                    id="onb-target"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    className="input input-large-number tabular"
                    value={dailyTarget}
                    onChange={(e) => setDailyTarget(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={submitting}
                    onClick={() => void handleStep2(false)}
                  >
                    {submitting ? 'Menyimpan target...' : 'Simpan Target & Lanjut'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting}
                    onClick={() => void handleStep2(true)}
                  >
                    Lewati Dulu
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form className="form-stack" onSubmit={handleStep3} noValidate>
                <div>
                  <h2 className="card-title">Tambahkan Meteran Utama Pertama</h2>
                  <p className="card-desc">
                    Meteran pertama ini ditandai sebagai <strong>{t('meter.primaryLabel')}</strong>{' '}
                    ({t('meter.primaryHint').toLowerCase()}).
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="onb-meter-name" className="field-label">
                    Nama Meteran
                  </label>
                  <input
                    id="onb-meter-name"
                    type="text"
                    className="input"
                    value={meterName}
                    onChange={(e) => setMeterName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="onb-meter-loc" className="field-label">
                      Lokasi (Opsional)
                    </label>
                    <input
                      id="onb-meter-loc"
                      type="text"
                      className="input"
                      placeholder="Contoh: Halaman Depan"
                      value={meterLocation}
                      onChange={(e) => setMeterLocation(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="onb-meter-unit" className="field-label">
                      Satuan pada Meteran
                    </label>
                    <select
                      id="onb-meter-unit"
                      className="select"
                      value={sourceUnit}
                      onChange={(e) => setSourceUnit(e.target.value as VolumeUnit)}
                    >
                      <option value="CUBIC_METER">Meter Kubik (m³ — umum pada PDAM)</option>
                      <option value="LITER">Liter (L)</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="onb-initial-val" className="field-label">
                    {t('reading.fieldLabel')} Saat Ini (Opsional)
                  </label>
                  <input
                    id="onb-initial-val"
                    type="text"
                    inputMode="decimal"
                    className="input tabular"
                    placeholder={
                      sourceUnit === 'CUBIC_METER' ? 'Contoh: 124,500' : 'Contoh: 124500'
                    }
                    value={initialReading}
                    onChange={(e) => setInitialReading(e.target.value)}
                  />
                  <span className="field-hint">{t('reading.fieldHint')}</span>
                  {initialPreview.valid && initialPreview.previewLiters !== null && (
                    <span
                      className="field-hint"
                      style={{ color: 'var(--brand-deep)', fontWeight: 600 }}
                    >
                      {t('reading.totalLitersLabel')}:{' '}
                      {formatIndonesianNumber(initialPreview.previewLiters, 1)} L
                    </span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Menyelesaikan penyiapan...' : 'Selesai & Buka Ringkasan Air'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Memuat penyiapan awal...</div>}>
      <OnboardingContent />
    </Suspense>
  );
}
