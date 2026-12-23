'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../../../components/shell/AppShell';
import { AlertTriangleIcon } from '../../../../components/ui/Icons';
import {
  ErrorBannerView,
  LoadingCardSkeleton,
  OwnerOnlyNotice,
} from '../../../../components/ui/StateViews';
import {
  mapApiErrorToIndonesian,
  type VolumeUnit,
  type WaterMeterItem,
} from '../../../../lib/api-client';
import { useAuth } from '../../../../lib/auth-context';

export default function EditMeterPage() {
  const params = useParams<{ meterId: string }>();
  const meterId = params?.meterId;
  const router = useRouter();
  const { api, activeHousehold } = useAuth();

  const [meter, setMeter] = useState<WaterMeterItem | null>(null);
  const [name, setName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [sourceUnit, setSourceUnit] = useState<VolumeUnit>('CUBIC_METER');
  const [contributes, setContributes] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  useEffect(() => {
    let active = true;
    async function run() {
      if (!householdId || !meterId) return;
      try {
        const res = await api.getMeter(householdId, meterId);
        if (!active) return;
        setMeter(res.meter);
        setName(res.meter.name);
        setLocationLabel(res.meter.locationLabel ?? '');
        setSourceUnit(res.meter.sourceUnit);
        setContributes(res.meter.contributesToHouseholdTotal);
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

  const unitLocked = (meter?.readingsCount ?? 0) > 0;

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!householdId || !meterId || !isOwner) return;
    if (!name.trim()) {
      setError('Nama meteran tidak boleh kosong.');
      return;
    }

    setSubmitting(true);
    try {
      await api.updateMeter(householdId, meterId, {
        name: name.trim(),
        locationLabel: locationLabel.trim() || null,
        ...(!unitLocked ? { sourceUnit } : {}),
        contributesToHouseholdTotal: contributes,
      });
      router.push(`/meters/${meterId}`);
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
              Ubah Pengaturan Meteran
            </h1>
          </div>
        </div>

        {!isOwner ? (
          <OwnerOnlyNotice />
        ) : loading ? (
          <LoadingCardSkeleton rows={4} />
        ) : !meter ? (
          <ErrorBannerView message={error ?? 'Meteran tidak ditemukan.'} />
        ) : (
          <form className="card form-stack" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="banner banner-danger" role="alert">
                <AlertTriangleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="edit-meter-name" className="field-label">
                Nama Meteran
              </label>
              <input
                id="edit-meter-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="edit-meter-loc" className="field-label">
                  Lokasi (Opsional)
                </label>
                <input
                  id="edit-meter-loc"
                  type="text"
                  className="input"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="edit-meter-unit" className="field-label">
                  Satuan pada Meteran
                </label>
                <select
                  id="edit-meter-unit"
                  className="select"
                  value={sourceUnit}
                  disabled={unitLocked}
                  onChange={(e) => setSourceUnit(e.target.value as VolumeUnit)}
                >
                  <option value="CUBIC_METER">Meter Kubik (m³)</option>
                  <option value="LITER">Liter (L)</option>
                </select>
                {unitLocked && (
                  <span className="field-hint">
                    Satuan terkunci karena meteran ini sudah memiliki {meter.readingsCount} catatan.
                  </span>
                )}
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
                    name="edit-meter-role"
                    checked={contributes}
                    onChange={() => setContributes(true)}
                  />
                  <div>
                    <strong>Belum — {t('meter.primaryLabel')}</strong>
                    <div className="field-hint">{t('meter.primaryHint')}</div>
                  </div>
                </label>

                <label className={`radio-card ${!contributes ? 'radio-card-active' : ''}`}>
                  <input
                    type="radio"
                    name="edit-meter-role"
                    checked={!contributes}
                    onChange={() => setContributes(false)}
                  />
                  <div>
                    <strong>Sudah — {t('meter.additionalLabel')}</strong>
                    <div className="field-hint">{t('meter.additionalHint')}</div>
                  </div>
                </label>
              </div>
            </fieldset>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Menyimpan...' : t('action.save')}
              </button>
              <Link href={`/meters/${meter.id}`} className="btn btn-secondary">
                {t('action.cancel')}
              </Link>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
