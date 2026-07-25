import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./modules/workers/worker.module.js";
import { WorkerRuntimeService } from "./modules/workers/worker-runtime.service.js";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const runtime = app.get(WorkerRuntimeService);
  await runtime.start();

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void bootstrap();

