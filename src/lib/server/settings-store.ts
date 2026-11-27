import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export interface OllamaCloudEndpointSettings {
  apiKey?: string;
  updatedAt?: string;
}

export interface ServerSettingsFile {
  parentPinHash?: string;
  sessionSecret?: string;
  endpoints: {
    ollamaCloud: OllamaCloudEndpointSettings;
  };
}

export interface OllamaCloudPublicStatus {
  configured: boolean;
  source: "settings" | "env" | "none";
  keyHint: string | null;
  updatedAt: string | null;
}

function getSettingsFilePath(): string {
  if (process.env.CLEO_SETTINGS_PATH) {
    return path.resolve(process.env.CLEO_SETTINGS_PATH);
  }
  return path.join(process.cwd(), ".cleo", "settings.json");
}

function createEmptySettings(): ServerSettingsFile {
  return {
    endpoints: {
      ollamaCloud: {},
    },
  };
}

function normalizeSettings(raw: unknown): ServerSettingsFile {
  if (!raw || typeof raw !== "object") {
    return createEmptySettings();
  }
  const obj = raw as Record<string, unknown>;
  const endpointsRaw =
    obj.endpoints && typeof obj.endpoints === "object"
      ? (obj.endpoints as Record<string, unknown>)
      : {};
  const ollamaRaw =
    endpointsRaw.ollamaCloud && typeof endpointsRaw.ollamaCloud === "object"
      ? (endpointsRaw.ollamaCloud as Record<string, unknown>)
      : {};

  return {
    parentPinHash:
      typeof obj.parentPinHash === "string" && obj.parentPinHash.length > 0
        ? obj.parentPinHash
        : undefined,
    sessionSecret:
      typeof obj.sessionSecret === "string" && obj.sessionSecret.length > 0
        ? obj.sessionSecret
        : undefined,
    endpoints: {
      ollamaCloud: {
        apiKey:
          typeof ollamaRaw.apiKey === "string" &&
          ollamaRaw.apiKey.trim().length > 0
            ? ollamaRaw.apiKey.trim()
            : undefined,
        updatedAt:
          typeof ollamaRaw.updatedAt === "string"
            ? ollamaRaw.updatedAt
            : undefined,
      },
    },
  };
}

export async function readSettingsFile(): Promise<ServerSettingsFile> {
  const filePath = getSettingsFilePath();
  try {
    const content = await fs.readFile(
      /*turbopackIgnore: true*/ filePath,
      "utf8",
    );
    return normalizeSettings(JSON.parse(content));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      console.error(
        `[cleo] Could not read settings file at ${filePath}; using defaults.`,
        error,
      );
    }
    return createEmptySettings();
  }
}

export async function writeSettingsFile(
  settings: ServerSettingsFile,
): Promise<void> {
  const filePath = getSettingsFilePath();
  const dirPath = path.dirname(filePath);
  await fs.mkdir(dirPath, { recursive: true, mode: 0o700 });

  const tempPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  const payload = JSON.stringify(settings, null, 2) + "\n";
  await fs.writeFile(tempPath, payload, { encoding: "utf8", mode: 0o600 });
  await fs.rename(tempPath, filePath);
  await fs.chmod(filePath, 0o600).catch(() => {
    // Ignore chmod failures on filesystems that do not support POSIX modes
  });
}

// Serializes read-modify-write cycles so concurrent requests (e.g. two tabs
// minting a session secret while a PIN is saved) don't clobber each other.
let mutationQueue: Promise<unknown> = Promise.resolve();

function updateSettings<T>(
  mutate: (settings: ServerSettingsFile) => T,
): Promise<T> {
  const run = mutationQueue.then(async () => {
    const settings = await readSettingsFile();
    const result = mutate(settings);
    await writeSettingsFile(settings);
    return result;
  });
  mutationQueue = run.catch(() => undefined);
  return run;
}

export async function ensureSessionSecret(): Promise<string> {
  const settings = await readSettingsFile();
  if (settings.sessionSecret) {
    return settings.sessionSecret;
  }
  return updateSettings((latest) => {
    latest.sessionSecret ??= crypto.randomBytes(32).toString("hex");
    return latest.sessionSecret;
  });
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length >= 8) {
    return `••••${trimmed.slice(-4)}`;
  }
  return "••••";
}

export async function getOllamaCloudApiKey(): Promise<string | null> {
  const settings = await readSettingsFile();
  if (settings.endpoints.ollamaCloud.apiKey) {
    return settings.endpoints.ollamaCloud.apiKey;
  }
  const envKey = process.env.OLLAMA_API_KEY?.trim();
  return envKey && envKey.length > 0 ? envKey : null;
}

export async function getOllamaCloudPublicStatus(): Promise<OllamaCloudPublicStatus> {
  const settings = await readSettingsFile();
  const savedKey = settings.endpoints.ollamaCloud.apiKey;
  if (savedKey) {
    return {
      configured: true,
      source: "settings",
      keyHint: maskApiKey(savedKey),
      updatedAt: settings.endpoints.ollamaCloud.updatedAt ?? null,
    };
  }

  const envKey = process.env.OLLAMA_API_KEY?.trim();
  if (envKey) {
    return {
      configured: true,
      source: "env",
      keyHint: maskApiKey(envKey),
      updatedAt: null,
    };
  }

  return {
    configured: false,
    source: "none",
    keyHint: null,
    updatedAt: null,
  };
}

export async function setOllamaCloudApiKey(
  apiKey: string | null,
): Promise<OllamaCloudPublicStatus> {
  const trimmed = apiKey?.trim() ?? "";
  await updateSettings((settings) => {
    settings.endpoints.ollamaCloud =
      trimmed.length > 0
        ? { apiKey: trimmed, updatedAt: new Date().toISOString() }
        : {};
  });
  return getOllamaCloudPublicStatus();
}

export async function getStoredParentPinHash(): Promise<string | null> {
  const settings = await readSettingsFile();
  return settings.parentPinHash ?? null;
}

export async function setStoredParentPinHash(pinHash: string): Promise<void> {
  await updateSettings((settings) => {
    settings.parentPinHash = pinHash;
  });
}
