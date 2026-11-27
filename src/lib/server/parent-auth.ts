import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  ensureSessionSecret,
  getStoredParentPinHash,
  setStoredParentPinHash,
} from "./settings-store";

export const PARENT_SESSION_COOKIE = "cleo_parent_session";
export const PARENT_SESSION_TTL_SECONDS = 30 * 60; // 30 minutes

const MAX_FAILED_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;

interface AttemptRecord {
  count: number;
  resetAt: number;
}

const failedAttempts = new Map<string, AttemptRecord>();

export function resetParentAuthRateLimit(): void {
  failedAttempts.clear();
}

export function checkUnlockRateLimit(key = "default"): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const record = failedAttempts.get(key);
  if (!record || now >= record.resetAt) {
    failedAttempts.delete(key);
    return { allowed: true };
  }
  if (record.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

export function recordFailedUnlockAttempt(key = "default"): void {
  const now = Date.now();
  const record = failedAttempts.get(key);
  if (!record || now >= record.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    record.count += 1;
  }
}

export function clearFailedUnlockAttempts(key = "default"): void {
  failedAttempts.delete(key);
}

export function isValidPinFormat(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4,6}$/.test(pin);
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const actualBuf = crypto.scryptSync(pin, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function getEnvBootstrapPin(): string | null {
  const envPin = process.env.CLEO_PARENT_PIN?.trim();
  if (envPin && isValidPinFormat(envPin)) {
    return envPin;
  }
  return null;
}

export async function getParentPinStatus(): Promise<{
  hasPin: boolean;
  pinFromEnv: boolean;
}> {
  const storedHash = await getStoredParentPinHash();
  if (storedHash) {
    return { hasPin: true, pinFromEnv: false };
  }
  const envPin = getEnvBootstrapPin();
  if (envPin) {
    return { hasPin: true, pinFromEnv: true };
  }
  return { hasPin: false, pinFromEnv: false };
}

export async function verifyParentPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;

  const storedHash = await getStoredParentPinHash();
  if (storedHash) {
    return verifyPinHash(pin, storedHash);
  }

  const envPin = getEnvBootstrapPin();
  if (envPin) {
    const a = Buffer.from(pin, "utf8");
    const b = Buffer.from(envPin, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  return false;
}

export async function saveNewParentPin(pin: string): Promise<void> {
  const pinHash = hashPin(pin);
  await setStoredParentPinHash(pinHash);
}

export function createParentSessionToken(
  secret: string,
  nowMs: number = Date.now(),
): string {
  const expiresAt = nowMs + PARENT_SESSION_TTL_SECONDS * 1000;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `${expiresAt}.${nonce}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return `${payload}.${signature}`;
}

export function verifyParentSessionToken(
  token: string | undefined,
  secret: string,
  nowMs: number = Date.now(),
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expiresAtStr, nonce, signature] = parts;
  if (!expiresAtStr || !nonce || !signature) return false;

  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || nowMs >= expiresAt) {
    return false;
  }

  const payload = `${expiresAtStr}.${nonce}`;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function isParentRequestUnlocked(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(PARENT_SESSION_COOKIE)?.value;
  if (!token) return false;

  const secret = await ensureSessionSecret();
  return verifyParentSessionToken(token, secret);
}

export async function attachParentSessionCookie(
  response: NextResponse,
): Promise<void> {
  const secret = await ensureSessionSecret();
  const token = createParentSessionToken(secret);
  response.cookies.set(PARENT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PARENT_SESSION_TTL_SECONDS,
  });
}

export function clearParentSessionCookie(response: NextResponse): void {
  response.cookies.set(PARENT_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
