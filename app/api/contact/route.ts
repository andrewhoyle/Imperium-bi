import { checkBotId } from "botid/server";
import { NextResponse } from "next/server";
import { handleContact } from "@/src/lib/contact";
import { notifyChat, redis, resendSend } from "@/src/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    return await handleContact(req, {
      redis,
      send: resendSend,
      notify: notifyChat,
      checkBot: () => checkBotId(),
      now: () => Date.now(),
      env: process.env,
    });
  } catch (err) {
    console.error("contact route error", err);
    return NextResponse.json(
      { ok: false, error: "Something went wrong. Please try again or email us directly." },
      { status: 500 },
    );
  }
}
