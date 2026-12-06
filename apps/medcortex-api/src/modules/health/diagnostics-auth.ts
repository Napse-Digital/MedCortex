import { createHash, timingSafeEqual } from "node:crypto";
import { HttpError } from "../../errors.js";

function unauthorizedDiagnosticsError() {
  return new HttpError(401, "Credencial de diagnóstico inválida.", {
    errorCode: "diagnostics_unauthorized",
    category: "authentication",
  });
}

function readBearerToken(authorization: string | undefined) {
  const match = String(authorization || "").match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || "";
}

function digestToken(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function assertDiagnosticsAuthorization(
  authorization: string | undefined,
  expectedToken: string
) {
  const suppliedToken = readBearerToken(authorization);
  if (!suppliedToken || !expectedToken) {
    throw unauthorizedDiagnosticsError();
  }

  if (!timingSafeEqual(digestToken(suppliedToken), digestToken(expectedToken))) {
    throw unauthorizedDiagnosticsError();
  }
}
