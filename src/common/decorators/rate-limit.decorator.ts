import { Throttle } from '@nestjs/throttler';

/** Per-IP request limit for a route: at most `limit` requests per `minutes` minutes. */
export const RateLimit = (limit: number, minutes = 1) =>
  Throttle({ default: { limit, ttl: minutes * 60_000 } });
