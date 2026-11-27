import { NextResponse } from "next/server";
import { testOllamaCloudConnection } from "@/lib/server/ollama-cloud";
import { isParentRequestUnlocked } from "@/lib/server/parent-auth";
import { getOllamaCloudApiKey } from "@/lib/server/settings-store";

export async function POST(request: Request) {
  const unlocked = await isParentRequestUnlocked();
  if (!unlocked) {
    return NextResponse.json(
      { error: "Parent Settings are locked." },
      { status: 401 },
    );
  }

  let candidateKey: string | null = null;
  try {
    const body = (await request.json()) as { apiKey?: unknown };
    if (typeof body?.apiKey === "string" && body.apiKey.trim().length > 0) {
      candidateKey = body.apiKey.trim();
    }
  } catch {
    // Allow empty body to test the currently saved key
  }

  const effectiveKey = candidateKey ?? (await getOllamaCloudApiKey());
  if (!effectiveKey) {
    return NextResponse.json(
      {
        ok: false,
        message: "Enter or save an Ollama Cloud API key first.",
        latencyMs: 0,
      },
      { status: 400 },
    );
  }

  const result = await testOllamaCloudConnection(effectiveKey);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
