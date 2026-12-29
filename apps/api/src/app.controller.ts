import { Controller, Get, Header } from "@nestjs/common";
import { ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { AppService } from "./app.service";

@ApiTags("health")
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get("health")
  @ApiOkResponse({ description: "API health and database readiness status" })
  health(): Promise<{ status: "ok"; database: "ok" | "not-configured" }> {
    return this.appService.health();
  }

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4")
  metrics(): string {
    const memory = process.memoryUsage();
    return [
      "# HELP process_uptime_seconds API process uptime",
      "# TYPE process_uptime_seconds gauge",
      `process_uptime_seconds ${process.uptime().toFixed(3)}`,
      "# HELP process_resident_memory_bytes API resident memory",
      "# TYPE process_resident_memory_bytes gauge",
      `process_resident_memory_bytes ${memory.rss}`,
    ].join("\n") + "\n";
  }
}
