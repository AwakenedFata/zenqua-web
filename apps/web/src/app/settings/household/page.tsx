'use client';

import { t } from '@zenqua/copy-catalog';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../../components/shell/AppShell';
import { CheckCircleIcon, InfoCircleIcon } from '../../../components/ui/Icons';
import {
  ErrorBannerView,
  LoadingCardSkeleton,
  OwnerOnlyNotice,
} from '../../../components/ui/StateViews';
import { StatusBadge } from '../../../components/ui/StatusBadge';
import {
  type AuditLogItem,
  type CreateInvitationResponse,
  type HouseholdDetail,
  type HouseholdMemberItem,
  type HouseholdRole,
  type InvitationsListResponse,
  mapApiErrorToIndonesian,
} from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-context';
import { formatShortDateTime, formatTimezoneLabel } from '../../../lib/format';

export default function HouseholdSettingsPage() {
  const { api, activeHousehold, profile, refreshMe } = useAuth();

  const [household, setHousehold] = useState<HouseholdDetail | null>(null);
  const [members, setMembers] = useState<HouseholdMemberItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationsListResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [nameInput, setNameInput] = useState('');
  const [tzInput, setTzInput] = useState('Asia/Jakarta');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<HouseholdRole>('MEMBER');
  const [createdInvite, setCreatedInvite] = useState<CreateInvitationResponse | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [savingHouse, setSavingHouse] = useState(false);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const householdId = activeHousehold?.householdId ?? null;
  const isOwner = activeHousehold?.role === 'OWNER';

  const loadAll = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const [hRes, mRes] = await Promise.all([
        api.getHousehold(householdId),
        api.listMembers(householdId),
      ]);
      setHousehold(hRes.household);
      setNameInput(hRes.household.name);
      setTzInput(hRes.household.timezone);
      setMembers(mRes.data);

      if (hRes.household.role === 'OWNER') {
        const [invRes, auditRes] = await Promise.all([
          api.listInvitations(householdId),
          api.listAuditLogs(householdId, { page: 1, pageSize: 10 }),
        ]);
        setInvitations(invRes);
        setAuditLogs(auditRes.data);
      } else {
        setInvitations(null);
        setAuditLogs([]);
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
        const [hRes, mRes] = await Promise.all([
          api.getHousehold(householdId),
          api.listMembers(householdId),
        ]);
        if (!active) return;
        setHousehold(hRes.household);
        setNameInput(hRes.household.name);
        setTzInput(hRes.household.timezone);
        setMembers(mRes.data);

        if (hRes.household.role === 'OWNER') {
          const [invRes, auditRes] = await Promise.all([
            api.listInvitations(householdId),
            api.listAuditLogs(householdId, { page: 1, pageSize: 10 }),
          ]);
          if (!active) return;
          setInvitations(invRes);
          setAuditLogs(auditRes.data);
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

  async function handleSaveHousehold(ev: FormEvent) {
    ev.preventDefault();
    if (!householdId || !isOwner) return;
    setError(null);
    setNotice(null);
    if (!nameInput.trim()) {
      setError('Nama rumah tangga tidak boleh kosong.');
      return;
    }
    setSavingHouse(true);
    try {
      await api.updateHousehold(householdId, { name: nameInput.trim(), timezone: tzInput });
      await refreshMe();
      await loadAll();
      setNotice('Pengaturan rumah tangga berhasil diperbarui.');
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSavingHouse(false);
    }
  }

  async function handleRoleChange(member: HouseholdMemberItem, nextRole: HouseholdRole) {
    if (!householdId || !isOwner) return;
    setError(null);
    setNotice(null);
    try {
      await api.updateMemberRole(householdId, member.membershipId, nextRole);
      setNotice(`Peran ${member.displayName} berhasil diperbarui.`);
      await loadAll();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  async function handleRemoveMember(member: HouseholdMemberItem) {
    if (!householdId || !isOwner) return;
    if (!window.confirm(`Keluarkan ${member.displayName} dari rumah tangga ini?`)) return;
    setError(null);
    setNotice(null);
    try {
      await api.removeMember(householdId, member.membershipId);
      setNotice(`${member.displayName} telah dikeluarkan dari rumah tangga.`);
      await loadAll();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  async function handleCreateInvite(ev: FormEvent) {
    ev.preventDefault();
    if (!householdId || !isOwner) return;
    setCreatingInvite(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.createInvitation(householdId, {
        ...(inviteEmail.trim() ? { invitedEmail: inviteEmail.trim() } : {}),
        role: inviteRole,
        expiresInHours: 72,
      });
      setCreatedInvite(res);
      setInviteEmail('');
      await loadAll();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    if (!householdId || !isOwner) return;
    setError(null);
    try {
      await api.revokeInvitation(householdId, invitationId);
      setCreatedInvite((prev) => (prev?.invitation.id === invitationId ? null : prev));
      setNotice('Undangan berhasil dibatalkan.');
      await loadAll();
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(label);
      window.setTimeout(() => setCopiedText(null), 2500);
    } catch {
      setCopiedText('Gagal menyalin otomatis — pilih lalu salin manual.');
    }
  }

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-title">Rumah &amp; Anggota</h1>
            <p className="page-subtitle">
              Kelola informasi rumah tangga, peran anggota keluarga, dan undangan bergabung.
            </p>
          </div>
        </div>

        {error && <ErrorBannerView message={error} onRetry={() => void loadAll()} />}

        {notice && (
          <div className="banner banner-success" role="status">
            <CheckCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{notice}</span>
          </div>
        )}

        {loading && !household ? (
          <LoadingCardSkeleton rows={5} />
        ) : household ? (
          <>
            <section className="card stack">
              <h2 className="card-title">Profil Rumah Tangga</h2>
              {!isOwner ? (
                <>
                  <OwnerOnlyNotice />
                  <dl
                    style={{
                      margin: 0,
                      display: 'grid',
                      gridTemplateColumns: 'auto 1fr',
                      gap: '8px 16px',
                    }}
                  >
                    <dt style={{ color: 'var(--text-secondary)' }}>Nama Rumah</dt>
                    <dd style={{ margin: 0, fontWeight: 600 }}>{household.name}</dd>
                    <dt style={{ color: 'var(--text-secondary)' }}>Zona Waktu</dt>
                    <dd style={{ margin: 0, fontWeight: 600 }}>
                      {formatTimezoneLabel(household.timezone)}
                    </dd>
                  </dl>
                </>
              ) : (
                <form className="form-stack" onSubmit={handleSaveHousehold} noValidate>
                  <div className="grid-2">
                    <div className="field">
                      <label htmlFor="hh-name" className="field-label">
                        Nama Rumah Tangga
                      </label>
                      <input
                        id="hh-name"
                        type="text"
                        className="input"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="hh-tz" className="field-label">
                        Zona Waktu Rumah
                      </label>
                      <select
                        id="hh-tz"
                        className="select"
                        value={tzInput}
                        onChange={(e) => setTzInput(e.target.value)}
                      >
                        <option value="Asia/Jakarta">WIB (Waktu Indonesia Barat)</option>
                        <option value="Asia/Makassar">WITA (Waktu Indonesia Tengah)</option>
                        <option value="Asia/Jayapura">WIT (Waktu Indonesia Timur)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <button type="submit" className="btn btn-primary" disabled={savingHouse}>
                      {savingHouse ? 'Menyimpan...' : t('action.save')}
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="card stack">
              <h2 className="card-title">Daftar Anggota ({members.length})</h2>
              <div className="table-wrap">
                <table className="data-table responsive-cards">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Peran</th>
                      <th>Bergabung</th>
                      {isOwner && <th>Aksi</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => {
                      const isSelf = m.userId === profile?.userId;
                      return (
                        <tr key={m.membershipId}>
                          <td data-label="Nama">
                            <strong>{m.displayName}</strong> {isSelf ? '(Anda)' : ''}
                          </td>
                          <td data-label="Peran">
                            <StatusBadge
                              tone={m.role === 'OWNER' ? 'info' : 'neutral'}
                              showIcon={false}
                            >
                              {m.role === 'OWNER' ? t('role.owner') : t('role.member')}
                            </StatusBadge>
                          </td>
                          <td data-label="Bergabung">
                            {formatShortDateTime(m.joinedAt, household.timezone)}
                          </td>
                          {isOwner && (
                            <td data-label="Aksi">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() =>
                                    void handleRoleChange(
                                      m,
                                      m.role === 'OWNER' ? 'MEMBER' : 'OWNER',
                                    )
                                  }
                                >
                                  {m.role === 'OWNER'
                                    ? `Jadikan ${t('role.member')}`
                                    : `Jadikan ${t('role.owner')}`}
                                </button>
                                {!isSelf && (
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => void handleRemoveMember(m)}
                                  >
                                    Keluarkan
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {isOwner && (
              <section className="card stack" aria-labelledby="invites-heading">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h2 id="invites-heading" className="card-title">
                      Undang Anggota Keluarga
                    </h2>
                    <p className="card-desc">
                      Buat tautan atau kode undangan yang berlaku selama 72 jam.
                    </p>
                  </div>
                  {invitations?.demoMode && (
                    <StatusBadge tone="warning">{t('invite.demoModeTag')}</StatusBadge>
                  )}
                </div>

                {invitations?.demoMode && (
                  <div className="banner banner-warning" role="status">
                    <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
                    <div style={{ fontSize: '0.875rem' }}>
                      <strong>{t('invite.demoModeTag')}</strong> — {t('invite.demoModeHint')}
                    </div>
                  </div>
                )}

                <form
                  className="grid-3"
                  onSubmit={handleCreateInvite}
                  style={{ alignItems: 'end' }}
                >
                  <div className="field">
                    <label htmlFor="inv-email" className="field-label">
                      Email Penerima (Opsional)
                    </label>
                    <input
                      id="inv-email"
                      type="email"
                      className="input"
                      placeholder="keluarga@contoh.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="inv-role" className="field-label">
                      Peran Undangan
                    </label>
                    <select
                      id="inv-role"
                      className="select"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as HouseholdRole)}
                    >
                      <option value="MEMBER">{t('role.member')}</option>
                      <option value="OWNER">{t('role.owner')}</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={creatingInvite}>
                    {creatingInvite ? 'Membuat undangan...' : 'Buat Kode Undangan'}
                  </button>
                </form>

                {createdInvite && (
                  <div
                    className="card-subtle stack"
                    style={{ borderColor: 'var(--brand-primary)' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>Undangan Berhasil Dibuat (Hanya Ditampilkan Sekali)</strong>
                      {createdInvite.demoMode && (
                        <StatusBadge tone="warning">
                          {createdInvite.deliveryNotice ?? t('invite.demoModeTag')}
                        </StatusBadge>
                      )}
                    </div>
                    <div style={{ fontSize: '0.875rem', wordBreak: 'break-all' }}>
                      <div>
                        <strong>Kode Undangan:</strong>{' '}
                        <code style={{ fontFamily: 'var(--font-mono)' }}>
                          {createdInvite.inviteToken}
                        </code>
                      </div>
                      {shareOrigin && (
                        <div style={{ marginTop: 6 }}>
                          <strong>Tautan Langsung:</strong>{' '}
                          <code style={{ fontFamily: 'var(--font-mono)' }}>
                            {`${shareOrigin}/onboarding?invite=${createdInvite.inviteToken}`}
                          </code>
                        </div>
                      )}
                    </div>
                    <div
                      style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
                    >
                      {shareOrigin && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            void copyToClipboard(
                              `${shareOrigin}/onboarding?invite=${createdInvite.inviteToken}`,
                              'Tautan undangan disalin.',
                            )
                          }
                        >
                          {t('action.copyLink')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          void copyToClipboard(createdInvite.inviteToken, 'Kode undangan disalin.')
                        }
                      >
                        Salin Kode
                      </button>
                      {copiedText && (
                        <span
                          style={{
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            color: 'var(--status-success-fg)',
                          }}
                        >
                          {copiedText}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {invitations && invitations.data.length > 0 && (
                  <div className="table-wrap">
                    <table className="data-table responsive-cards">
                      <thead>
                        <tr>
                          <th>Email / Penerima</th>
                          <th>Peran</th>
                          <th>Status</th>
                          <th>Berlaku Sampai</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invitations.data.map((inv) => (
                          <tr key={inv.id}>
                            <td data-label="Penerima">
                              {inv.invitedEmail ?? 'Tanpa email (kode)'}
                            </td>
                            <td data-label="Peran">
                              {inv.role === 'OWNER' ? t('role.owner') : t('role.member')}
                            </td>
                            <td data-label="Status">
                              <StatusBadge
                                tone={
                                  inv.status === 'PENDING'
                                    ? 'info'
                                    : inv.status === 'ACCEPTED'
                                      ? 'success'
                                      : 'neutral'
                                }
                                showIcon={false}
                              >
                                {inv.status === 'PENDING'
                                  ? 'Menunggu'
                                  : inv.status === 'ACCEPTED'
                                    ? 'Diterima'
                                    : inv.status === 'REVOKED'
                                      ? 'Dibatalkan'
                                      : 'Kedaluwarsa'}
                              </StatusBadge>
                            </td>
                            <td data-label="Berlaku Sampai">
                              {formatShortDateTime(inv.expiresAt, household.timezone)}
                            </td>
                            <td data-label="Aksi">
                              {inv.status === 'PENDING' ? (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => void handleRevokeInvite(inv.id)}
                                >
                                  Batalkan
                                </button>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {isOwner && auditLogs.length > 0 && (
              <section className="card stack">
                <h2 className="card-title">Riwayat Perubahan Terakhir (Audit)</h2>
                <div className="table-wrap">
                  <table className="data-table responsive-cards">
                    <thead>
                      <tr>
                        <th>Waktu</th>
                        <th>Aktivitas</th>
                        <th>Objek</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td data-label="Waktu">
                            {formatShortDateTime(log.createdAt, household.timezone)}
                          </td>
                          <td data-label="Aktivitas">{log.action}</td>
                          <td data-label="Objek">{log.entityType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
