import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createAppLogger } from "./logger.js";

describe("application logger", () => {
  it("applies Pino redaction as defense in depth", () => {
    const chunks: string[] = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk));
        callback();
      },
    });
    const logger = createAppLogger("info", destination);

    logger.info(
      {
        requestId: "req-safe",
        authorization: "Bearer top-level-secret",
        headers: {
          cookie: "session=nested-secret",
        },
        details: {
          token: "nested-token",
        },
      },
      "constant log message"
    );

    const output = chunks.join("");
    expect(output).toContain("req-safe");
    expect(output).toContain("constant log message");
    expect(output).not.toContain("top-level-secret");
    expect(output).not.toContain("nested-secret");
    expect(output).not.toContain("nested-token");
  });
});
