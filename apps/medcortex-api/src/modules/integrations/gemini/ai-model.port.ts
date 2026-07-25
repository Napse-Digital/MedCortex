import type { JsonValue } from "../../../modules/whatsapp/shared.js";

export const AI_MODEL_PROVIDER = Symbol("AI_MODEL_PROVIDER");

export interface AiModelPort {
  generateContent(
    model: string,
    requestPayload: Record<string, JsonValue>
  ): Promise<Record<string, unknown>>;
}

