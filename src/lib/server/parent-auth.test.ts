import { beforeEach, describe, expect, it } from "vitest";
import {
  checkUnlockRateLimit,
  clearFailedUnlockAttempts,
  createParentSessionToken,
  hashPin,
  isValidPinFormat,
  PARENT_SESSION_TTL_SECONDS,
  recordFailedUnlockAttempt,
  resetParentAuthRateLimit,
  verifyParentSessionToken,
  verifyPinHash,
} from "./parent-auth";

describe("parent-auth", () => {
  beforeEach(() => {
    resetParentAuthRateLimit();
  });

  it("validates 4 to 6 digit numeric PINs", () => {
    expect(isValidPinFormat("1234")).toBe(true);
    expect(isValidPinFormat("123456")).toBe(true);
    expect(isValidPinFormat("123")).toBe(false);
    expect(isValidPinFormat("1234567")).toBe(false);
    expect(isValidPinFormat("12ab")).toBe(false);
    expect(isValidPinFormat(1234)).toBe(false);
  });

  it("hashes and verifies PINs with salted scrypt", () => {
    const hashA = hashPin("2468");
    const hashB = hashPin("2468");
    expect(hashA).not.toBe(hashB);
    expect(verifyPinHash("2468", hashA)).toBe(true);
    expect(verifyPinHash("9999", hashA)).toBe(false);
  });

  it("signs, verifies, and expires parent session tokens", () => {
    const secret = "test-secret-0123456789abcdef";
    const now = 1_700_000_000_000;
    const token = createParentSessionToken(secret, now);

    expect(verifyParentSessionToken(token, secret, now + 1000)).toBe(true);
    expect(verifyParentSessionToken(token, "wrong-secret", now + 1000)).toBe(
      false,
    );
    expect(
      verifyParentSessionToken(
        token,
        secret,
        now + PARENT_SESSION_TTL_SECONDS * 1000 + 1,
      ),
    ).toBe(false);
    expect(verifyParentSessionToken(`${token}x`, secret, now + 1000)).toBe(
      false,
    );
  });

  it("rate limits repeated failed unlock attempts", () => {
    for (let i = 0; i < 5; i += 1) {
      expect(checkUnlockRateLimit("test").allowed).toBe(true);
      recordFailedUnlockAttempt("test");
    }
    const blocked = checkUnlockRateLimit("test");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    clearFailedUnlockAttempts("test");
    expect(checkUnlockRateLimit("test").allowed).toBe(true);
  });
});
