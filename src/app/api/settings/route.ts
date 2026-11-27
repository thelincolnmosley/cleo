import { NextResponse } from "next/server";
import {
  OLLAMA_CLOUD_BASE_URL,
  OLLAMA_CLOUD_MODEL_TAG,
} from "@/lib/server/ollama-cloud";
import { isParentRequestUnlocked } from "@/lib/server/parent-auth";
import {
  getOllamaCloudPublicStatus,
  setOllamaCloudApiKey,
} from "@/lib/server/settings-store";

export async function GET() {
  const unlocked = await isParentRequestUnlocked();
  if (!unlocked) {
    return NextResponse.json(
      { error: "Parent Settings are locked." },
      { status: 401 },
    );
  }

  const ollamaCloud = await getOllamaCloudPublicStatus();
  return NextResponse.json({
    endpoints: {
      ollamaCloud: {
        ...ollamaCloud,
        baseUrl: OLLAMA_CLOUD_BASE_URL,
        model: OLLAMA_CLOUD_MODEL_TAG,
      },
    },
  });
}

export async function PUT(request: Request) {
  const unlocked = await isParentRequestUnlocked();
  if (!unlocked) {
    return NextResponse.json(
      { error: "Parent Settings are locked." },
      { status: 401 },
    );
  }

  let body: { ollamaCloudApiKey?: unknown };
  try {
    body = (await request.json()) as { ollamaCloudApiKey?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Please send a valid JSON request." },
      { status: 400 },
    );
  }

  if (
    body.ollamaCloudApiKey !== null &&
    typeof body.ollamaCloudApiKey !== "string"
  ) {
    return NextResponse.json(
      { error: "API key must be a string or null." },
      { status: 400 },
    );
  }

  const nextStatus = await setOllamaCloudApiKey(body.ollamaCloudApiKey);
  return NextResponse.json({
    endpoints: {
      ollamaCloud: {
        ...nextStatus,
        baseUrl: OLLAMA_CLOUD_BASE_URL,
        model: OLLAMA_CLOUD_MODEL_TAG,
      },
    },
  });
}
