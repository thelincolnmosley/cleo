import {
  DEFAULT_REASONING_MODE,
  getReasoningModeOption,
} from "@/lib/cleo-data";
import type { ChatMessage, CleoReasoningMode } from "@/lib/cleo-types";
import { CLEO_SAFETY_REMINDER, getCleoSystemPrompt } from "./system-prompt";

export const OLLAMA_CLOUD_BASE_URL = "https://ollama.com/api";
export const OLLAMA_CLOUD_MODEL_TAG = "gemma4:31b";
const LONG_HISTORY_REMINDER_THRESHOLD = 6;

export interface OllamaConnectionTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  modelAvailable?: boolean;
}

export async function testOllamaCloudConnection(
  apiKey: string,
): Promise<OllamaConnectionTestResult> {
  const startedAt = Date.now();
  try {
    const response = await fetch(`${OLLAMA_CLOUD_BASE_URL}/tags`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10_000),
    });

    const latencyMs = Date.now() - startedAt;

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        message: "Ollama Cloud rejected this API key. Please double-check it.",
        latencyMs,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        message: `Ollama Cloud returned HTTP ${response.status}.`,
        latencyMs,
      };
    }

    const data = (await response.json().catch(() => null)) as {
      models?: Array<{ name?: string; model?: string }>;
    } | null;

    const models = Array.isArray(data?.models) ? data.models : [];
    const hasGemma31b = models.some(
      (m) =>
        m.name === OLLAMA_CLOUD_MODEL_TAG ||
        m.model === OLLAMA_CLOUD_MODEL_TAG ||
        m.name?.startsWith(OLLAMA_CLOUD_MODEL_TAG),
    );

    return {
      ok: true,
      modelAvailable: hasGemma31b,
      message: hasGemma31b
        ? `Connected to Ollama Cloud (${OLLAMA_CLOUD_MODEL_TAG} ready).`
        : "Connected to Ollama Cloud.",
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false,
      message: isTimeout
        ? "Timed out reaching Ollama Cloud. Check your network and try again."
        : "Could not reach Ollama Cloud. Check your internet connection.",
      latencyMs,
    };
  }
}

export interface OllamaStreamChunk {
  type: "delta";
  text: string;
}

export interface StreamOllamaCloudChatOptions {
  apiKey: string;
  model?: string;
  reasoningMode?: CleoReasoningMode;
  history: readonly Pick<ChatMessage, "role" | "content">[];
  message: string;
  signal?: AbortSignal;
}

export async function* streamOllamaCloudChat({
  apiKey,
  model = OLLAMA_CLOUD_MODEL_TAG,
  reasoningMode = DEFAULT_REASONING_MODE,
  history,
  message,
  signal,
}: StreamOllamaCloudChatOptions): AsyncGenerator<OllamaStreamChunk> {
  const systemPrompt = await getCleoSystemPrompt();
  const reasoningOption = getReasoningModeOption(reasoningMode);

  const messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    { role: "system", content: systemPrompt },
    ...history.map((item) => ({ role: item.role, content: item.content })),
  ];

  if (history.length >= LONG_HISTORY_REMINDER_THRESHOLD) {
    messages.push({ role: "system", content: CLEO_SAFETY_REMINDER });
  }

  messages.push({ role: "user", content: message });

  const response = await fetch(`${OLLAMA_CLOUD_BASE_URL}/chat`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      stream: true,
      think: reasoningOption.ollamaThink,
      messages,
    }),
    signal,
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("OLLAMA_UNAUTHORIZED");
  }

  if (!response.ok) {
    throw new Error(`OLLAMA_HTTP_${response.status}`);
  }

  if (!response.body) {
    throw new Error("OLLAMA_EMPTY_STREAM");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        for (const chunk of parseChatChunkLine(line)) {
          yield chunk;
        }
      }
    }

    // Flush any bytes held by the decoder, then handle a final unterminated line
    buffer += decoder.decode();
    for (const chunk of parseChatChunkLine(buffer)) {
      yield chunk;
    }
  } finally {
    reader.releaseLock();
  }
}

interface OllamaChatChunk {
  message?: { content?: string; thinking?: string };
  error?: string;
  done?: boolean;
}

/**
 * Parses one NDJSON line from Ollama's streaming chat API. Drops raw thinking
 * traces so internal chain-of-thought is never forwarded to kids, skips
 * malformed lines, and throws on upstream error events.
 */
function parseChatChunkLine(rawLine: string): OllamaStreamChunk[] {
  const line = rawLine.trim();
  if (!line) return [];

  let parsed: OllamaChatChunk;
  try {
    parsed = JSON.parse(line) as OllamaChatChunk;
  } catch {
    return [];
  }

  if (parsed.error) {
    throw new Error(parsed.error);
  }

  const chunks: OllamaStreamChunk[] = [];
  const delta = parsed.message?.content;
  if (typeof delta === "string" && delta.length > 0) {
    chunks.push({ type: "delta", text: delta });
  }

  return chunks;
}
