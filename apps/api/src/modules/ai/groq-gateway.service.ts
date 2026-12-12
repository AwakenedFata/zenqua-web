import { Inject, Injectable } from '@nestjs/common';
import { type Logger } from 'pino';
import { APP_LOGGER } from '../../common/logging/logger.js';
import { API_CONFIG, type ApiConfig, isUsableGroqKey } from '../../config/env.schema.js';
import { type RuleRecommendationCandidate } from '../intelligence/engines/recommendations.engine.js';
import { AiResilienceService } from './ai-resilience.service.js';
import {
  parseAndValidateRecommendationPhrasing,
  parseAndValidateTirtaReply,
  RECOMMENDATION_PHRASING_JSON_SCHEMA,
  type RecommendationPhrasingPayload,
  TIRTA_CHAT_JSON_SCHEMA,
  type TirtaChatReplyPayload,
} from './ai-schemas.js';
import { type SanitizedAiHouseholdContext } from './pii-sanitizer.js';

export interface GroqCallOutcome<T> {
  ok: boolean;
  data: T | null;
  status:
    | 'SUCCESS'
    | 'DISABLED'
    | 'MISSING_API_KEY'
    | 'CIRCUIT_OPEN'
    | 'USER_RATE_LIMITED'
    | 'GLOBAL_BUDGET_EXCEEDED'
    | 'CONCURRENCY_LIMITED'
    | 'PROVIDER_RATE_LIMITED'
    | 'TIMEOUT'
    | 'PROVIDER_ERROR'
    | 'INVALID_OUTPUT';
  model: string;
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
  retryAfterSeconds: number | null;
  fallbackUsed: boolean;
}

interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface GroqApiResponseBody {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterHeader(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const TIRTA_SYSTEM_PROMPT = [
  'Anda adalah Tirta AI, asisten hemat air rumah tangga ZenQua yang ramah, jujur, dan ringkas dalam Bahasa Indonesia.',
  'ATURAN WAJIB:',
  '1. Gunakan HANYA angka ringkasan server yang diberikan di konteks JSON. Jangan menghitung ulang atau mengarang angka pemakaian, persentase penghematan (misal "hemat 30%"), atau nominal Rupiah.',
  '2. Anomali berarti "pemakaian tidak biasa (kemungkinan anomali)", BUKAN diagnosis pasti pipa bocor. Jangan pernah menulis "pipa bocor terdeteksi" atau "dipastikan bocor".',
  '3. Jangan mengklaim keberadaan sensor IoT otomatis; catatan berasal dari pencatatan meteran air.',
  '4. Jawab singkat (maksimal 2 paragraf ringkas), bahasa awam tanpa istilah teknis developer (tanpa RLS, JWT, API, endpoint, interval).',
  '5. Kembalikan objek JSON valid dengan tepat 3 properti wajib: "reply" (string), "suggestedActions" (array maks. 3 string), dan "disclaimer" (string satu kalimat penutup non-diagnostik). Jangan tinggalkan satu pun properti wajib.',
].join('\n');

const RECOMMENDATION_SYSTEM_PROMPT = [
  'Anda menyusun ulang daftar saran hemat air rumah tangga ZenQua ke Bahasa Indonesia yang ramah, ringkas, dan mudah dipahami masyarakat awam.',
  'ATURAN WAJIB:',
  '1. Pertahankan jumlah item dan indeks (0..N-1) persis seperti kandidat server.',
  '2. Jangan mengubah angka liter/hari dari server; jangan menambahkan klaim persentase penghematan, nominal Rupiah, merek produk, atau diagnosis pasti pipa bocor.',
  '3. Hindari istilah teknis developer.',
  '4. Kembalikan objek JSON valid berbentuk {"items":[{"index":0,"title":"...","summary":"...","actionSteps":["..."]}]} sesuai skema wajib.',
].join('\n');

@Injectable()
export class GroqGatewayService {
  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(AiResilienceService) private readonly resilience: AiResilienceService,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  private isReasoningModel(model: string): boolean {
    return model.startsWith('openai/gpt-oss-');
  }

  private async invokeGroqRaw(
    messages: ChatCompletionMessage[],
    jsonSchema: { name: string; strict: true; schema: Record<string, unknown> },
  ): Promise<{
    httpStatus: number;
    content: string | null;
    promptTokens: number | null;
    completionTokens: number | null;
    retryAfterSeconds: number | null;
    errorCode: string | null;
    timedOut: boolean;
    networkError: boolean;
  }> {
    const bodyPayload: Record<string, unknown> = {
      model: this.config.groqModel,
      messages,
      max_completion_tokens: this.config.aiMaxOutputTokens,
      temperature: 0.3,
      response_format: {
        type: 'json_schema',
        json_schema: jsonSchema,
      },
    };

    if (this.isReasoningModel(this.config.groqModel)) {
      bodyPayload.reasoning_effort = 'low';
    }

    let response: Response;
    try {
      response = await fetch(`${this.config.groqBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.groqApiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        redirect: 'error',
        signal: AbortSignal.timeout(this.config.aiTimeoutMs),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const timedOut = name === 'TimeoutError' || name === 'AbortError';
      return {
        httpStatus: 0,
        content: null,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds: null,
        errorCode: null,
        timedOut,
        networkError: !timedOut,
      };
    }

    this.resilience.recordProviderHeaders(response.headers);
    const retryAfterSeconds = parseRetryAfterHeader(response.headers.get('retry-after'));

    if (!response.ok) {
      let errorCode: string | null = null;
      if (response.status === 400) {
        try {
          const errBody = (await response.json()) as { error?: { code?: unknown } };
          if (typeof errBody?.error?.code === 'string') {
            errorCode = errBody.error.code.slice(0, 64);
          }
        } catch {
          errorCode = null;
        }
      } else {
        await response.body?.cancel().catch(() => undefined);
      }
      return {
        httpStatus: response.status,
        content: null,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds,
        errorCode,
        timedOut: false,
        networkError: false,
      };
    }

    try {
      const data = (await response.json()) as GroqApiResponseBody;
      const content = data.choices?.[0]?.message?.content ?? null;
      return {
        httpStatus: response.status,
        content,
        promptTokens:
          typeof data.usage?.prompt_tokens === 'number' ? data.usage.prompt_tokens : null,
        completionTokens:
          typeof data.usage?.completion_tokens === 'number' ? data.usage.completion_tokens : null,
        retryAfterSeconds,
        errorCode: null,
        timedOut: false,
        networkError: false,
      };
    } catch {
      return {
        httpStatus: response.status,
        content: null,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds,
        errorCode: null,
        timedOut: false,
        networkError: false,
      };
    }
  }

  private async runGuardedStructuredCall<T>(params: {
    userId: string;
    feature: 'TIRTA_CHAT' | 'RECOMMENDATION_PHRASING';
    requestId: string;
    messages: ChatCompletionMessage[];
    jsonSchema: { name: string; strict: true; schema: Record<string, unknown> };
    validate: (rawContent: string) => { ok: true; data: T } | { ok: false; reason: string };
  }): Promise<GroqCallOutcome<T>> {
    const startMs = Date.now();
    const model = this.config.groqModel;

    let lastHttpStatus: number | null = null;
    let lastErrorCode: string | null = null;

    const finalize = (outcome: GroqCallOutcome<T>): GroqCallOutcome<T> => {
      // Structured observability without logging secrets, prompts, or chat payloads (AGENTS.md §9 & §11)
      this.logger.info(
        {
          event: 'groq_ai_call',
          feature: params.feature,
          model: outcome.model,
          status: outcome.status,
          httpStatus: lastHttpStatus,
          errorCode: lastErrorCode,
          latencyMs: outcome.latencyMs,
          promptTokens: outcome.promptTokens,
          completionTokens: outcome.completionTokens,
          fallbackUsed: outcome.fallbackUsed,
          requestId: params.requestId,
        },
        'Groq AI gateway call finished',
      );
      return outcome;
    };

    if (!this.config.aiEnabled) {
      return finalize({
        ok: false,
        data: null,
        status: 'DISABLED',
        model,
        latencyMs: 0,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds: null,
        fallbackUsed: true,
      });
    }

    if (!isUsableGroqKey(this.config.groqApiKey)) {
      return finalize({
        ok: false,
        data: null,
        status: 'MISSING_API_KEY',
        model,
        latencyMs: 0,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds: null,
        fallbackUsed: true,
      });
    }

    const slot = this.resilience.tryAcquireSlot(params.userId);
    if (!slot.allowed) {
      return finalize({
        ok: false,
        data: null,
        status: slot.reason,
        model,
        latencyMs: Date.now() - startMs,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds: slot.retryAfterSeconds,
        fallbackUsed: true,
      });
    }

    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let sawTokens = false;

    try {
      let attemptMessages = params.messages;
      let correctionAttempted = false;
      let serverRetryAttempted = false;

      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await this.invokeGroqRaw(attemptMessages, params.jsonSchema);
        lastHttpStatus = res.httpStatus;
        lastErrorCode = res.errorCode;
        if (res.promptTokens !== null) {
          totalPromptTokens += res.promptTokens;
          sawTokens = true;
        }
        if (res.completionTokens !== null) {
          totalCompletionTokens += res.completionTokens;
          sawTokens = true;
        }

        if (res.timedOut) {
          this.resilience.recordProviderFailure();
          return finalize({
            ok: false,
            data: null,
            status: 'TIMEOUT',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: null,
            fallbackUsed: true,
          });
        }

        if (res.httpStatus === 429) {
          // Do not blindly retry on upstream rate limit; honor Retry-After & fall back immediately
          this.resilience.recordProviderFailure();
          return finalize({
            ok: false,
            data: null,
            status: 'PROVIDER_RATE_LIMITED',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: res.retryAfterSeconds ?? 30,
            fallbackUsed: true,
          });
        }

        if (res.networkError || res.httpStatus >= 500 || res.httpStatus === 0) {
          if (!serverRetryAttempted) {
            serverRetryAttempted = true;
            await sleep(250);
            continue;
          }
          this.resilience.recordProviderFailure();
          return finalize({
            ok: false,
            data: null,
            status: 'PROVIDER_ERROR',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: null,
            fallbackUsed: true,
          });
        }

        if (res.httpStatus === 400 && res.errorCode === 'json_validate_failed') {
          if (!correctionAttempted) {
            correctionAttempted = true;
            attemptMessages = [
              ...params.messages,
              {
                role: 'user',
                content:
                  'Keluaran sebelumnya gagal validasi skema JSON server (json_validate_failed). Pastikan SEMUA properti wajib pada skema JSON terisi lengkap (misal reply, suggestedActions, disclaimer) sebagai objek JSON valid.',
              },
            ];
            continue;
          }
          return finalize({
            ok: false,
            data: null,
            status: 'INVALID_OUTPUT',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: null,
            fallbackUsed: true,
          });
        }

        if (res.httpStatus !== 200) {
          this.resilience.recordProviderFailure();
          return finalize({
            ok: false,
            data: null,
            status: 'PROVIDER_ERROR',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: res.retryAfterSeconds,
            fallbackUsed: true,
          });
        }

        // Validate untrusted model JSON output; bounded single correction retry (AGENTS.md §9)
        const validated =
          res.content !== null
            ? params.validate(res.content)
            : ({ ok: false, reason: 'empty_content' } as const);

        if (validated.ok) {
          this.resilience.recordProviderSuccess();
          return finalize({
            ok: true,
            data: validated.data,
            status: 'SUCCESS',
            model,
            latencyMs: Date.now() - startMs,
            promptTokens: sawTokens ? totalPromptTokens : null,
            completionTokens: sawTokens ? totalCompletionTokens : null,
            retryAfterSeconds: null,
            fallbackUsed: false,
          });
        }

        if (!correctionAttempted) {
          correctionAttempted = true;
          attemptMessages = [
            ...params.messages,
            {
              role: 'user',
              content: `Keluaran sebelumnya ditolak (${validated.reason}). Perbaiki menjadi JSON valid sesuai skema tanpa klaim persentase/Rupiah atau diagnosis pasti pipa bocor.`,
            },
          ];
          continue;
        }

        return finalize({
          ok: false,
          data: null,
          status: 'INVALID_OUTPUT',
          model,
          latencyMs: Date.now() - startMs,
          promptTokens: sawTokens ? totalPromptTokens : null,
          completionTokens: sawTokens ? totalCompletionTokens : null,
          retryAfterSeconds: null,
          fallbackUsed: true,
        });
      }

      return finalize({
        ok: false,
        data: null,
        status: 'INVALID_OUTPUT',
        model,
        latencyMs: Date.now() - startMs,
        promptTokens: sawTokens ? totalPromptTokens : null,
        completionTokens: sawTokens ? totalCompletionTokens : null,
        retryAfterSeconds: null,
        fallbackUsed: true,
      });
    } finally {
      slot.release();
    }
  }

  async generateTirtaChatReply(params: {
    userId: string;
    requestId: string;
    context: SanitizedAiHouseholdContext;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    userMessage: string;
  }): Promise<GroqCallOutcome<TirtaChatReplyPayload>> {
    const trimmedHistory = params.history.slice(-this.config.aiHistoryWindowMessages);
    const messages: ChatCompletionMessage[] = [
      { role: 'system', content: TIRTA_SYSTEM_PROMPT },
      {
        role: 'system',
        content: `Konteks ringkasan rumah (non-PII, authoritative server facts): ${JSON.stringify(params.context)}`,
      },
      ...trimmedHistory,
      { role: 'user', content: params.userMessage },
    ];

    return this.runGuardedStructuredCall<TirtaChatReplyPayload>({
      userId: params.userId,
      feature: 'TIRTA_CHAT',
      requestId: params.requestId,
      messages,
      jsonSchema: TIRTA_CHAT_JSON_SCHEMA,
      validate: parseAndValidateTirtaReply,
    });
  }

  async phraseRecommendations(params: {
    userId: string;
    requestId: string;
    context: SanitizedAiHouseholdContext;
    candidates: RuleRecommendationCandidate[];
  }): Promise<GroqCallOutcome<RecommendationPhrasingPayload>> {
    if (params.candidates.length === 0) {
      return {
        ok: false,
        data: null,
        status: 'DISABLED',
        model: this.config.groqModel,
        latencyMs: 0,
        promptTokens: null,
        completionTokens: null,
        retryAfterSeconds: null,
        fallbackUsed: true,
      };
    }

    const compactCandidates = params.candidates.map((c, index) => ({
      index,
      title: c.title,
      summary: c.summary,
      actionSteps: c.actionSteps,
    }));

    const messages: ChatCompletionMessage[] = [
      { role: 'system', content: RECOMMENDATION_SYSTEM_PROMPT },
      {
        role: 'user',
        content: JSON.stringify({
          ringkasanRumah: {
            totalLiters: params.context.totalLiters,
            dailyAverageLiters: params.context.dailyAverageLiters,
            targetStatus: params.context.targetStatus,
            openAlertsCount: params.context.openAlertsCount,
          },
          kandidat: compactCandidates,
        }),
      },
    ];

    return this.runGuardedStructuredCall<RecommendationPhrasingPayload>({
      userId: params.userId,
      feature: 'RECOMMENDATION_PHRASING',
      requestId: params.requestId,
      messages,
      jsonSchema: RECOMMENDATION_PHRASING_JSON_SCHEMA,
      validate: (raw) => parseAndValidateRecommendationPhrasing(raw, params.candidates.length),
    });
  }
}
