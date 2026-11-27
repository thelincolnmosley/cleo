import { NextResponse } from "next/server";
import {
  attachParentSessionCookie,
  isParentRequestUnlocked,
  isValidPinFormat,
  saveNewParentPin,
  verifyParentPin,
} from "@/lib/server/parent-auth";

export async function POST(request: Request) {
  const unlocked = await isParentRequestUnlocked();
  if (!unlocked) {
    return NextResponse.json(
      {
        errorCode: "SESSION_LOCKED",
        error: "Parent Settings must be unlocked first.",
      },
      { status: 401 },
    );
  }

  let body: { currentPin?: unknown; newPin?: unknown };
  try {
    body = (await request.json()) as {
      currentPin?: unknown;
      newPin?: unknown;
    };
  } catch {
    return NextResponse.json(
      { error: "Please send a valid JSON request." },
      { status: 400 },
    );
  }

  if (!isValidPinFormat(body.currentPin)) {
    return NextResponse.json(
      { errorCode: "INVALID_PIN", error: "Current PIN is incorrect." },
      { status: 401 },
    );
  }

  const validCurrent = await verifyParentPin(body.currentPin);
  if (!validCurrent) {
    return NextResponse.json(
      { errorCode: "INVALID_PIN", error: "Current PIN is incorrect." },
      { status: 401 },
    );
  }

  if (!isValidPinFormat(body.newPin)) {
    return NextResponse.json(
      { error: "New Parent PIN must be 4 to 6 digits." },
      { status: 400 },
    );
  }

  await saveNewParentPin(body.newPin);
  const response = NextResponse.json({ ok: true });
  await attachParentSessionCookie(response);
  return response;
}
