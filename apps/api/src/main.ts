import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { z } from "zod";
import { AppModule } from "./app.module";
import { randomUUID } from "node:crypto";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  CORS_ORIGINS: z.string().optional(),
  ADMIN_API_TOKEN: z.string().min(32).optional(),
  DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url().optional(),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
});

async function bootstrap(): Promise<void> {
  const environment = environmentSchema.safeParse(process.env);
  if (!environment.success) {
    throw new Error(
      `Invalid environment configuration: ${environment.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`
    );
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.set("trust proxy", environment.data.TRUSTED_PROXY_HOPS);

  const configuredOrigins = environment.data.CORS_ORIGINS;
  if (environment.data.NODE_ENV === "production" && !configuredOrigins) {
    throw new Error("CORS_ORIGINS must be configured in production");
  }
  const allowedOrigins = (configuredOrigins ?? "http://localhost:3000,http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (
    allowedOrigins.length === 0 ||
    allowedOrigins.some((origin) => {
      try {
        const parsed = new URL(origin);
        return parsed.origin !== origin || !["http:", "https:"].includes(parsed.protocol);
      } catch {
        return true;
      }
    })
  ) {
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
  app.use((request: { headers: Record<string, string | string[] | undefined> }, response: { setHeader(name: string, value: string): void }, next: () => void) => {
    const suppliedRequestId = request.headers["x-request-id"];
    const requestId = typeof suppliedRequestId === "string" ? suppliedRequestId.slice(0, 128) : randomUUID();
    response.setHeader("X-Request-ID", requestId);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.useLogger(["error", "warn", "log"]);

  if (environment.data.NODE_ENV !== "production") {
    const config = new DocumentBuilder()
      .setTitle("Sneaker Platform API")
      .setDescription("Public catalog and token-protected inventory API")
      .setVersion("1.0")
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("docs", app, document);
  }

  await app.listen(environment.data.PORT);
}

void bootstrap();
