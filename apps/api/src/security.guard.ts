import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";

type RequestWithIp = {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
};

@Injectable()
export class ApiRateLimitGuard implements CanActivate {
  private readonly requests = new Map<string, { count: number; resetAt: number }>();
  private readonly windowMs = 60_000;
  private readonly limit = 120;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithIp>();
    const key = request.ip ?? "unknown";
    const now = Date.now();
    const current = this.requests.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + this.windowMs } : current;
    bucket.count += 1;
    this.requests.set(key, bucket);

    if (this.requests.size > 10_000) {
      for (const [ip, entry] of this.requests) if (entry.resetAt <= now) this.requests.delete(ip);
    }
    if (bucket.count > this.limit) throw new HttpException("Too many requests; try again shortly", HttpStatus.TOO_MANY_REQUESTS);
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