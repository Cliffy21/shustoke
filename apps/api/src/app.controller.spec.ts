import { AppController } from "./app.controller";
import { AppService } from "./app.service";

describe("AppController", () => {
  it("returns a healthy status when no database is configured", async () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const prisma = { $queryRaw: jest.fn() } as never;
    const controller = new AppController(new AppService(prisma));

    await expect(controller.health()).resolves.toEqual({ status: "ok", database: "not-configured" });

    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });
});
