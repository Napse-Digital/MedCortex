import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { NestFactory } from "@nestjs/core";
import helmet from "helmet";
import type pino from "pino";
import { AppModule } from "./app.module.js";
import { config } from "./config.js";
import { HttpErrorFilter } from "./common/http/http-error.filter.js";
import { noStoreMiddleware } from "./common/http/no-store.middleware.js";
import { requestIdMiddleware } from "./common/http/request-id.middleware.js";
import { ResponseEnvelopeInterceptor } from "./common/http/response-envelope.interceptor.js";
import {
  buildApiHelmetOptions,
  permissionsPolicyMiddleware,
} from "./common/security/http-security-policy.js";
import {
  CORTEXOS_API_ROLE,
  CORTEXOS_API_SERVICE_NAME,
} from "./service-identity.js";
import { createAppLogger } from "./logging/logger.js";

function buildAllowedCorsOrigins() {
  const origins = new Set<string>();

  for (const origin of [
    config.publicLandingOrigin,
    config.publicAppOrigin,
    config.publicWaOrigin,
  ]) {
    if (origin) origins.add(origin);
  }

  if (config.appEnvironment === "local") {
    origins.add("https://localhost:3000");
    origins.add("http://localhost:3000");
    origins.add("https://app.localhost:3000");
    origins.add("http://app.localhost:3000");
  }

  return origins;
}

function configureHttpApp(app: INestApplication, logger: pino.Logger) {
  const allowedCorsOrigins = buildAllowedCorsOrigins();
  const express = app.getHttpAdapter().getInstance() as {
    set(name: string, value: number | boolean): void;
  };

  express.set(
    "trust proxy",
    config.trustProxyHops > 0 ? config.trustProxyHops : false
  );
  app.use(helmet(buildApiHelmetOptions(config.appEnvironment)));
  app.use(permissionsPolicyMiddleware);

  app.enableCors({
    origin(
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void
    ) {
      if (!origin || allowedCorsOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed by CortexOS API CORS policy."));
    },
    allowedHeaders:
      "Content-Type, Authorization, X-CSRF-Token, X-Bootstrap-Token, X-Hub-Signature-256, X-Hub-Signature",
    methods: "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    credentials: true,
  });
  app.use(requestIdMiddleware);
  app.use(noStoreMiddleware);
  app.useGlobalFilters(new HttpErrorFilter(logger));
  app.useGlobalInterceptors(
    new ResponseEnvelopeInterceptor(app.get(Reflector))
  );
}

export async function createHttpApp() {
  const logger = createAppLogger(config.logLevel);
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  configureHttpApp(app, logger);

  return { app, logger };
}

export async function startHttpServer() {
  const { app, logger } = await createHttpApp();

  await app.listen(config.port);
  logger.info(
    {
      port: config.port,
      environment: config.appEnvironment,
      service: CORTEXOS_API_SERVICE_NAME,
      role: CORTEXOS_API_ROLE,
      framework: "nestjs",
    },
    "CortexOS API listening"
  );
}
