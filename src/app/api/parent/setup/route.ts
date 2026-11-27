import { NextResponse } from "next/server";
import {
  attachParentSessionCookie,
  getParentPinStatus,
  isValidPinFormat,
  saveNewParentPin,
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

  const pinStatus = await getParentPinStatus();
  if (pinStatus.hasPin) {
    return NextResponse.json(
      { error: "A Parent PIN is already configured. Unlock to change it." },
      { status: 409 },
    );
  }

  if (!isValidPinFormat(body.pin)) {
    return NextResponse.json(
      { error: "Parent PIN must be 4 to 6 digits." },
      { status: 400 },
    );
  }

  await saveNewParentPin(body.pin);

  const response = NextResponse.json({
    hasPin: true,
    pinFromEnv: false,
    unlocked: true,
  });
  await attachParentSessionCookie(response);
  return response;
}
