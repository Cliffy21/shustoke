import { ExecutionContext, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { AdminApiKeyGuard } from "./security.guard";

function mockContext(authorization?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization } }),
    }),
  } as unknown as ExecutionContext;
}

describe("AdminApiKeyGuard", () => {
  const originalToken = process.env.ADMIN_API_TOKEN;
  const guard = new AdminApiKeyGuard();
  const validToken = "local-test-token-with-at-least-32-characters";

  afterEach(() => {
    if (originalToken === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = originalToken;
  });

  it("fails closed when no strong token is configured", () => {
    delete process.env.ADMIN_API_TOKEN;

    expect(() => guard.canActivate(mockContext(`Bearer ${validToken}`))).toThrow(ServiceUnavailableException);
  });

  it("requires the configured bearer token", () => {
    process.env.ADMIN_API_TOKEN = validToken;

    expect(() => guard.canActivate(mockContext())).toThrow(UnauthorizedException);
    expect(guard.canActivate(mockContext(`Bearer ${validToken}`))).toBe(true);
  });

  it("rejects invalid bearer tokens", () => {
    process.env.ADMIN_API_TOKEN = validToken;

    expect(() => guard.canActivate(mockContext("Bearer incorrect-token"))).toThrow(UnauthorizedException);
  });
});
