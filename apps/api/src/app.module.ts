import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AdminCatalogController, CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { ApiRateLimitGuard, RedisRateLimitService } from "./security.guard";
import { PrismaService } from "./prisma.service";

@Module({
  imports: [],
  controllers: [AppController, CatalogController, AdminCatalogController],
  providers: [
    AppService,
    CatalogService,
    RedisRateLimitService,
    ApiRateLimitGuard,
    PrismaService,
    { provide: APP_GUARD, useExisting: ApiRateLimitGuard },
  ],
})
export class AppModule {}
