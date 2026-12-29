import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  async health(): Promise<{ status: "ok"; database: "ok" | "not-configured" }> {
    if (!process.env.DATABASE_URL)
      return { status: "ok", database: "not-configured" };

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "ok", database: "ok" };
    } catch {
      throw new ServiceUnavailableException("Database is unavailable");
    }
  }
}
