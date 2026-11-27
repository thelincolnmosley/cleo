import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getOllamaCloudApiKey,
  getOllamaCloudPublicStatus,
  setOllamaCloudApiKey,
} from "./settings-store";

describe("settings-store", () => {
  let tempDir: string;
  const originalSettingsPath = process.env.CLEO_SETTINGS_PATH;
  const originalOllamaKey = process.env.OLLAMA_API_KEY;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cleo-settings-test-"));
    process.env.CLEO_SETTINGS_PATH = path.join(tempDir, "settings.json");
    delete process.env.OLLAMA_API_KEY;
  });

  afterEach(async () => {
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

  it("reports unconfigured when neither file nor env has a key", async () => {
    expect(await getOllamaCloudApiKey()).toBeNull();
    expect(await getOllamaCloudPublicStatus()).toEqual({
      configured: false,
      source: "none",
      keyHint: null,
      updatedAt: null,
    });
  });

  it("saves, masks, and removes the Ollama Cloud API key", async () => {
    const saved = await setOllamaCloudApiKey("ollama_live_secret_9876");
    expect(saved.configured).toBe(true);
    expect(saved.source).toBe("settings");
    expect(saved.keyHint).toBe("••••9876");
    expect(saved.updatedAt).toBeTruthy();

    expect(await getOllamaCloudApiKey()).toBe("ollama_live_secret_9876");

    const cleared = await setOllamaCloudApiKey(null);
    expect(cleared.configured).toBe(false);
    expect(cleared.source).toBe("none");
    expect(await getOllamaCloudApiKey()).toBeNull();
  });

  it("falls back to OLLAMA_API_KEY env variable when no saved key exists", async () => {
    process.env.OLLAMA_API_KEY = "env_secret_key_4321";
    expect(await getOllamaCloudApiKey()).toBe("env_secret_key_4321");
    expect(await getOllamaCloudPublicStatus()).toEqual({
      configured: true,
      source: "env",
      keyHint: "••••4321",
      updatedAt: null,
    });
  });
});
