import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_TRACKED_BUCKETS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;

/**
 * Deterministic per-user/route sliding-window rate limiter for sensitive endpoints
 * (CSV exports, invitation acceptance, recommendation refreshes, and chat endpoints).
 * Enforces per-bucket expiry and a hard map ceiling so memory stays strictly bounded.
 */
@Injectable()
export class EndpointRateLimitService {
  private readonly buckets = new Map<string, BucketEntry>();
  private lastSweepAt = 0;

  assertWithinLimit(key: string, maxRequests: number, windowMs: number): void {
    const now = Date.now();
    const cutoff = now - windowMs;
    const entry = this.buckets.get(key) ?? { timestamps: [], expiresAt: now + windowMs };
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= maxRequests) {
      const oldestMs = entry.timestamps[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - now) / 1000));
      throw new HttpException(
        {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Too many requests for this operation. Retry after ${retryAfterSeconds} seconds.`,
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.timestamps.push(now);
    entry.expiresAt = now + windowMs;
    // Refresh insertion order so oldest keys can be evicted cleanly if cap is reached
    this.buckets.delete(key);
    this.buckets.set(key, entry);

    if (now - this.lastSweepAt >= SWEEP_INTERVAL_MS || this.buckets.size > MAX_TRACKED_BUCKETS) {
      this.sweepExpired(now);
    }

    while (this.buckets.size > MAX_TRACKED_BUCKETS) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  private sweepExpired(now: number): void {
    this.lastSweepAt = now;
    for (const [bucketKey, bucketVal] of this.buckets.entries()) {
      if (bucketVal.expiresAt <= now) {
        this.buckets.delete(bucketKey);
      }
    }
  }
}
