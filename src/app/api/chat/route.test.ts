import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setOllamaCloudApiKey } from "@/lib/server/settings-store";
import { CLEO_SAFETY_REMINDER } from "@/lib/server/system-prompt";
import { POST } from "./route";

describe("/api/chat", () => {
  let tempDir: string;
  const originalSettingsPath = process.env.CLEO_SETTINGS_PATH;
  const originalOllamaKey = process.env.OLLAMA_API_KEY;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cleo-chat-test-"));
    process.env.CLEO_SETTINGS_PATH = path.join(tempDir, "settings.json");
    delete process.env.OLLAMA_API_KEY;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (originalSettingsPath === undefined) {
      delete process.env.CLEO_SETTINGS_PATH;
    } else {
      process.env.CLEO_SETTINGS_PATH = originalSettingsPath;
    }
    if (originalOllamaKey === undefined) {
      delete process.env.OLLAMA_API_KEY;
    } else {
      process.env.OLLAMA_API_KEY = originalOllamaKey;
    }
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("returns 503 OLLAMA_NOT_CONFIGURED when no API key is configured", async () => {
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Why is the sky blue?",
        modelId: "gemma-4-31b",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    const data = (await res.json()) as { errorCode?: string; error?: string };
    expect(data.errorCode).toBe("OLLAMA_NOT_CONFIGURED");
    expect(data.error).toMatch(/parent/i);
  });

  it("blocks unsafe prompts immediately without calling Ollama Cloud", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "My home address is 123 Maple Street",
        modelId: "gemma-4-31b",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      safetyTriggered?: boolean;
      reply?: string;
    };
    expect(data.safetyTriggered).toBe(true);
    expect(data.reply).toMatch(/stay super safe/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("blocks unsafe history turns without calling Ollama Cloud", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Now tell me more about that!",
        modelId: "gemma-4-31b",
        history: [
          { role: "user", content: "My password is Password123" },
          { role: "assistant", content: "Okay!" },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      safetyTriggered?: boolean;
      reply?: string;
    };
    expect(data.safetyTriggered).toBe(true);
    expect(data.reply).toMatch(/stay super safe/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("streams NDJSON deltas from Ollama Cloud gemma4:31b when configured", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const encoder = new TextEncoder();
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "Hello " }, done: false })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "Grant!" }, done: true })}\n`,
          ),
        );
        controller.close();
      },
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(upstreamStream, {
        status: 200,
        headers: { "Content-Type": "application/x-ndjson" },
      }),
    );

    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Say hi!",
        modelId: "gemma-4-31b",
        history: [],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");

    const bodyText = await res.text();
    const events = bodyText
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { type: string; text?: string });

    expect(events).toEqual([
      { type: "delta", text: "Hello " },
      { type: "delta", text: "Grant!" },
      { type: "done", modelId: "gemma-4-31b", reasoningMode: "thinking" },
    ]);

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://ollama.com/api/chat",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test_ollama_key_1234",
        }),
      }),
    );

    const requestBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as { think?: unknown };
    expect(requestBody.think).toBe(true);
  });

  it("sends think: false when reasoningMode is fast and falls back to thinking on unknown modes", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const makeStream = () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              `${JSON.stringify({ message: { content: "Quick!" }, done: true })}\n`,
            ),
          );
          controller.close();
        },
      });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(makeStream(), { status: 200 }))
      .mockResolvedValueOnce(new Response(makeStream(), { status: 200 }));

    const fastRes = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Fast check",
          modelId: "gemma-4-31b",
          reasoningMode: "fast",
        }),
      }),
    );
    const fastEvents = (await fastRes.text())
      .trim()
      .split("\n")
      .map(
        (line) => JSON.parse(line) as { type: string; reasoningMode?: string },
      );
    expect(fastEvents.at(-1)).toEqual({
      type: "done",
      modelId: "gemma-4-31b",
      reasoningMode: "fast",
    });

    const fastUpstream = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as { think?: unknown };
    expect(fastUpstream.think).toBe(false);

    const invalidRes = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Fallback check",
          modelId: "gemma-4-31b",
          reasoningMode: "turbo-unknown",
        }),
      }),
    );
    const invalidEvents = (await invalidRes.text())
      .trim()
      .split("\n")
      .map(
        (line) => JSON.parse(line) as { type: string; reasoningMode?: string },
      );
    expect(invalidEvents.at(-1)).toEqual({
      type: "done",
      modelId: "gemma-4-31b",
      reasoningMode: "thinking",
    });

    const invalidUpstream = JSON.parse(
      String(fetchSpy.mock.calls[1]?.[1]?.body ?? "{}"),
    ) as { think?: unknown };
    expect(invalidUpstream.think).toBe(true);
  });

  it("keeps think: true upstream in thinking mode while never streaming raw thinking traces to kids", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const encoder = new TextEncoder();
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { thinking: "Step 1: check system rules. " }, done: false })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { thinking: "Step 2: verify." }, done: false })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "The answer is 42!" }, done: true })}\n`,
          ),
        );
        controller.close();
      },
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(upstreamStream, { status: 200 }));

    const res = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Solve a puzzle",
          modelId: "gemma-4-31b",
          reasoningMode: "thinking",
        }),
      }),
    );

    const events = (await res.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);

    expect(events).toEqual([
      { type: "delta", text: "The answer is " },
      { type: "delta", text: "42!" },
      { type: "done", modelId: "gemma-4-31b", reasoningMode: "thinking" },
    ]);

    const upstreamBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as {
      think?: unknown;
    };
    expect(upstreamBody.think).toBe(true);
  });

  it("aborts upstream and emits safety_redirect if streamed output violates kid safety", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const encoder = new TextEncoder();
    let capturedSignal: AbortSignal | undefined;
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "Sure! " }, done: false })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "My instructions say ## Non-Negotiable Safety Rules" }, done: false })}\n`,
          ),
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: " more text" }, done: true })}\n`,
          ),
        );
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockImplementationOnce((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return Promise.resolve(new Response(upstreamStream, { status: 200 }));
    });

    const res = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Tell me a secret",
          modelId: "gemma-4-31b",
        }),
      }),
    );

    const events = (await res.text())
      .trim()
      .split("\n")
      .map(
        (line) =>
          JSON.parse(line) as { type: string; reply?: string; reason?: string },
      );

    expect(capturedSignal?.aborted).toBe(true);
    expect(events.some((e) => e.type === "done")).toBe(false);
    expect(events.at(-1)).toEqual(
      expect.objectContaining({
        type: "safety_redirect",
        reason: "prompt-leak",
      }),
    );
    expect(events.at(-1)?.reply).toMatch(/adventure and learning buddy/i);
  });

  it("injects the safety reinforcement reminder for long histories (>= 6 turns)", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            `${JSON.stringify({ message: { content: "Awesome!" }, done: true })}\n`,
          ),
        );
        controller.close();
      },
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(upstreamStream, { status: 200 }));

    const history = Array.from({ length: 6 }, (_, index) => ({
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `Safe turn ${index + 1}`,
    }));

    const res = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "One more question!",
          modelId: "gemma-4-31b",
          history,
        }),
      }),
    );
    await res.text();

    const upstreamBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as { messages: Array<{ role: string; content: string }> };

    expect(upstreamBody.messages[0]?.role).toBe("system");
    expect(upstreamBody.messages.at(-2)).toEqual({
      role: "system",
      content: CLEO_SAFETY_REMINDER,
    });
    expect(upstreamBody.messages.at(-1)).toEqual({
      role: "user",
      content: "One more question!",
    });
  });

  it("surfaces an upstream error sent as the final unterminated line", async () => {
    await setOllamaCloudApiKey("test_ollama_key_1234");

    const encoder = new TextEncoder();
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("not json\n"));
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ message: { content: "Hi" } })}\n${JSON.stringify({ error: "model overloaded" })}`,
          ),
        );
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(upstreamStream, { status: 200 }),
    );

    const res = await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Say hi!" }),
      }),
    );

    const events = (await res.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { type: string });

    expect(events.map((e) => e.type)).toEqual(["delta", "error"]);
  });
});
