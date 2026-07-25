import { SetMetadata } from "@nestjs/common";

export const SKIP_RESPONSE_ENVELOPE = "skipResponseEnvelope";

export function SkipResponseEnvelope() {
  return SetMetadata(SKIP_RESPONSE_ENVELOPE, true);
}
