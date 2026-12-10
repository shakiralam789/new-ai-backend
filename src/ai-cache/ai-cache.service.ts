import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { createHash } from 'crypto';

export interface CacheOptions {
  ttlSeconds?: number;
  tags?: string[];
  lockWaitMs?: number;
  lockTtlSeconds?: number;
  onHit?: (latencyMs: number) => void;
  onMiss?: (aiDurationMs: number, result: any) => void;
}

export interface AiCacheMetrics {
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  dedupedRequests: number;
  hitRatePercent: number;
  estimatedCostSavedUsd: number;
  estimatedTokensSaved: number;
  avgCacheLatencyMs: number;
  avgAiLatencyMs: number;
}

@Injectable()
export class AiCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(AiCacheService.name);
  private redis: Redis | null = null;
  private readonly defaultTtl = 86400 * 7; // 7 days default
  private isConnected = false;

  // In-process single-flight coalescing fallback and fast-path
  private inFlightMap = new Map<string, Promise<any>>();

  constructor(private readonly config: ConfigService) {
    this.initRedis();
  }

  private initRedis() {
    const redisUrl =
      this.config.get<string>('REDIS_URL') || 'redis://localhost:6380';

    try {
      this.redis = new (Redis as any)(redisUrl, {
        // Keep retrying forever with backoff (max 30 s). Returning null here would stop
        // reconnecting for good, leaving the app uncached until the next restart.
        retryStrategy: (times: number) => {
          if (times === 5) {
            this.logger.warn(`Redis still unreachable; AI cache disabled until it reconnects (retrying in the background).`);
          }
          return Math.min(times * 500, 30_000);
        },
        // Fail fast while disconnected instead of queueing commands behind the reconnect.
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        enableReadyCheck: true,
        lazyConnect: false,
      });

      this.redis?.on('ready', () => {
        this.isConnected = true;
        this.logger.log(`⚡ Redis connected for AI Shared Cache & Locks (${redisUrl})`);
      });

      this.redis?.on('close', () => {
        this.isConnected = false;
      });

      this.redis?.on('error', (err: any) => {
        this.isConnected = false;
        this.logger.warn(`Redis connection error: ${err.message}. Operating in fallback mode.`);
      });
    } catch (err: any) {
      this.logger.error(`Failed to initialize Redis client: ${err.message}`);
    }
  }

  onModuleDestroy() {
    if (this.redis) {
      this.redis.disconnect();
    }
  }

  /**
   * Generates a deterministic, collision-resistant cache key.
   * Format: ai:cache:<operation>:<model>:<version>:<sha256(canonicalPayload)>
   */
  generateKey(
    operation: string,
    params: {
      model?: string;
      version?: string;
      targetLang?: string;
      sourceContent: any;
    },
  ): string {
    const normalizedInput = this.canonicalize(params.sourceContent);
    const hash = createHash('sha256').update(normalizedInput).digest('hex').slice(0, 32);
    const model = params.model || 'gemini';
    const version = params.version || 'v1';
    const lang = params.targetLang ? `:${params.targetLang}` : '';

    return `ai:cache:${operation}${lang}:${model}:${version}:${hash}`;
  }

  /**
   * Canonicalizes payload to ensure deterministic JSON hashing across object key variations and whitespace.
   */
  private canonicalize(val: any): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') return val.trim().replace(/\s+/g, ' ');
    if (typeof val !== 'object') return String(val);

    if (Array.isArray(val)) {
      return `[${val.map((item) => this.canonicalize(item)).join(',')}]`;
    }

    const sortedKeys = Object.keys(val).sort();
    const parts = sortedKeys.map(
      (key) => `"${key}":${this.canonicalize(val[key])}`,
    );
    return `{${parts.join(',')}}`;
  }

  /**
   * Core Single-Flight & Distributed Caching Wrapper:
   * 1. Check L1 Redis cache. If hit, return immediately.
   * 2. If miss, acquire a distributed coalescing lock (NX).
   * 3. If another request holds the lock, wait for it to finish and consume its result.
   * 4. If lock acquired, execute loader(), validate result, cache in Redis, and release lock.
   */
  async getOrSet<T>(
    key: string,
    loader: () => Promise<T | null>,
    options: CacheOptions = {},
  ): Promise<T | null> {
    const startTime = Date.now();
    const ttl = options.ttlSeconds || this.defaultTtl;

    // 1. Try to read from Redis
    if (this.isConnected && this.redis) {
      try {
        const cachedRaw = await this.redis.get(key);
        if (cachedRaw) {
          const latency = Date.now() - startTime;
          await this.recordHit(key, latency);
          this.notifyHit(options, latency);
          try {
            return JSON.parse(cachedRaw) as T;
          } catch {
            return cachedRaw as unknown as T;
          }
        }
      } catch (err: any) {
        this.logger.warn(`Redis get error on key ${key}: ${err.message}`);
      }
    }

    // 2. Local process-level single-flight check
    if (this.inFlightMap.has(key)) {
      await this.recordDedup(key);
      this.logger.debug(`[Deduplication] In-flight promise joined for key: ${key}`);
      const joined = (await this.inFlightMap.get(key)) as T | null;
      if (joined !== null && joined !== undefined) this.notifyHit(options, Date.now() - startTime);
      return joined;
    }

    // 3. Distributed Redis Locking & Request Coalescing
    const lockKey = `ai:lock:${key}`;
    const lockToken = Math.random().toString(36).substring(2);
    // The lock must outlive a slow AI call (several models may be tried in turn), and
    // waiters wait about as long, so they rarely give up and call the AI themselves.
    const lockWaitMs = options.lockWaitMs || 60_000;
    const lockTtlSeconds = options.lockTtlSeconds || 120;

    const executeAndCache = async (): Promise<T | null> => {
      let isLeader = false;

      if (this.isConnected && this.redis) {
        // Attempt distributed lock with NX
        const acquired = await this.redis.set(
          lockKey,
          lockToken,
          'EX',
          lockTtlSeconds,
          'NX',
        );

        if (!acquired) {
          // Another worker/server is generating the result. Wait and poll cache.
          await this.recordDedup(key);
          this.logger.log(`[Deduplication] Waiting for peer to generate cached result for: ${key}`);
          const pollIntervalMs = 250;
          const maxAttempts = Math.ceil(lockWaitMs / pollIntervalMs);

          for (let i = 0; i < maxAttempts; i++) {
            await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
            try {
              const res = await this.redis.get(key);
              if (res) {
                const latency = Date.now() - startTime;
                await this.recordHit(key, latency);
                this.notifyHit(options, latency);
                try {
                  return JSON.parse(res) as T;
                } catch {
                  return res as unknown as T;
                }
              }
              // If lock disappeared without result, attempt to take over leadership
              const lockStillHeld = await this.redis.exists(lockKey);
              if (!lockStillHeld) {
                const retryAcquire = await this.redis.set(
                  lockKey,
                  lockToken,
                  'EX',
                  lockTtlSeconds,
                  'NX',
                );
                if (retryAcquire) {
                  isLeader = true;
                  break;
                }
              }
            } catch (err: any) {
              this.logger.warn(`Error during lock wait polling: ${err.message}`);
            }
          }
        } else {
          isLeader = true;
        }
      } else {
        isLeader = true;
      }

      // If leader, execute AI loader
      try {
        const aiStartTime = Date.now();
        const result = await loader();
        const aiDuration = Date.now() - aiStartTime;

        if (result !== null && result !== undefined) {
          // Validate before caching (never cache empty or error states)
          const serialized = typeof result === 'string' ? result : JSON.stringify(result);

          if (this.isConnected && this.redis) {
            await this.redis.set(key, serialized, 'EX', ttl);
            // Optionally record tag sets for grouped cache invalidation
            if (options.tags && options.tags.length > 0) {
              for (const tag of options.tags) {
                await this.redis.sadd(`ai:tag:${tag}`, key);
                await this.redis.expire(`ai:tag:${tag}`, ttl);
              }
            }
          }
          await this.recordMiss(key, aiDuration, serialized.length);
          if (options.onMiss) {
            try {
              options.onMiss(aiDuration, result);
            } catch {}
          }
          return result;
        }

        return null;
      } finally {
        // Release distributed lock safely using Lua script
        if (isLeader && this.isConnected && this.redis) {
          const releaseLua = `
            if redis.call("get", KEYS[1]) == ARGV[1] then
              return redis.call("del", KEYS[1])
            else
              return 0
            end
          `;
          try {
            await this.redis.eval(releaseLua, 1, lockKey, lockToken);
          } catch (err: any) {
            this.logger.warn(`Failed to release lock ${lockKey}: ${err.message}`);
          }
        }
      }
    };

    const promise = executeAndCache().finally(() => {
      this.inFlightMap.delete(key);
    });

    this.inFlightMap.set(key, promise);
    return promise;
  }

  private notifyHit(options: CacheOptions, latencyMs: number) {
    if (!options.onHit) return;
    try {
      options.onHit(latencyMs);
    } catch {
      // usage logging must never break the request
    }
  }

  /**
   * Invalidate specific keys or all keys matching a given tag.
   */
  async invalidateTag(tag: string): Promise<number> {
    if (!this.isConnected || !this.redis) return 0;
    try {
      const tagKey = `ai:tag:${tag}`;
      const keys = await this.redis.smembers(tagKey);
      if (keys.length > 0) {
        await this.redis.del(...keys);
        await this.redis.del(tagKey);
        this.logger.log(`Invalidated ${keys.length} cached items for tag: ${tag}`);
        return keys.length;
      }
      return 0;
    } catch (err: any) {
      this.logger.warn(`Failed to invalidate tag ${tag}: ${err.message}`);
      return 0;
    }
  }

  /**
   * Delete specific key directly.
   */
  async delete(key: string): Promise<void> {
    if (this.isConnected && this.redis) {
      await this.redis.del(key);
    }
  }

  // ─── Monitoring, Metrics & Cost Tracking ─────────────────────────────────

  private async recordHit(key: string, latencyMs: number) {
    if (!this.isConnected || !this.redis) return;
    try {
      const pipeline = this.redis.pipeline();
      pipeline.incr('ai:metrics:total_requests');
      pipeline.incr('ai:metrics:cache_hits');
      pipeline.incrby('ai:metrics:cache_latency_total', Math.round(latencyMs));
      pipeline.incr('ai:metrics:cache_latency_count');
      await pipeline.exec();
    } catch {
      // Non-blocking metrics recording
    }
  }

  private async recordMiss(key: string, aiDurationMs: number, payloadLength: number) {
    if (!this.isConnected || !this.redis) return;
    try {
      const pipeline = this.redis.pipeline();
      pipeline.incr('ai:metrics:total_requests');
      pipeline.incr('ai:metrics:cache_misses');
      pipeline.incrby('ai:metrics:ai_latency_total', Math.round(aiDurationMs));
      pipeline.incr('ai:metrics:ai_latency_count');
      await pipeline.exec();
    } catch {
      // Non-blocking metrics recording
    }
  }

  private async recordDedup(key: string) {
    if (!this.isConnected || !this.redis) return;
    try {
      const pipeline = this.redis.pipeline();
      pipeline.incr('ai:metrics:deduped_requests');
      await pipeline.exec();
    } catch {
      // Non-blocking metrics recording
    }
  }

  /**
   * Retrieve aggregate performance, hit rates, and estimated cost savings.
   */
  async getMetrics(): Promise<AiCacheMetrics> {
    if (!this.isConnected || !this.redis) {
      return {
        totalRequests: 0,
        cacheHits: 0,
        cacheMisses: 0,
        dedupedRequests: 0,
        hitRatePercent: 0,
        estimatedCostSavedUsd: 0,
        estimatedTokensSaved: 0,
        avgCacheLatencyMs: 0,
        avgAiLatencyMs: 0,
      };
    }

    try {
      const [
        totalRequests,
        cacheHits,
        cacheMisses,
        deduped,
        costSaved,
        tokensSaved,
        cacheLatencyTot,
        cacheLatencyCnt,
        aiLatencyTot,
        aiLatencyCnt,
      ] = await Promise.all([
        this.redis.get('ai:metrics:total_requests'),
        this.redis.get('ai:metrics:cache_hits'),
        this.redis.get('ai:metrics:cache_misses'),
        this.redis.get('ai:metrics:deduped_requests'),
        this.redis.get('ai:metrics:cost_saved_usd'),
        this.redis.get('ai:metrics:tokens_saved'),
        this.redis.get('ai:metrics:cache_latency_total'),
        this.redis.get('ai:metrics:cache_latency_count'),
        this.redis.get('ai:metrics:ai_latency_total'),
        this.redis.get('ai:metrics:ai_latency_count'),
      ]);

      const total = parseInt(totalRequests || '0', 10);
      const hits = parseInt(cacheHits || '0', 10);
      const misses = parseInt(cacheMisses || '0', 10);
      const dedupedCount = parseInt(deduped || '0', 10);
      const cTot = parseInt(cacheLatencyTot || '0', 10);
      const cCnt = parseInt(cacheLatencyCnt || '0', 10);
      const aiTot = parseInt(aiLatencyTot || '0', 10);
      const aiCnt = parseInt(aiLatencyCnt || '0', 10);

      const hitRate = total > 0 ? (hits / total) * 100 : 0;
      const avgCacheLat = cCnt > 0 ? cTot / cCnt : 0;
      const avgAiLat = aiCnt > 0 ? aiTot / aiCnt : 0;

      return {
        totalRequests: total,
        cacheHits: hits,
        cacheMisses: misses,
        dedupedRequests: dedupedCount,
        hitRatePercent: parseFloat(hitRate.toFixed(2)),
        estimatedCostSavedUsd: parseFloat(costSaved || '0'),
        estimatedTokensSaved: parseInt(tokensSaved || '0', 10),
        avgCacheLatencyMs: Math.round(avgCacheLat),
        avgAiLatencyMs: Math.round(avgAiLat),
      };
    } catch (err: any) {
      this.logger.error(`Failed to retrieve metrics: ${err.message}`);
      return {
        totalRequests: 0,
        cacheHits: 0,
        cacheMisses: 0,
        dedupedRequests: 0,
        hitRatePercent: 0,
        estimatedCostSavedUsd: 0,
        estimatedTokensSaved: 0,
        avgCacheLatencyMs: 0,
        avgAiLatencyMs: 0,
      };
    }
  }

  /**
   * Reset metrics for testing or new benchmark window.
   */
  async resetMetrics(): Promise<void> {
    if (this.isConnected && this.redis) {
      // Delete the known counters directly; KEYS scans the whole keyspace and blocks Redis.
      await this.redis.del(
        'ai:metrics:total_requests',
        'ai:metrics:cache_hits',
        'ai:metrics:cache_misses',
        'ai:metrics:deduped_requests',
        'ai:metrics:cost_saved_usd',
        'ai:metrics:tokens_saved',
        'ai:metrics:cache_latency_total',
        'ai:metrics:cache_latency_count',
        'ai:metrics:ai_latency_total',
        'ai:metrics:ai_latency_count',
      );
    }
  }
}
