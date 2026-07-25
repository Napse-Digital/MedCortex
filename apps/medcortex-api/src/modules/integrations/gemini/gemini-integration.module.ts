import { Module } from "@nestjs/common";
import { AI_MODEL_PROVIDER } from "./ai-model.port.js";
import { GeminiModelAdapter } from "./gemini-model.adapter.js";

@Module({
  providers: [
    GeminiModelAdapter,
    {
      provide: AI_MODEL_PROVIDER,
      useExisting: GeminiModelAdapter,
    },
  ],
  exports: [AI_MODEL_PROVIDER],
})
export class GeminiIntegrationModule {}

