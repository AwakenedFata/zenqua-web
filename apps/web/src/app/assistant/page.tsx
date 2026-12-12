'use client';

import { t } from '@zenqua/copy-catalog';
import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/shell/AppShell';
import { InfoCircleIcon } from '../../components/ui/Icons';
import { ErrorBannerView, LoadingCardSkeleton } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  type AiQuotaStatusResponse,
  type ChatMessageItem,
  type ChatSessionSummary,
  mapApiErrorToIndonesian,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { formatShortDateTime } from '../../lib/format';

const STARTER_TOPICS = [
  'Kenapa pemakaian air minggu ini lebih tinggi dari biasanya?',
  'Bagaimana cara menurunkan pemakaian air rumah tangga secara bertahap?',
  'Apa perbedaan Catatan Langsung dan Perkiraan Harian di grafik?',
  'Langkah cek awal jika ada peringatan pemakaian tidak biasa.',
] as const;

export default function AssistantPage() {
  const { api, activeHousehold } = useAuth();
  const householdId = activeHousehold?.householdId ?? null;

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [quota, setQuota] = useState<AiQuotaStatusResponse | null>(null);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const maxChars = quota?.limits.maxUserMessageChars ?? 600;

  const loadMessages = useCallback(
    async (sid: string) => {
      if (!householdId) return;
      setLoadingMessages(true);
      try {
        const res = await api.getChatMessages(householdId, sid);
        setMessages(res.messages);
        setError(null);
      } catch (err) {
        setError(mapApiErrorToIndonesian(err));
      } finally {
        setLoadingMessages(false);
      }
    },
    [api, householdId],
  );

  const loadInitial = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setError(null);
    try {
      const [sessRes, quotaRes] = await Promise.all([
        api.listChatSessions(householdId),
        api.getAiQuotaStatus(householdId),
      ]);
      setSessions(sessRes.data);
      setQuota(quotaRes);
      const firstId = sessRes.data[0]?.id ?? null;
      setActiveSessionId(firstId);
      if (firstId) {
        const msgRes = await api.getChatMessages(householdId, firstId);
        setMessages(msgRes.messages);
      } else {
        setMessages([]);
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
        const [sessRes, quotaRes] = await Promise.all([
          api.listChatSessions(householdId),
          api.getAiQuotaStatus(householdId),
        ]);
        if (!active) return;
        setSessions(sessRes.data);
        setQuota(quotaRes);
        const firstId = sessRes.data[0]?.id ?? null;
        setActiveSessionId(firstId);
        if (firstId) {
          const msgRes = await api.getChatMessages(householdId, firstId);
          if (active) setMessages(msgRes.messages);
        } else {
          setMessages([]);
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

  async function handleNewSession() {
    if (!householdId) return;
    setError(null);
    setFallbackNotice(null);
    try {
      const created = await api.createChatSession(householdId);
      setSessions((prev) => [created.session, ...prev]);
      setActiveSessionId(created.session.id);
      setMessages([]);
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  async function handleDeleteSession(sid: string) {
    if (!householdId) return;
    setError(null);
    try {
      await api.deleteChatSession(householdId, sid);
      const remaining = sessions.filter((s) => s.id !== sid);
      setSessions(remaining);
      if (activeSessionId === sid) {
        const nextId = remaining[0]?.id ?? null;
        setActiveSessionId(nextId);
        if (nextId) {
          await loadMessages(nextId);
        } else {
          setMessages([]);
        }
      }
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    }
  }

  async function submitPrompt(text: string) {
    if (!householdId) return;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > maxChars) return;

    setSending(true);
    setError(null);
    setFallbackNotice(null);

    try {
      let sid = activeSessionId;
      if (!sid) {
        const created = await api.createChatSession(householdId);
        sid = created.session.id;
        setSessions((prev) => [created.session, ...prev]);
        setActiveSessionId(sid);
      }

      const res = await api.sendChatMessage(householdId, sid, trimmed);
      setInput('');
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setQuota(res.quota);
      setSessions((prev) => {
        const rest = prev.filter((s) => s.id !== res.session.id);
        return [res.session, ...rest];
      });

      if (res.aiMeta.fallbackUsed) {
        setFallbackNotice(
          res.aiMeta.retryAfterSeconds
            ? `${t('ai.busyBanner')} Coba lagi dalam sekitar ${res.aiMeta.retryAfterSeconds} detik.`
            : t('ai.busyBanner'),
        );
      }
    } catch (err) {
      setError(mapApiErrorToIndonesian(err));
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitPrompt(input);
  }

  const modeBadge =
    quota?.activeMode === 'GROQ_ACTIVE'
      ? { tone: 'success' as const, label: `${t('brand.assistantName')} Aktif` }
      : quota?.activeMode === 'CIRCUIT_OPEN'
        ? { tone: 'warning' as const, label: 'Sementara Mode Praktis' }
        : { tone: 'info' as const, label: t('ai.fallbackTag') };

  return (
    <AppShell>
      <div className="stack-lg">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="page-title">{t('ai.chatTitle')}</h1>
              <StatusBadge tone={modeBadge.tone} showIcon={false}>
                {modeBadge.label}
              </StatusBadge>
            </div>
            <p className="page-subtitle">
              Asisten hemat air berbahasa Indonesia berdasarkan ringkasan catatan meteran rumah
              Anda.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {quota?.householdDaily && (
              <StatusBadge tone="neutral" showIcon={false}>
                Kuota AI hari ini: {quota.householdDaily.remaining}/{quota.householdDaily.limit}
              </StatusBadge>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleNewSession()}
            >
              Percakapan Baru
            </button>
          </div>
        </div>

        <div className="banner banner-success" role="status">
          <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{t('ai.privacyNotice')}</span>
        </div>

        {fallbackNotice && (
          <div className="banner banner-warning" role="status">
            <InfoCircleIcon style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: '0.875rem' }}>
              {fallbackNotice}{' '}
              <Link href="/recommendations" style={{ fontWeight: 700 }}>
                Buka {t('recommendations.title')}
              </Link>
            </div>
          </div>
        )}

        {error && <ErrorBannerView message={error} onRetry={() => void loadInitial()} />}

        {loading ? (
          <LoadingCardSkeleton rows={4} />
        ) : (
          <div className="grid-12" style={{ alignItems: 'start' }}>
            {/* Sessions column */}
            <aside className="col-4 card stack" aria-label="Riwayat percakapan Tirta AI">
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <h2 className="card-title" style={{ margin: 0 }}>
                  Riwayat Obrolan
                </h2>
                <span className="kpi-meta">{sessions.length} sesi</span>
              </div>
              {sessions.length === 0 ? (
                <p className="kpi-meta" style={{ margin: 0 }}>
                  Belum ada percakapan. Pilih contoh pertanyaan atau ketik pertanyaan Anda di kanan.
                </p>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {sessions.map((s) => {
                    const isActive = s.id === activeSessionId;
                    return (
                      <div
                        key={s.id}
                        className="card-subtle"
                        style={{
                          padding: '10px 12px',
                          borderColor: isActive ? 'var(--brand-primary)' : undefined,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <button
                          type="button"
                          aria-current={isActive ? 'true' : undefined}
                          onClick={() => {
                            setActiveSessionId(s.id);
                            void loadMessages(s.id);
                          }}
                          style={{
                            background: 'none',
                            border: 0,
                            padding: 0,
                            textAlign: 'left',
                            cursor: 'pointer',
                            flex: 1,
                            color: 'var(--text-primary)',
                            fontWeight: isActive ? 700 : 500,
                            fontSize: '0.875rem',
                          }}
                        >
                          <span style={{ display: 'block' }}>{s.title}</span>
                          <span className="kpi-meta" style={{ display: 'block', marginTop: 2 }}>
                            {formatShortDateTime(s.updatedAt)}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Hapus percakapan ${s.title}`}
                          onClick={() => void handleDeleteSession(s.id)}
                        >
                          Hapus
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Active Conversation & Composer */}
            <section className="col-8 card stack" aria-label="Percakapan Tirta AI">
              <div
                className="stack"
                role="log"
                aria-live="polite"
                aria-label="Daftar pesan Tirta AI"
                tabIndex={0}
                style={{ maxHeight: 460, overflowY: 'auto', paddingRight: 4 }}
              >
                {loadingMessages ? (
                  <LoadingCardSkeleton rows={3} />
                ) : messages.length === 0 ? (
                  <div className="stack">
                    <div>
                      <h2 className="card-title">Mulai Bertanya ke {t('brand.assistantName')}</h2>
                      <p className="card-desc">
                        Pilih salah satu pertanyaan cepat di bawah atau tulis pertanyaan tentang
                        pemakaian air rumah Anda.
                      </p>
                    </div>
                    <div className="grid-2">
                      {STARTER_TOPICS.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          className="card-subtle"
                          disabled={sending}
                          onClick={() => void submitPrompt(topic)}
                          style={{
                            padding: 14,
                            textAlign: 'left',
                            cursor: 'pointer',
                            fontSize: '0.9rem',
                            color: 'var(--text-primary)',
                          }}
                        >
                          &ldquo;{topic}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isUser = m.role === 'USER';
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: isUser ? 'flex-end' : 'flex-start',
                          maxWidth: '88%',
                          padding: '12px 14px',
                          borderRadius: 'var(--radius-md)',
                          background: isUser ? 'var(--brand-primary)' : 'var(--surface-subtle)',
                          color: isUser ? '#FFFFFF' : 'var(--text-primary)',
                          border: isUser ? 'none' : '1px solid var(--border-subtle)',
                          whiteSpace: 'pre-wrap',
                          fontSize: '0.9375rem',
                          lineHeight: 1.55,
                        }}
                      >
                        {isUser && <span className="sr-only">Anda: </span>}
                        {!isUser && (
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              marginBottom: 6,
                              flexWrap: 'wrap',
                            }}
                          >
                            <strong style={{ fontSize: '0.8125rem', color: 'var(--brand-deep)' }}>
                              {t('brand.assistantName')}
                            </strong>
                            {m.fallbackUsed && (
                              <StatusBadge tone="neutral" showIcon={false}>
                                {t('ai.fallbackTag')}
                              </StatusBadge>
                            )}
                          </div>
                        )}
                        <div>{m.content}</div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleFormSubmit}
                className="stack"
                style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}
              >
                <div className="field">
                  <label htmlFor="tirta-chat-input" className="field-label">
                    Tulis pertanyaan untuk {t('brand.assistantName')}
                  </label>
                  <textarea
                    id="tirta-chat-input"
                    className="input"
                    rows={3}
                    maxLength={maxChars}
                    placeholder="Contoh: Mengapa rata-rata pemakaian air minggu ini lebih tinggi dari target?"
                    value={input}
                    disabled={sending}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <div
                    className="kpi-meta"
                    style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}
                  >
                    <span>
                      Jawaban didasarkan pada ringkasan catatan meteran rumah Anda (bukan diagnosis
                      pasti pipa bocor).
                    </span>
                    <span>
                      {input.length}/{maxChars}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={sending || input.trim().length === 0}
                  >
                    {sending ? 'Menyusun jawaban...' : 'Kirim Pertanyaan'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
