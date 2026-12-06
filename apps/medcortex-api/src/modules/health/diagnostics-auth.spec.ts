import { describe, expect, it } from "vitest";
import { HttpError } from "../../errors.js";
import { assertDiagnosticsAuthorization } from "./diagnostics-auth.js";

const diagnosticsToken = "test-diagnostics-token-with-32-characters";

describe("diagnostics authorization", () => {
  it("accepts the configured Bearer token", () => {
    expect(() =>
      assertDiagnosticsAuthorization(
        `Bearer ${diagnosticsToken}`,
        diagnosticsToken
      )
    ).not.toThrow();
  });

  it.each([
    undefined,
    "",
    "Basic abc",
    "Bearer",
    "Bearer wrong-token",
  ])("rejects a missing or invalid credential", authorization => {
    expect(() =>
      assertDiagnosticsAuthorization(authorization, diagnosticsToken)
    ).toThrow(HttpError);
  });

  it("never includes either credential in the rejection", () => {
    const supplied = "different-sensitive-diagnostics-token";

    try {
      assertDiagnosticsAuthorization(`Bearer ${supplied}`, diagnosticsToken);
      throw new Error("expected authorization to fail");
    } catch (error) {
      const serialized = JSON.stringify(error, Object.getOwnPropertyNames(error));
      expect(serialized).not.toContain(supplied);
      expect(serialized).not.toContain(diagnosticsToken);
    }
  });
});
