import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { ApiRateLimitGuard } from "./security.guard";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const configuredOrigins = process.env.CORS_ORIGINS;
  if (process.env.NODE_ENV === "production" && !configuredOrigins) {
    throw new Error("CORS_ORIGINS must be configured in production");
  }
  const allowedOrigins = (configuredOrigins ?? "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (allowedOrigins.length === 0 || allowedOrigins.some((origin) => {
    try {
      const parsed = new URL(origin);
      return parsed.origin !== origin || !["http:", "https:"].includes(parsed.protocol);
    } catch {
      return true;
    }
  })) {
    throw new Error("CORS_ORIGINS must be a comma-separated list of valid origins");
  }
  app.useBodyParser("json", { limit: "16kb" });

  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  app.enableCors({
    origin: allowedOrigins,
    methods: ["GET", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  });
  app.use((_request: unknown, response: { setHeader(name: string, value: string): void }, next: () => void) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  app.useGlobalGuards(app.get(ApiRateLimitGuard));

  if (process.env.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("Sneaker Platform API")
      .setDescription("Public catalog and token-protected inventory API")
      .setVersion("1.0")
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("docs", app, document);
  }

  await app.listen(process.env.PORT ?? 4000);
}

void bootstrap();
