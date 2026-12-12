import { z } from 'zod';

/**
 * Forbidden phrases that violate ZenQua honesty & non-diagnostic guarantees (AGENTS.md §8 & §9):
 * - Guaranteed leak diagnosis
 * - Fabricated Rupiah/cost savings or vendor/sensor claims
 */
const FORBIDDEN_OUTPUT_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bpipa bocor terdeteksi\b/i, reason: 'definitive_leak_diagnosis' },
  {
    pattern: /(?<!bukan\s+)(?<!tidak\s+)\bdipastikan (?:ada )?(?:pipa )?bocor\b/i,
    reason: 'definitive_leak_diagnosis',
  },
  {
    pattern: /(?<!bukan\s+)(?<!diagnosis\s+)\bpasti (?:ada )?kebocoran\b/i,
    reason: 'definitive_leak_diagnosis',
  },
  { pattern: /\brp\.?\s*\d/i, reason: 'fabricated_rupiah_cost' },
  { pattern: /\bhemat\s+\d+\s*%/i, reason: 'fabricated_savings_percent' },
  { pattern: /\bsensor iot (?:kami |zenqua )?mendeteksi\b/i, reason: 'fabricated_iot_sensor' },
  { pattern: /\bpipe leak detected\b/i, reason: 'definitive_leak_diagnosis' },
  { pattern: /\bconfirmed (?:pipe )?leak\b/i, reason: 'definitive_leak_diagnosis' },
  { pattern: /\bsave\s+\d+\s*%/i, reason: 'fabricated_savings_percent' },
  { pattern: /\b(?:idr|usd)\s*\d/i, reason: 'fabricated_currency_cost' },
];

export const tirtaChatReplySchema = z.object({
  reply: z.string().trim().min(10).max(1600),
  suggestedActions: z.array(z.string().trim().min(3).max(200)).max(3),
  disclaimer: z.string().trim().min(5).max(260),
});

export type TirtaChatReplyPayload = z.infer<typeof tirtaChatReplySchema>;

export const TIRTA_CHAT_JSON_SCHEMA = {
  name: 'tirta_ai_chat_reply',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      reply: {
        type: 'string',
        description:
          'Jawaban ringkas, ramah, dan jelas dalam Bahasa Indonesia berdasarkan angka ringkasan server saja.',
      },
      suggestedActions: {
        type: 'array',
        items: { type: 'string' },
        description: 'Maksimal 3 langkah praktis hemat air atau pemeriksaan awal.',
      },
      disclaimer: {
        type: 'string',
        description:
          'Satu kalimat penutup untuk pengguna (bukan meta-instruksi), misalnya: "Panduan awal berdasarkan catatan meteran Anda, bukan diagnosis pasti kebocoran."',
      },
    },
    required: ['reply', 'suggestedActions', 'disclaimer'],
    additionalProperties: false,
  },
} as const;

export const recommendationPhrasingSchema = z.object({
  items: z
    .array(
      z.object({
        index: z.number().int().min(0).max(9),
        title: z.string().trim().min(5).max(140),
        summary: z.string().trim().min(12).max(420),
        actionSteps: z.array(z.string().trim().min(5).max(220)).min(1).max(3),
      }),
    )
    .min(1)
    .max(5),
});

export type RecommendationPhrasingPayload = z.infer<typeof recommendationPhrasingSchema>;

export const RECOMMENDATION_PHRASING_JSON_SCHEMA = {
  name: 'zenqua_recommendation_phrasing',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            index: { type: 'integer' },
            title: { type: 'string' },
            summary: { type: 'string' },
            actionSteps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['index', 'title', 'summary', 'actionSteps'],
          additionalProperties: false,
        },
      },
    },
    required: ['items'],
    additionalProperties: false,
  },
} as const;

export function findForbiddenClaimViolation(text: string): string | null {
  for (const rule of FORBIDDEN_OUTPUT_PATTERNS) {
    if (rule.pattern.test(text)) {
      return rule.reason;
    }
  }
  return null;
}

export function extractJsonObjectFromText(raw: string): unknown {
  const trimmed = raw.trim();
  // Strip optional markdown code fences if a non-strict model wraps JSON
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenceMatch?.[1] ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export function parseAndValidateTirtaReply(
  rawText: string,
): { ok: true; data: TirtaChatReplyPayload } | { ok: false; reason: string } {
  let parsedJson: unknown;
  try {
    parsedJson = extractJsonObjectFromText(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  const parsed = tirtaChatReplySchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { ok: false, reason: 'schema_validation_failed' };
  }

  const combined = [
    parsed.data.reply,
    ...parsed.data.suggestedActions,
    parsed.data.disclaimer,
  ].join(' ');
  const violation = findForbiddenClaimViolation(combined);
  if (violation) {
    return { ok: false, reason: `guardrail_violation:${violation}` };
  }

  return { ok: true, data: parsed.data };
}

export function parseAndValidateRecommendationPhrasing(
  rawText: string,
  expectedCount: number,
): { ok: true; data: RecommendationPhrasingPayload } | { ok: false; reason: string } {
  let parsedJson: unknown;
  try {
    parsedJson = extractJsonObjectFromText(rawText);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  const parsed = recommendationPhrasingSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return { ok: false, reason: 'schema_validation_failed' };
  }

  if (parsed.data.items.length !== expectedCount) {
    return { ok: false, reason: 'item_count_mismatch' };
  }

  const seenIndices = new Set<number>();
  for (const item of parsed.data.items) {
    if (item.index < 0 || item.index >= expectedCount || seenIndices.has(item.index)) {
      return { ok: false, reason: 'invalid_item_index' };
    }
    seenIndices.add(item.index);
    const combined = [item.title, item.summary, ...item.actionSteps].join(' ');
    const violation = findForbiddenClaimViolation(combined);
    if (violation) {
      return { ok: false, reason: `guardrail_violation:${violation}` };
    }
  }

  return { ok: true, data: parsed.data };
}
