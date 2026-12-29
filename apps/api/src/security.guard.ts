import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import Redis from "ioredis";

type RequestWithIp = {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
};

@Injectable()
export class RedisRateLimitService {
  private readonly client: Redis | null;
  private readonly localBuckets = new Map<string, { count: number; resetAt: number }>();

  constructor() {
    this.client = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 }) : null;
  }

  async increment(ip: string, windowSeconds = 60): Promise<{ count: number; retryAfterSeconds: number }> {
    if (!this.client) {
      if (process.env.NODE_ENV === "production") {
        throw new ServiceUnavailableException("REDIS_URL must be configured for distributed rate limiting");
      }
      const now = Date.now();
      const current = this.localBuckets.get(ip);
      const bucket = !current || current.resetAt <= now
        ? { count: 0, resetAt: now + windowSeconds * 1000 }
        : current;
      bucket.count += 1;
      this.localBuckets.set(ip, bucket);
      return { count: bucket.count, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
    }
    if (this.client.status === "wait") await this.client.connect();
    const key = `rate-limit:${ip}`;
    const count = await this.client.incr(key);
    if (count === 1) await this.client.expire(key, windowSeconds);
    const ttl = await this.client.ttl(key);
    return { count, retryAfterSeconds: ttl > 0 ? ttl : windowSeconds };
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.quit();
  }
}

@Injectable()
export class ApiRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimit: RedisRateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithIp>();
    const key = request.ip ?? "unknown";
    const result = await this.rateLimit.increment(key);

    if (result.count > 120) {
      throw new HttpException("Too many requests; try again shortly", HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}

@Injectable()
export class AdminApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const configuredToken = process.env.ADMIN_API_TOKEN;
    if (!configuredToken || configuredToken.length < 32) {
      throw new ServiceUnavailableException("Admin API is disabled until a 32-character ADMIN_API_TOKEN is configured");
    }

    const request = context.switchToHttp().getRequest<RequestWithIp>();
    const authorization = request.headers.authorization;
    const suppliedToken = typeof authorization === "string" ? /^Bearer ([^\s]+)$/.exec(authorization)?.[1] : undefined;
    if (!suppliedToken) throw new UnauthorizedException("A valid bearer token is required");

    const expected = Buffer.from(configuredToken);
    const supplied = Buffer.from(suppliedToken);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      throw new UnauthorizedException("A valid bearer token is required");
    }
    return true;
  }
}