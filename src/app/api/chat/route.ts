import { NextResponse } from "next/server";
import {
  CLEO_MODELS,
  DEFAULT_REASONING_MODE,
  isCleoReasoningMode,
} from "@/lib/cleo-data";
import { checkKidSafety } from "@/lib/cleo-engine";
import type {
  ChatMessage,
  CleoModelId,
  CleoReasoningMode,
} from "@/lib/cleo-types";
import { streamOllamaCloudChat } from "@/lib/server/ollama-cloud";
import { getOllamaCloudApiKey } from "@/lib/server/settings-store";

interface ChatRequestBody {
  message?: unknown;
  modelId?: unknown;
  reasoningMode?: unknown;
  history?: unknown;
}

const VALID_MODEL_IDS = new Set<string>(CLEO_MODELS.map((m) => m.id));
const MAX_MESSAGE_CHARS = 1000;
const MAX_HISTORY_ITEMS = 12;
const MAX_HISTORY_ITEM_CHARS = 4000;

export async function POST(request: Request) {
  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Please send a valid JSON request." },
      { status: 400 },
    );
  }

  if (typeof body.message !== "string" || body.message.trim().length === 0) {
    return NextResponse.json(
      { error: "Message cannot be empty." },
      { status: 400 },
    );
  }

  const message = body.message.trim().slice(0, MAX_MESSAGE_CHARS);
  const modelId: CleoModelId =
    typeof body.modelId === "string" && VALID_MODEL_IDS.has(body.modelId)
      ? (body.modelId as CleoModelId)
      : "gemma-4-31b";

  const selectedModel =
    CLEO_MODELS.find((m) => m.id === modelId) ?? CLEO_MODELS[0];
  const reasoningMode: CleoReasoningMode = isCleoReasoningMode(
    body.reasoningMode,
  )
    ? body.reasoningMode
    : DEFAULT_REASONING_MODE;

  const safety = checkKidSafety(message);
  if (!safety.safe && safety.redirectMessage) {
    return NextResponse.json({
      reply: safety.redirectMessage,
      safetyTriggered: true,
      modelId,
      reasoningMode,
    });
  }

  const apiKey = await getOllamaCloudApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        errorCode: "OLLAMA_NOT_CONFIGURED",
        error: "Ask a parent to connect Cleo in Settings.",
      },
      { status: 503 },
    );
  }

  const history: Pick<ChatMessage, "role" | "content">[] = Array.isArray(
    body.history,
  )
    ? body.history
        .filter(
          (item): item is { role: "user" | "assistant"; content: string } =>
            typeof item === "object" &&
            item !== null &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { content?: unknown }).content === "string",
        )
        .slice(-MAX_HISTORY_ITEMS)
        .map((item) => ({
          role: item.role,
          content: item.content.slice(0, MAX_HISTORY_ITEM_CHARS),
        }))
    : [];

  const encoder = new TextEncoder();
  // Set when the client disconnects so we never enqueue into a closed stream.
  let streamClosed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        if (streamClosed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          streamClosed = true;
        }
      };

      try {
        for await (const chunk of streamOllamaCloudChat({
          apiKey,
          model: selectedModel.ollamaModel,
          reasoningMode,
          history,
          message,
          signal: request.signal,
        })) {
          sendEvent({ type: chunk.type, text: chunk.text });
        }
        sendEvent({ type: "done", modelId, reasoningMode });
      } catch (error) {
        const errorMessage =
          error instanceof Error && error.message === "OLLAMA_UNAUTHORIZED"
            ? "Ollama Cloud didn't recognize the API key. Ask a parent to check Settings."
            : "Oops! Cleo couldn't reach Ollama Cloud right now. Try sending that again!";
        sendEvent({ type: "error", message: errorMessage });
      } finally {
        if (!streamClosed) {
          streamClosed = true;
          try {
            controller.close();
          } catch {
            // Stream was already cancelled by the client
          }
        }
      }
    },
    cancel() {
      streamClosed = true;
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
