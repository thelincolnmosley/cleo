import { NextResponse } from "next/server";
import { clearParentSessionCookie } from "@/lib/server/parent-auth";

export async function POST() {
  const response = NextResponse.json({ unlocked: false });
  clearParentSessionCookie(response);
  return response;
}
