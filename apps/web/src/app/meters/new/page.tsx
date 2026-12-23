'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../../components/shell/AppShell';
import { AlertTriangleIcon } from '../../../components/ui/Icons';
import { OwnerOnlyNotice } from '../../../components/ui/StateViews';
import { mapApiErrorToIndonesian, type VolumeUnit } from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-context';

export default function NewMeterPage() {
  const router = useRouter();
  const { api, activeHousehold } = useAuth();
  const [name, setName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [sourceUnit, setSourceUnit] = useState<VolumeUnit>('CUBIC_METER');
  const [contributes, setContributes] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = activeHousehold?.role === 'OWNER';

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!activeHousehold || !isOwner) return;
    if (!name.trim()) {
      setError('Masukkan nama meteran air.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createMeter(activeHousehold.householdId, {
        name: name.trim(),
        locationLabel: locationLabel.trim() || null,
        sourceUnit,
        contributesToHouseholdTotal: contributes,
      });
      router.push('/meters');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div style={{ maxWidth: 680, margin: '0 auto' }} className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <Link href="/meters" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
              &larr; Kembali ke Meteran Air
            </Link>
            <h1 className="page-title" style={{ marginTop: 4 }}>
              Tambah Meteran Air
            </h1>
            <p className="page-subtitle">
              Daftarkan meteran utama atau meteran cabang di rumah Anda.
            </p>
          </div>
        </div>

        {!isOwner ? (
          <OwnerOnlyNotice />
        ) : (
          <form className="card form-stack" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="banner banner-danger" role="alert">
                <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="meter-name" className="field-label">
                Nama Meteran
              </label>
              <input
                id="meter-name"
                type="text"
                className="input"
                placeholder="Contoh: Meteran PDAM Utama atau Meteran Taman"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="meter-loc" className="field-label">
                  Lokasi (Opsional)
                </label>
                <input
                  id="meter-loc"
                  type="text"
                  className="input"
                  placeholder="Contoh: Halaman Depan"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="meter-unit" className="field-label">
                  Satuan pada Meteran
                </label>
                <select
                  id="meter-unit"
                  className="select"
                  value={sourceUnit}
                  onChange={(e) => setSourceUnit(e.target.value as VolumeUnit)}
                >
                  <option value="CUBIC_METER">Meter Kubik (m³ — umum pada PDAM)</option>
                  <option value="LITER">Liter (L)</option>
                </select>
                <span className="field-hint">
                  Satuan akan terkunci otomatis setelah catatan pertama disimpan.
                </span>
              </div>
            </div>

            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend className="field-label" style={{ marginBottom: 8 }}>
                {t('meter.aggregationQuestion')}
              </legend>
              <div className="radio-card-group">
                <label className={`radio-card ${contributes ? 'radio-card-active' : ''}`}>
                  <input
                    type="radio"
                    name="meter-role"
                    checked={contributes}
                    onChange={() => setContributes(true)}
                  />
                  <div>
                    <strong>Belum — {t('meter.primaryLabel')}</strong>
                    <div className="field-hint" style={{ marginTop: 2 }}>
                      {t('meter.primaryHint')}. Pilih ini untuk sumber utama seperti PDAM atau sumur
                      terpisah.
                    </div>
                  </div>
                </label>

                <label className={`radio-card ${!contributes ? 'radio-card-active' : ''}`}>
                  <input
                    type="radio"
                    name="meter-role"
                    checked={!contributes}
                    onChange={() => setContributes(false)}
                  />
                  <div>
                    <strong>Sudah — {t('meter.additionalLabel')}</strong>
                    <div className="field-hint" style={{ marginTop: 2 }}>
                      {t('meter.additionalHint')}. Pilih ini untuk meteran cabang seperti taman atau
                      kamar kos.
                    </div>
                  </div>
                </label>
              </div>
            </fieldset>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Simpan Meteran'}
              </button>
              <Link href="/meters" className="btn btn-secondary">
                {t('action.cancel')}
              </Link>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
