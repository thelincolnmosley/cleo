import { NextResponse } from "next/server";
import {
  attachParentSessionCookie,
  checkUnlockRateLimit,
  clearFailedUnlockAttempts,
  getParentPinStatus,
  isValidPinFormat,
  recordFailedUnlockAttempt,
  verifyParentPin,
} from "@/lib/server/parent-auth";

export async function POST(request: Request) {
  let body: { pin?: unknown };
  try {
    body = (await request.json()) as { pin?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Please send a valid JSON request." },
      { status: 400 },
    );
  }

  const rate = checkUnlockRateLimit();
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many attempts. Try again in ${rate.retryAfterSeconds ?? 60} seconds.`,
      },
      { status: 429 },
    );
  }

  const pinStatus = await getParentPinStatus();
  if (!pinStatus.hasPin) {
    return NextResponse.json(
      { error: "No Parent PIN is set yet. Create one first." },
      { status: 400 },
    );
  }

  if (!isValidPinFormat(body.pin)) {
    recordFailedUnlockAttempt();
    return NextResponse.json(
      { error: "Incorrect Parent PIN." },
      { status: 401 },
    );
  }

  const matched = await verifyParentPin(body.pin);
  if (!matched) {
    recordFailedUnlockAttempt();
    return NextResponse.json(
      { error: "Incorrect Parent PIN." },
      { status: 401 },
    );
  }

  clearFailedUnlockAttempts();
  const response = NextResponse.json({
    hasPin: true,
    pinFromEnv: pinStatus.pinFromEnv,
    unlocked: true,
  });
  await attachParentSessionCookie(response);
  return response;
}
