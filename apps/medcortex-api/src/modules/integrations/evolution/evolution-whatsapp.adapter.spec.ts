import { describe, expect, it, vi, afterEach } from "vitest";
import { HttpError } from "../../../errors.js";
import { EvolutionWhatsAppAdapter } from "./evolution-whatsapp.adapter.js";

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("EvolutionWhatsAppAdapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends apikey header and extracts key.id from sendText", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ key: { id: "msg-1" } }));
    vi.stubGlobal("fetch", fetchMock);

    const adapter = new EvolutionWhatsAppAdapter({
      baseUrl: "https://evolution.example.com/",
      apiKey: "test-key",
    });

    const result = await adapter.sendText({
      instanceName: "cc-demo",
      number: "5511999999999",
      text: "Ola",
    });

    expect(result.providerMessageId).toBe("msg-1");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://evolution.example.com/message/sendText/cc-demo",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ apikey: "test-key" }),
        body: JSON.stringify({
          number: "5511999999999",
          text: "Ola",
        }),
      })
    );
  });

  it("creates a WHATSAPP-BUSINESS instance", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ instance: "cc-demo" }));
    vi.stubGlobal("fetch", fetchMock);

    const adapter = new EvolutionWhatsAppAdapter({
      baseUrl: "https://evolution.example.com",
      apiKey: "test-key",
    });

    const result = await adapter.createBusinessInstance({
      instanceName: "cc-demo",
    });

    expect(result.alreadyExists).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://evolution.example.com/instance/create",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          instanceName: "cc-demo",
          integration: "WHATSAPP-BUSINESS",
          qrcode: false,
        }),
      })
    );
  });

  it("maps upstream errors to public HttpError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ message: "invalid" }, 401))
    );

    const adapter = new EvolutionWhatsAppAdapter({
      baseUrl: "https://evolution.example.com",
      apiKey: "test-key",
    });

    await expect(
      adapter.getConnectionState("cc-demo")
    ).rejects.toBeInstanceOf(HttpError);
  });
});
