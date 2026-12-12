'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AppShell } from '../../../components/shell/AppShell';
import { CheckCircleIcon, InfoCircleIcon, LeafBatteryIcon } from '../../../components/ui/Icons';
import { ErrorBannerView } from '../../../components/ui/StateViews';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import { mapApiErrorToIndonesian, type VolumeUnit } from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-context';

export default function ProfileSettingsPage() {
  const router = useRouter();
  const {
    api,
    profile,
    households,
    activeHousehold,
    setActiveHouseholdId,
    refreshMe,
    powerSaver,
    setPowerSaver,
    signOut,
  } = useAuth();

  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [unitDraft, setUnitDraft] = useState<VolumeUnit | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const displayName = displayNameDraft ?? profile?.displayName ?? '';
  const preferredUnit = unitDraft ?? profile?.preferredUnit ?? 'LITER';

  async function handleSave(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setSavedNotice(null);
    if (!displayName.trim()) {
      setError('Nama tampilan tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      await api.updateMe({
        displayName: displayName.trim(),
        preferredUnit,
      });
      await refreshMe();
      setDisplayNameDraft(null);
      setUnitDraft(null);
      setSavedNotice('Profil dan satuan ringkasan berhasil disimpan.');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/');
  }

  return (
    <AppShell requireHousehold={false}>
      <div style={{ maxWidth: 740, margin: '0 auto' }} className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Profil &amp; Preferensi</h1>
            <p className="page-subtitle">
              Atur nama tampilan, satuan ringkasan air, dan mode {t('powerSaver.toggleLabel')}.
            </p>
          </div>
        </div>

        {error && <ErrorBannerView message={error} />}
        {savedNotice && (
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{savedNotice}</span>
          </div>
        )}

        <form className="card form-stack" onSubmit={handleSave} noValidate>
          <h2 className="card-title">Identitas &amp; Satuan Ringkasan</h2>

          <div className="field">
            <label htmlFor="prof-name" className="field-label">
              Nama Tampilan
            </label>
            <input
              id="prof-name"
              type="text"
              className="input"
              value={displayName}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="prof-unit" className="field-label">
              Satuan Ringkasan Pilihan
            </label>
            <select
              id="prof-unit"
              className="select"
              value={preferredUnit}
              onChange={(e) => setUnitDraft(e.target.value as VolumeUnit)}
            >
              <option value="LITER">Liter (L — mudah dibaca untuk harian)</option>
              <option value="CUBIC_METER">Meter Kubik (m³ — sama dengan tagihan PDAM)</option>
            </select>
            <span className="field-hint">
              Mengubah tampilan ringkasan dan grafik Anda tanpa mengubah angka asli catatan meteran.
            </span>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : t('action.save')}
            </button>
          </div>
        </form>

        <section className="card stack">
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
              <LeafBatteryIcon
                width={20}
                height={20}
                style={{ color: 'var(--brand-primary)', marginTop: 2 }}
              />
              <div>
                <h2 className="card-title">{t('powerSaver.settingsLabel')}</h2>
                <p className="card-desc">
                  Mematikan animasi air interaktif dan efek kaca transparan agar lebih hemat daya
                  baterai serta nyaman untuk mata sensitif gerakan.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={powerSaver ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              aria-pressed={powerSaver}
              onClick={() => setPowerSaver(!powerSaver)}
            >
              {powerSaver ? t('powerSaver.activeLabel') : 'Aktifkan Hemat Baterai'}
            </button>
          </div>

          <div className="banner banner-neutral">
            <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: '0.875rem' }}>
              Tema tampilan terang digunakan pada versi saat ini agar angka meteran, tabel, dan
              grafik tetap jelas dibaca di seluruh perangkat.
            </span>
          </div>
        </section>

        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Rumah Tangga Anda ({households.length})</h2>
              <p className="card-desc">Pilih rumah tangga yang aktif atau tambah rumah baru.</p>
            </div>
            <Link href="/onboarding" className="btn btn-secondary btn-sm">
              Buat / Gabung Rumah
            </Link>
          </div>

          {households.length === 0 ? (
            <p className="card-desc">Belum terhubung ke rumah tangga mana pun.</p>
          ) : (
            <div className="stack">
              {households.map((h) => {
                const isActive = activeHousehold?.householdId === h.householdId;
                return (
                  <div
                    key={h.householdId}
                    className="card-subtle"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                      padding: 14,
                    }}
                  >
                    <div>
                      <strong>{h.name}</strong>
                      <div className="card-desc">
                        {h.role === 'OWNER' ? t('role.owner') : t('role.member')}
                      </div>
                    </div>
                    {isActive ? (
                      <StatusBadge tone="success">Sedang Aktif</StatusBadge>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setActiveHouseholdId(h.householdId)}
                      >
                        Pindah ke Rumah Ini
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 className="card-title">Sesi Akun</h2>
            <p className="card-desc">Keluar dari perangkat ini dengan aman.</p>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => void handleSignOut()}>
            Keluar dari Akun
          </button>
        </section>
      </div>
    </AppShell>
  );
}
