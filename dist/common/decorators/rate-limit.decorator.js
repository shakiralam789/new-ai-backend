import { Throttle } from '@nestjs/throttler';
export const RateLimit = (limit, minutes = 1) => Throttle({ default: { limit, ttl: minutes * 60_000 } });
//# sourceMappingURL=rate-limit.decorator.js.map