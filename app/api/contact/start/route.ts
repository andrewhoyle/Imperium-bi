import { NextResponse } from "next/server";
import { signStart, startSecret } from "@/src/lib/form-start";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A signed start time for the contact and estimate forms (see src/lib/form-start.ts). */
export async function GET() {
  const secret = startSecret();
  if (!secret) return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ ok: true, start: signStart(Date.now(), secret) }, { headers: { "Cache-Control": "no-store" } });
}
