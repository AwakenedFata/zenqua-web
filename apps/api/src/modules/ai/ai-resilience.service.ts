import { Inject, Injectable } from '@nestjs/common';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface ProviderRateLimitSnapshot {
  limitRequests: number | null;
  remainingRequests: number | null;
  limitTokens: number | null;
  remainingTokens: number | null;
  observedAt: string;
}

const MAX_TRACKED_USERS = 10_000;
const USER_SWEEP_INTERVAL_MS = 5 * 60_000;

@Injectable()
export class AiResilienceService {
  private activeRequests = 0;
  private consecutiveFailures = 0;
  private circuitOpenedUntil = 0;
  private globalDayKey = this.utcDayKey(Date.now());
  private globalDailyUsed = 0;
  private readonly userHourlyHits = new Map<string, number[]>();
  private readonly householdInFlight = new Map<string, number>();
  private lastUserSweepAt = 0;
  private lastProviderLimits: ProviderRateLimitSnapshot | null = null;

  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {}

  private utcDayKey(nowMs: number): string {
    return new Date(nowMs).toISOString().slice(0, 10);
  }

  private rollDayIfNeeded(nowMs: number): void {
    const today = this.utcDayKey(nowMs);
    if (today !== this.globalDayKey) {
      this.globalDayKey = today;
      this.globalDailyUsed = 0;
    }
  }

  getCircuitState(nowMs = Date.now()): CircuitState {
    if (this.circuitOpenedUntil === 0) return 'CLOSED';
    if (nowMs < this.circuitOpenedUntil) return 'OPEN';
    return 'HALF_OPEN';
  }

  getCircuitRetryAfterSeconds(nowMs = Date.now()): number {
    if (nowMs >= this.circuitOpenedUntil) return 0;
    return Math.max(1, Math.ceil((this.circuitOpenedUntil - nowMs) / 1000));
  }

  getUserHourlyStatus(
    userId: string,
    nowMs = Date.now(),
  ): { used: number; limit: number; remaining: number; retryAfterSeconds: number } {
    const windowMs = 60 * 60_000;
    const cutoff = nowMs - windowMs;
    const prev = (this.userHourlyHits.get(userId) ?? []).filter((ts) => ts > cutoff);
    if (prev.length > 0) {
      this.userHourlyHits.set(userId, prev);
    } else {
      this.userHourlyHits.delete(userId);
    }
    const limit = this.config.aiUserRateLimitPerHour;
    const remaining = Math.max(0, limit - prev.length);
    const oldest = prev[0];
    const retryAfterSeconds =
      prev.length >= limit && oldest !== undefined
        ? Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000))
        : 0;
    return { used: prev.length, limit, remaining, retryAfterSeconds };
  }

  getGlobalDailyStatus(nowMs = Date.now()): { used: number; limit: number; remaining: number } {
    this.rollDayIfNeeded(nowMs);
    const limit = this.config.aiDailyBudgetRequests;
    return {
      used: this.globalDailyUsed,
      limit,
      remaining: Math.max(0, limit - this.globalDailyUsed),
    };
  }

  getActiveConcurrency(): number {
    return this.activeRequests;
  }

  getLastProviderRateLimits(): ProviderRateLimitSnapshot | null {
    return this.lastProviderLimits;
  }

  recordProviderHeaders(headers: Headers, nowMs = Date.now()): void {
    const parseOptInt = (v: string | null): number | null => {
      if (!v) return null;
      const n = Number.parseInt(v, 10);
      return Number.isFinite(n) ? n : null;
    };
    const limitRequests = parseOptInt(headers.get('x-ratelimit-limit-requests'));
    const remainingRequests = parseOptInt(headers.get('x-ratelimit-remaining-requests'));
    const limitTokens = parseOptInt(headers.get('x-ratelimit-limit-tokens'));
    const remainingTokens = parseOptInt(headers.get('x-ratelimit-remaining-tokens'));

    if (
      limitRequests !== null ||
      remainingRequests !== null ||
      limitTokens !== null ||
      remainingTokens !== null
    ) {
      this.lastProviderLimits = {
        limitRequests,
        remainingRequests,
        limitTokens,
        remainingTokens,
        observedAt: new Date(nowMs).toISOString(),
      };
    }
  }

  /**
   * Atomically reserves an in-flight household AI slot against the persisted daily count
   * so concurrent requests for the same household cannot bypass aiHouseholdDailyBudget.
   */
  tryReserveHouseholdDaily(
    householdId: string,
    persistedDailyUsed: number,
  ): { allowed: true; release: () => void } | { allowed: false } {
    const inFlight = this.householdInFlight.get(householdId) ?? 0;
    if (persistedDailyUsed + inFlight >= this.config.aiHouseholdDailyBudget) {
      return { allowed: false };
    }
    this.householdInFlight.set(householdId, inFlight + 1);
    let released = false;
    return {
      allowed: true,
      release: () => {
        if (released) return;
        released = true;
        const cur = this.householdInFlight.get(householdId) ?? 0;
        if (cur <= 1) {
          this.householdInFlight.delete(householdId);
        } else {
          this.householdInFlight.set(householdId, cur - 1);
        }
      },
    };
  }

  private sweepExpiredUsers(nowMs: number): void {
    this.lastUserSweepAt = nowMs;
    const cutoff = nowMs - 60 * 60_000;
    for (const [uid, timestamps] of this.userHourlyHits.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.userHourlyHits.delete(uid);
      } else {
        this.userHourlyHits.set(uid, fresh);
      }
    }
    while (this.userHourlyHits.size > MAX_TRACKED_USERS) {
      const oldestKey = this.userHourlyHits.keys().next().value;
      if (oldestKey === undefined) break;
      this.userHourlyHits.delete(oldestKey);
    }
  }

  /**
   * Attempts to reserve a slot across circuit breaker, user hourly rate limit,
   * global daily budget, and concurrency cap. Returns a release function on success.
   */
  tryAcquireSlot(
    userId: string,
    nowMs = Date.now(),
  ):
    | { allowed: true; release: () => void }
    | {
        allowed: false;
        reason:
          'CIRCUIT_OPEN' | 'USER_RATE_LIMITED' | 'GLOBAL_BUDGET_EXCEEDED' | 'CONCURRENCY_LIMITED';
        retryAfterSeconds: number;
      } {
    this.rollDayIfNeeded(nowMs);
    if (
      nowMs - this.lastUserSweepAt >= USER_SWEEP_INTERVAL_MS ||
      this.userHourlyHits.size > MAX_TRACKED_USERS
    ) {
      this.sweepExpiredUsers(nowMs);
    }

    if (this.getCircuitState(nowMs) === 'OPEN') {
      return {
        allowed: false,
        reason: 'CIRCUIT_OPEN',
        retryAfterSeconds: this.getCircuitRetryAfterSeconds(nowMs),
      };
    }

    const userStatus = this.getUserHourlyStatus(userId, nowMs);
    if (userStatus.used >= userStatus.limit) {
      return {
        allowed: false,
        reason: 'USER_RATE_LIMITED',
        retryAfterSeconds: userStatus.retryAfterSeconds,
      };
    }

    if (this.globalDailyUsed >= this.config.aiDailyBudgetRequests) {
      return {
        allowed: false,
        reason: 'GLOBAL_BUDGET_EXCEEDED',
        retryAfterSeconds: 3600,
      };
    }

    if (this.activeRequests >= this.config.aiMaxConcurrentRequests) {
      return {
        allowed: false,
        reason: 'CONCURRENCY_LIMITED',
        retryAfterSeconds: 5,
      };
    }

    // Reserve all slots atomically
    this.activeRequests += 1;
    this.globalDailyUsed += 1;
    const hits = this.userHourlyHits.get(userId) ?? [];
    hits.push(nowMs);
    this.userHourlyHits.delete(userId);
    this.userHourlyHits.set(userId, hits);

    let released = false;
    return {
      allowed: true,
      release: () => {
        if (!released) {
          released = true;
          this.activeRequests = Math.max(0, this.activeRequests - 1);
        }
      },
    };
  }

  recordProviderSuccess(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenedUntil = 0;
  }

  recordProviderFailure(nowMs = Date.now()): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.config.aiCircuitBreakerThreshold) {
      this.circuitOpenedUntil = nowMs + this.config.aiCircuitBreakerCooldownMs;
    }
  }

  reset(): void {
    this.activeRequests = 0;
    this.consecutiveFailures = 0;
    this.circuitOpenedUntil = 0;
    this.globalDayKey = this.utcDayKey(Date.now());
    this.globalDailyUsed = 0;
    this.userHourlyHits.clear();
    this.householdInFlight.clear();
    this.lastUserSweepAt = 0;
    this.lastProviderLimits = null;
  }
}
