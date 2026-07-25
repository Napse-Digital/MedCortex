import { Injectable } from "@nestjs/common";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import { GeminiClient } from "../../../integrations/llm/GeminiClient.js";
import type { AiModelPort } from "./ai-model.port.js";

@Injectable()
export class GeminiModelAdapter implements AiModelPort {
  generateContent(
    model: string,
    requestPayload: Parameters<AiModelPort["generateContent"]>[1]
  ) {
    if (!config.geminiApiKey) {
      throw new HttpError(
        503,
        "GEMINI_API_KEY é obrigatória para executar o provider Gemini."
      );
    }

    return new GeminiClient(config.geminiApiKey, fetch).generateContent(
      model,
      requestPayload
    );
  }
}

