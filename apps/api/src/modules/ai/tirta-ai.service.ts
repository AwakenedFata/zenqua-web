import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { API_CONFIG, type ApiConfig, isUsableGroqKey } from '../../config/env.schema.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { type AnomalyEvidenceSnapshot } from '../intelligence/engines/anomaly.engine.js';
import {
  buildRuleBasedRecommendations,
  type OpenAlertFact,
} from '../intelligence/engines/recommendations.engine.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';
import { AiResilienceService, type CircuitState } from './ai-resilience.service.js';
import { type TirtaChatReplyPayload } from './ai-schemas.js';
import { buildDeterministicTirtaFallback } from './deterministic-fallback.js';
import { GroqGatewayService } from './groq-gateway.service.js';
import { buildSanitizedAiContext, scrubUserMessageForPii } from './pii-sanitizer.js';

const RECOMMENDATION_TTL_MS = 6 * 60 * 60_000;

export interface AiQuotaStatusResponse {
  aiEnabled: boolean;
  groqConfigured: boolean;
  activeMode: 'GROQ_ACTIVE' | 'RULES_FALLBACK_ONLY' | 'CIRCUIT_OPEN';
  model: string;
  circuitState: CircuitState;
  circuitRetryAfterSeconds: number;
  userHourly: { used: number; limit: number; remaining: number };
  householdDaily: { used: number; limit: number; remaining: number } | null;
  recentHouseholdStats: {
    totalCallsLast24h: number;
    fallbackCallsLast24h: number;
    avgLatencyMs: number | null;
    totalTokensLast24h: number;
  } | null;
  limits: {
    maxOutputTokens: number;
    maxUserMessageChars: number;
    historyWindowMessages: number;
    maxConcurrentRequests: number;
    recommendationCacheTtlHours: number;
  };
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function anonymizeTextWithMeterSlots(
  text: string,
  replacements: ReadonlyArray<{ meterName: string; slot: string }>,
  maxChars: number,
): string {
  let out = text;
  for (const pair of replacements) {
    if (pair.meterName.length === 0) continue;
    out = out.replace(new RegExp(escapeRegExp(pair.meterName), 'gi'), pair.slot);
  }
  return scrubUserMessageForPii(out, maxChars);
}

function restoreMeterNamesFromSlots(
  text: string,
  replacements: ReadonlyArray<{ meterName: string; slot: string }>,
): string {
  let out = text;
  for (const pair of replacements) {
    out = out.replace(new RegExp(escapeRegExp(pair.slot), 'g'), pair.meterName);
  }
  return out;
}

function formatAssistantMessageText(payload: TirtaChatReplyPayload): string {
  const lines: string[] = [payload.reply.trim()];
  if (payload.suggestedActions.length > 0) {
    lines.push('');
    lines.push('Langkah yang bisa dicoba:');
    for (const step of payload.suggestedActions) {
      lines.push(`• ${step.trim()}`);
    }
  }
  if (payload.disclaimer.trim().length > 0) {
    lines.push('');
    lines.push(payload.disclaimer.trim());
  }
  return lines.join('\n');
}

function buildSessionTitleFromMessage(message: string): string {
  const clean = message.replace(/\s+/g, ' ').trim();
  if (clean.length <= 64) return clean || 'Percakapan Baru';
  return `${clean.slice(0, 61)}...`;
}

function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

@Injectable()
export class TirtaAiService {
  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
    @Inject(GroqGatewayService) private readonly groq: GroqGatewayService,
    @Inject(AiResilienceService) private readonly resilience: AiResilienceService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  private computeActiveMode(): 'GROQ_ACTIVE' | 'RULES_FALLBACK_ONLY' | 'CIRCUIT_OPEN' {
    if (!this.config.aiEnabled || !isUsableGroqKey(this.config.groqApiKey)) {
      return 'RULES_FALLBACK_ONLY';
    }
    if (this.resilience.getCircuitState() === 'OPEN') {
      return 'CIRCUIT_OPEN';
    }
    return 'GROQ_ACTIVE';
  }

  private async readHouseholdQuotaStats(
    tx: Prisma.TransactionClient,
    householdId: string,
    now: Date,
  ) {
    const dayStart = startOfUtcDay(now);
    const last24h = new Date(now.getTime() - 24 * 60 * 60_000);

    const [dailyCount, recentLogs] = await Promise.all([
      tx.aiUsageLog.count({
        where: {
          householdId,
          createdAt: { gte: dayStart },
          fallbackUsed: false,
        },
      }),
      tx.aiUsageLog.findMany({
        where: {
          householdId,
          createdAt: { gte: last24h },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: {
          latencyMs: true,
          promptTokens: true,
          completionTokens: true,
          fallbackUsed: true,
        },
      }),
    ]);

    const totalCallsLast24h = recentLogs.length;
    const fallbackCallsLast24h = recentLogs.filter((l) => l.fallbackUsed).length;
    const aiLatencies = recentLogs.filter((l) => !l.fallbackUsed && l.latencyMs > 0);
    const avgLatencyMs =
      aiLatencies.length > 0
        ? Math.round(aiLatencies.reduce((acc, l) => acc + l.latencyMs, 0) / aiLatencies.length)
        : null;
    const totalTokensLast24h = recentLogs.reduce(
      (acc, l) => acc + (l.promptTokens ?? 0) + (l.completionTokens ?? 0),
      0,
    );

    const limit = this.config.aiHouseholdDailyBudget;
    return {
      householdDaily: {
        used: dailyCount,
        limit,
        remaining: Math.max(0, limit - dailyCount),
      },
      recentHouseholdStats: {
        totalCallsLast24h,
        fallbackCallsLast24h,
        avgLatencyMs,
        totalTokensLast24h,
      },
    };
  }

  private buildQuotaResponse(
    userId: string,
    now: Date,
    householdDaily: AiQuotaStatusResponse['householdDaily'],
    recentHouseholdStats: AiQuotaStatusResponse['recentHouseholdStats'],
  ): AiQuotaStatusResponse {
    const userHourly = this.resilience.getUserHourlyStatus(userId, now.getTime());
    return {
      aiEnabled: this.config.aiEnabled,
      groqConfigured: isUsableGroqKey(this.config.groqApiKey),
      activeMode: this.computeActiveMode(),
      model: this.config.groqModel,
      circuitState: this.resilience.getCircuitState(now.getTime()),
      circuitRetryAfterSeconds: this.resilience.getCircuitRetryAfterSeconds(now.getTime()),
      userHourly: {
        used: userHourly.used,
        limit: userHourly.limit,
        remaining: userHourly.remaining,
      },
      householdDaily,
      recentHouseholdStats,
      limits: {
        maxOutputTokens: this.config.aiMaxOutputTokens,
        maxUserMessageChars: this.config.aiMaxUserMessageChars,
        historyWindowMessages: this.config.aiHistoryWindowMessages,
        maxConcurrentRequests: this.config.aiMaxConcurrentRequests,
        recommendationCacheTtlHours: 6,
      },
    };
  }

  async getQuotaStatus(
    userId: string,
    householdId: string | undefined,
    requestId: string,
  ): Promise<AiQuotaStatusResponse> {
    const now = new Date();
    let householdDaily: AiQuotaStatusResponse['householdDaily'] = null;
    let recentHouseholdStats: AiQuotaStatusResponse['recentHouseholdStats'] = null;

    if (householdId) {
      const stats = await this.tenantDb.withHouseholdContext(
        userId,
        householdId,
        { requiredRole: 'MEMBER', requestId },
        async (tx, membership) => this.readHouseholdQuotaStats(tx, membership.householdId, now),
      );
      householdDaily = stats.householdDaily;
      recentHouseholdStats = stats.recentHouseholdStats;
    }

    return this.buildQuotaResponse(userId, now, householdDaily, recentHouseholdStats);
  }

  async listSessions(userId: string, householdId: string, requestId: string) {
    return this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const sessions = await tx.chatSession.findMany({
          where: {
            householdId: membership.householdId,
            userId,
          },
          orderBy: { updatedAt: 'desc' },
          take: 20,
          select: {
            id: true,
            title: true,
            createdAt: true,
            updatedAt: true,
            _count: { select: { messages: true } },
          },
        });
        return {
          data: sessions.map((s) => ({
            id: s.id,
            title: s.title,
            messageCount: s._count.messages,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
          })),
        };
      },
    );
  }

  async createSession(
    userId: string,
    householdId: string,
    title: string | undefined,
    requestId: string,
  ) {
    return this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const session = await tx.chatSession.create({
          data: {
            householdId: membership.householdId,
            userId,
            title: title?.trim() || 'Percakapan Baru',
          },
          select: {
            id: true,
            title: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        return { session };
      },
    );
  }

  async deleteSession(userId: string, householdId: string, sessionId: string, requestId: string) {
    return this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const existing = await tx.chatSession.findFirst({
          where: { id: sessionId, householdId: membership.householdId, userId },
          select: { id: true },
        });
        if (!existing) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Chat session not found',
          });
        }
        await tx.chatSession.delete({ where: { id: existing.id } });
        return { deleted: true, sessionId: existing.id };
      },
    );
  }

  async getSessionMessages(
    userId: string,
    householdId: string,
    sessionId: string,
    requestId: string,
  ) {
    return this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const session = await tx.chatSession.findFirst({
          where: { id: sessionId, householdId: membership.householdId, userId },
          select: { id: true, title: true, createdAt: true, updatedAt: true },
        });
        if (!session) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Chat session not found',
          });
        }
        const messages = await tx.chatMessage.findMany({
          where: {
            householdId: membership.householdId,
            chatSessionId: session.id,
          },
          orderBy: { createdAt: 'asc' },
          take: 50,
          select: {
            id: true,
            role: true,
            content: true,
            fallbackUsed: true,
            createdAt: true,
          },
        });
        return { session, messages };
      },
    );
  }

  async sendMessage(
    userId: string,
    householdId: string,
    sessionId: string,
    rawContent: string,
    requestId: string,
  ) {
    const trimmed = rawContent.trim();
    if (trimmed.length === 0) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Pesan tidak boleh kosong.',
      });
    }
    if (trimmed.length > this.config.aiMaxUserMessageChars) {
      throw new BadRequestException({
        code: 'MESSAGE_TOO_LONG',
        message: `Pesan maksimal ${this.config.aiMaxUserMessageChars} karakter.`,
      });
    }

    const now = new Date();
    const scrubbedForAi = scrubUserMessageForPii(trimmed, this.config.aiMaxUserMessageChars);

    // Phase 1 DB Transaction: verify session ownership, check household daily budget,
    // load non-PII aggregated facts + bounded history, persist USER message.
    // Release DB transaction BEFORE calling external Groq HTTP API.
    const prep = await this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const session = await tx.chatSession.findFirst({
          where: { id: sessionId, householdId: membership.householdId, userId },
          select: { id: true, title: true },
        });
        if (!session) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Chat session not found',
          });
        }

        const dayStart = startOfUtcDay(now);
        const [dailyUsed, intel, openAlertsRaw, recentHistoryDesc] = await Promise.all([
          tx.aiUsageLog.count({
            where: {
              householdId: membership.householdId,
              createdAt: { gte: dayStart },
              fallbackUsed: false,
            },
          }),
          this.intelligence.computeHouseholdIntelligence(tx, membership.householdId, {
            period: '14d',
            now,
          }),
          tx.alert.findMany({
            where: { householdId: membership.householdId, status: 'OPEN' },
            orderBy: [{ severity: 'desc' }, { triggeredAt: 'desc' }],
            take: 5,
            select: {
              id: true,
              severity: true,
              evidenceSnapshot: true,
              waterMeter: { select: { name: true } },
            },
          }),
          tx.chatMessage.findMany({
            where: { householdId: membership.householdId, chatSessionId: session.id },
            orderBy: { createdAt: 'desc' },
            take: this.config.aiHistoryWindowMessages,
            select: { role: true, content: true },
          }),
        ]);

        const openAlerts: OpenAlertFact[] = openAlertsRaw.map((a) => {
          const snap = (a.evidenceSnapshot ?? {}) as Partial<AnomalyEvidenceSnapshot>;
          return {
            id: a.id,
            meterName: snap.meterName ?? a.waterMeter.name,
            actualRateLitersPerDay: Number(snap.actualRateLitersPerDay ?? 0),
            baselineMedianLitersPerDay: Number(snap.baselineMedianLitersPerDay ?? 0),
            severity: a.severity,
          };
        });

        const sanitizedContext = buildSanitizedAiContext({
          timezone: intel.household.timezone,
          analytics: intel.analytics,
          forecast: intel.forecast,
          meterBaselines: intel.meterBaselines,
          openAlerts,
        });

        const history = recentHistoryDesc
          .reverse()
          .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
          .map((m) => ({
            role: (m.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: scrubUserMessageForPii(m.content, 500),
          }));

        const savedUserMsg = await tx.chatMessage.create({
          data: {
            householdId: membership.householdId,
            chatSessionId: session.id,
            role: 'USER',
            content: scrubbedForAi,
            fallbackUsed: false,
          },
          select: {
            id: true,
            role: true,
            content: true,
            fallbackUsed: true,
            createdAt: true,
          },
        });

        return {
          householdId: membership.householdId,
          session,
          dailyUsed,
          sanitizedContext,
          history,
          savedUserMsg,
        };
      },
    );

    // Outside DB transaction: call Groq if household daily budget permits, else deterministic fallback
    let structuredReply: TirtaChatReplyPayload;
    let status: string;
    let model = this.config.groqModel;
    let latencyMs = 0;
    let promptTokens: number | null = null;
    let completionTokens: number | null = null;
    let fallbackUsed = true;
    let retryAfterSeconds: number | null = null;

    const householdReservation = this.resilience.tryReserveHouseholdDaily(
      prep.householdId,
      prep.dailyUsed,
    );

    if (!householdReservation.allowed) {
      status = 'HOUSEHOLD_BUDGET_EXCEEDED';
      fallbackUsed = true;
      retryAfterSeconds = 3600;
      structuredReply = buildDeterministicTirtaFallback({
        context: prep.sanitizedContext,
        userMessage: scrubbedForAi,
        reasonCode: status,
      });
    } else {
      try {
        const outcome = await this.groq.generateTirtaChatReply({
          userId,
          requestId,
          context: prep.sanitizedContext,
          history: prep.history,
          userMessage: scrubbedForAi,
        });

        status = outcome.status;
        model = outcome.model;
        latencyMs = outcome.latencyMs;
        promptTokens = outcome.promptTokens;
        completionTokens = outcome.completionTokens;
        retryAfterSeconds = outcome.retryAfterSeconds;
        fallbackUsed = outcome.fallbackUsed || !outcome.ok || !outcome.data;

        structuredReply =
          outcome.ok && outcome.data
            ? outcome.data
            : buildDeterministicTirtaFallback({
                context: prep.sanitizedContext,
                userMessage: scrubbedForAi,
                reasonCode: outcome.status,
              });
      } finally {
        householdReservation.release();
      }
    }

    const assistantText = formatAssistantMessageText(structuredReply);

    // Phase 2 DB Transaction: persist ASSISTANT reply + AiUsageLog + update session + read updated quota
    // (Eliminates a redundant 3rd RLS transaction and maps concurrent session deletion P2025 -> 404)
    let persisted: {
      updatedSession: { id: string; title: string; createdAt: Date; updatedAt: Date };
      savedAssistantMsg: {
        id: string;
        role: string;
        content: string;
        fallbackUsed: boolean;
        createdAt: Date;
      };
      quotaStats: {
        householdDaily: { used: number; limit: number; remaining: number };
        recentHouseholdStats: {
          totalCallsLast24h: number;
          fallbackCallsLast24h: number;
          avgLatencyMs: number | null;
          totalTokensLast24h: number;
        };
      };
    };
    try {
      persisted = await this.tenantDb.withHouseholdContext(
        userId,
        prep.householdId,
        { requiredRole: 'MEMBER', requestId },
        async (tx, membership) => {
          const nextTitle =
            prep.session.title === 'Percakapan Baru'
              ? buildSessionTitleFromMessage(scrubbedForAi)
              : prep.session.title;

          const [updatedSession, savedAssistantMsg] = await Promise.all([
            tx.chatSession.update({
              where: { id: prep.session.id },
              data: { title: nextTitle, updatedAt: new Date() },
              select: { id: true, title: true, createdAt: true, updatedAt: true },
            }),
            tx.chatMessage.create({
              data: {
                householdId: membership.householdId,
                chatSessionId: prep.session.id,
                role: 'ASSISTANT',
                content: assistantText,
                fallbackUsed,
              },
              select: {
                id: true,
                role: true,
                content: true,
                fallbackUsed: true,
                createdAt: true,
              },
            }),
          ]);

          await tx.aiUsageLog.create({
            data: {
              householdId: membership.householdId,
              userId,
              feature: 'TIRTA_CHAT',
              model,
              status,
              latencyMs,
              promptTokens,
              completionTokens,
              fallbackUsed,
              requestId,
            },
          });

          const quotaStats = await this.readHouseholdQuotaStats(
            tx,
            membership.householdId,
            new Date(),
          );
          return { updatedSession, savedAssistantMsg, quotaStats };
        },
      );
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      if (code === 'P2025' || code === 'P2003') {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'Chat session not found',
        });
      }
      throw error;
    }

    const quota = this.buildQuotaResponse(
      userId,
      new Date(),
      persisted.quotaStats.householdDaily,
      persisted.quotaStats.recentHouseholdStats,
    );

    return {
      session: persisted.updatedSession,
      userMessage: prep.savedUserMsg,
      assistantMessage: persisted.savedAssistantMsg,
      structured: structuredReply,
      aiMeta: {
        status,
        model,
        fallbackUsed,
        latencyMs,
        promptTokens,
        completionTokens,
        retryAfterSeconds,
      },
      quota,
    };
  }

  /**
   * Explicitly refreshes recommendations (never triggered on passive dashboard load).
   * Server computes deterministic candidates first; when AI_ENABLED=true and within budgets,
   * asks Groq ONLY to refine plain Bahasa Indonesia phrasing while preserving server facts/priority.
   * Falls back cleanly to deterministic RULES rows on any Groq failure.
   */
  async refreshRecommendationsWithOptionalAi(
    userId: string,
    householdId: string,
    requestId: string,
  ) {
    const now = new Date();

    // Phase 1 Transaction: compute deterministic facts & candidates + check household daily AI budget
    const prep = await this.tenantDb.withHouseholdContext(
      userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const dayStart = startOfUtcDay(now);
        const [dailyUsed, intel, openAlertsRaw] = await Promise.all([
          tx.aiUsageLog.count({
            where: {
              householdId: membership.householdId,
              createdAt: { gte: dayStart },
              fallbackUsed: false,
            },
          }),
          this.intelligence.computeHouseholdIntelligence(tx, membership.householdId, {
            period: '14d',
            now,
          }),
          tx.alert.findMany({
            where: { householdId: membership.householdId, status: 'OPEN' },
            orderBy: [{ severity: 'desc' }, { triggeredAt: 'desc' }],
            take: 5,
            select: {
              id: true,
              severity: true,
              evidenceSnapshot: true,
              waterMeter: { select: { name: true } },
            },
          }),
        ]);

        const openAlerts: OpenAlertFact[] = openAlertsRaw.map((a) => {
          const snap = (a.evidenceSnapshot ?? {}) as Partial<AnomalyEvidenceSnapshot>;
          return {
            id: a.id,
            meterName: snap.meterName ?? a.waterMeter.name,
            actualRateLitersPerDay: Number(snap.actualRateLitersPerDay ?? 0),
            baselineMedianLitersPerDay: Number(snap.baselineMedianLitersPerDay ?? 0),
            severity: a.severity,
          };
        });

        const candidates = buildRuleBasedRecommendations({
          analytics: intel.analytics,
          meterBaselines: intel.meterBaselines,
          openAlerts,
        });

        const sanitizedContext = buildSanitizedAiContext({
          timezone: intel.household.timezone,
          analytics: intel.analytics,
          forecast: intel.forecast,
          meterBaselines: intel.meterBaselines,
          openAlerts,
        });

        const meterSlotPairs = intel.meterBaselines
          .map((b, idx) => ({
            meterName: b.meterName,
            slot: `${b.contributesToHouseholdTotal ? 'Meteran Utama' : 'Meteran Tambahan'} #${idx + 1}`,
          }))
          .sort((a, b) => b.meterName.length - a.meterName.length);

        return {
          householdId: membership.householdId,
          dailyUsed,
          candidates,
          sanitizedContext,
          meterSlotPairs,
        };
      },
    );

    // Outside DB Transaction: optional AI phrasing when enabled & budgeted
    // Strictly anonymize custom meter names -> anonymous slots & scrub PII before Groq (SEC-HIGH-1)
    let aiSucceeded = false;
    let aiAttempted = false;
    let aiStatus = 'DISABLED';
    let aiLatencyMs = 0;
    let aiPromptTokens: number | null = null;
    let aiCompletionTokens: number | null = null;
    let retryAfterSeconds: number | null = null;

    const finalCandidates = prep.candidates.map((c) => ({ ...c }));

    if (
      this.config.aiEnabled &&
      isUsableGroqKey(this.config.groqApiKey) &&
      prep.candidates.length > 0
    ) {
      const householdReservation = this.resilience.tryReserveHouseholdDaily(
        prep.householdId,
        prep.dailyUsed,
      );
      if (!householdReservation.allowed) {
        aiAttempted = true;
        aiStatus = 'HOUSEHOLD_BUDGET_EXCEEDED';
        retryAfterSeconds = 3600;
      } else {
        aiAttempted = true;
        try {
          const anonymizedCandidates = prep.candidates.map((c) => ({
            ...c,
            title: anonymizeTextWithMeterSlots(c.title, prep.meterSlotPairs, 140),
            summary: anonymizeTextWithMeterSlots(c.summary, prep.meterSlotPairs, 420),
            actionSteps: c.actionSteps.map((s) =>
              anonymizeTextWithMeterSlots(s, prep.meterSlotPairs, 220),
            ),
          }));

          const outcome = await this.groq.phraseRecommendations({
            userId,
            requestId,
            context: prep.sanitizedContext,
            candidates: anonymizedCandidates,
          });

          aiStatus = outcome.status;
          aiLatencyMs = outcome.latencyMs;
          aiPromptTokens = outcome.promptTokens;
          aiCompletionTokens = outcome.completionTokens;
          retryAfterSeconds = outcome.retryAfterSeconds;

          if (outcome.ok && outcome.data) {
            aiSucceeded = true;
            for (const item of outcome.data.items) {
              const target = finalCandidates[item.index];
              if (target) {
                target.title = restoreMeterNamesFromSlots(item.title, prep.meterSlotPairs);
                target.summary = restoreMeterNamesFromSlots(item.summary, prep.meterSlotPairs);
                target.actionSteps = item.actionSteps.map((step) =>
                  restoreMeterNamesFromSlots(step, prep.meterSlotPairs),
                );
              }
            }
          }
        } finally {
          householdReservation.release();
        }
      }
    }

    // Phase 2 Transaction: advisory-locked cache write + AiUsageLog + Audit
    return this.tenantDb.withHouseholdContext(
      userId,
      prep.householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const lockKey = `zenqua:recs:${membership.householdId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

        await tx.recommendation.deleteMany({
          where: {
            householdId: membership.householdId,
            status: 'ACTIVE',
          },
        });

        const expiresAt = new Date(now.getTime() + RECOMMENDATION_TTL_MS);
        const source = aiSucceeded ? 'AI_ENRICHED' : 'RULES';
        const created =
          finalCandidates.length > 0
            ? await tx.recommendation.createManyAndReturn({
                data: finalCandidates.map((c) => ({
                  householdId: membership.householdId,
                  source,
                  priority: c.priority,
                  title: c.title,
                  summary: c.summary,
                  actionSteps: c.actionSteps as unknown as Prisma.InputJsonValue,
                  evidenceSnapshot: c.evidenceSnapshot as unknown as Prisma.InputJsonValue,
                  status: 'ACTIVE' as const,
                  expiresAt,
                })),
                select: {
                  id: true,
                  source: true,
                  priority: true,
                  title: true,
                  summary: true,
                  actionSteps: true,
                  evidenceSnapshot: true,
                  status: true,
                  expiresAt: true,
                  createdAt: true,
                  updatedAt: true,
                },
              })
            : [];

        if (aiAttempted) {
          await tx.aiUsageLog.create({
            data: {
              householdId: membership.householdId,
              userId,
              feature: 'RECOMMENDATION_PHRASING',
              model: this.config.groqModel,
              status: aiStatus,
              latencyMs: aiLatencyMs,
              promptTokens: aiPromptTokens,
              completionTokens: aiCompletionTokens,
              fallbackUsed: !aiSucceeded,
              requestId,
            },
          });
        }

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: userId,
          action: 'RECOMMENDATIONS_REFRESHED',
          entityType: 'recommendation',
          entityId: membership.householdId,
          requestId,
          metadata: { count: created.length, source, aiStatus },
        });

        return {
          recommendations: created,
          cacheHit: false,
          sourceMode: aiSucceeded ? ('AI_ASSISTED' as const) : ('RULES_ONLY' as const),
          sourceTag: aiSucceeded ? 'Disusun dengan Tirta AI' : 'Saran praktis (tanpa AI)',
          fallbackUsed: !aiSucceeded,
          retryAfterSeconds,
        };
      },
    );
  }
}
