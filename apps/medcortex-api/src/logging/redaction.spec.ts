import { describe, expect, it } from "vitest";
import {
  LOG_REDACTION_CENSOR,
  redactLogValue,
  safeErrorMetadata,
  sanitizeRequestPath,
} from "./redaction.js";

describe("log redaction", () => {
  it("redacts nested credentials, request content and personal data", () => {
    const input = {
      requestId: "req-safe",
      clinicId: "clinic-safe",
      headers: {
        authorization: "Bearer secret-token",
        cookie: "session=secret",
      },
      details: {
        email: "patient@example.test",
        phone: "+5511999999999",
        nested: {
          payload: {
            prompt: "sensitive clinical content",
          },
        },
      },
    };

    const result = redactLogValue(input) as Record<string, unknown>;
    const serialized = JSON.stringify(result);

    expect(serialized).toContain("req-safe");
    expect(serialized).toContain("clinic-safe");
    expect(serialized).toContain(LOG_REDACTION_CENSOR);
    expect(serialized).not.toContain("secret-token");
    expect(serialized).not.toContain("patient@example.test");
    expect(serialized).not.toContain("+5511999999999");
    expect(serialized).not.toContain("sensitive clinical content");
  });

  it("handles circular structures without throwing", () => {
    const value: Record<string, unknown> = { requestId: "req-safe" };
    value.self = value;

    expect(redactLogValue(value)).toEqual({
      requestId: "req-safe",
      self: "[CIRCULAR]",
    });
  });

  it("keeps only non-sensitive error metadata", () => {
    const error = Object.assign(new Error("token=do-not-log"), {
      code: "ECONNREFUSED",
    });

    expect(safeErrorMetadata(error)).toEqual({
      name: "Error",
      code: "ECONNREFUSED",
      category: undefined,
    });
    expect(JSON.stringify(safeErrorMetadata(error))).not.toContain(
      "do-not-log"
    );
  });

  it("removes query strings and fragments from request paths", () => {
    expect(
      sanitizeRequestPath("/oauth/callback?code=secret#token=hidden")
    ).toBe("/oauth/callback");
  });
});
