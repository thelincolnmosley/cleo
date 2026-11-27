import { NextResponse } from "next/server";
import {
  getParentPinStatus,
  isParentRequestUnlocked,
} from "@/lib/server/parent-auth";

export async function GET() {
  const [pinStatus, unlocked] = await Promise.all([
    getParentPinStatus(),
    isParentRequestUnlocked(),
  ]);

  return NextResponse.json({
    hasPin: pinStatus.hasPin,
    pinFromEnv: pinStatus.pinFromEnv,
    unlocked,
  });
}
