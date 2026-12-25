import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AdminCatalogController, CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";
import { ApiRateLimitGuard } from "./security.guard";

@Module({
  imports: [],
  controllers: [AppController, CatalogController, AdminCatalogController],
  providers: [AppService, CatalogService, ApiRateLimitGuard],
})
export class AppModule {}
