import type { Metadata } from "next";
import { ParentSettingsClient } from "@/components/ParentSettingsClient";
import {
  OLLAMA_CLOUD_BASE_URL,
  OLLAMA_CLOUD_MODEL_TAG,
} from "@/lib/server/ollama-cloud";
import {
  getParentPinStatus,
  isParentRequestUnlocked,
} from "@/lib/server/parent-auth";
import { getOllamaCloudPublicStatus } from "@/lib/server/settings-store";

export const metadata: Metadata = {
  title: "Parent Settings — Cleo",
  description: "Parent-locked endpoint and API settings for Cleo.",
};

export default async function SettingsPage() {
  const [pinStatus, unlocked] = await Promise.all([
    getParentPinStatus(),
    isParentRequestUnlocked(),
  ]);

  const initialOllama = unlocked
    ? {
        ...(await getOllamaCloudPublicStatus()),
        baseUrl: OLLAMA_CLOUD_BASE_URL,
        model: OLLAMA_CLOUD_MODEL_TAG,
      }
    : null;

  return (
    <ParentSettingsClient
      initialHasPin={pinStatus.hasPin}
      initialPinFromEnv={pinStatus.pinFromEnv}
      initialUnlocked={unlocked}
      initialOllama={initialOllama}
    />
  );
}
