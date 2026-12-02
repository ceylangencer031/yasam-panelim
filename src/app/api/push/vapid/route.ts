import { NextResponse } from "next/server";
import { getVapidPublicKey, isVapidConfigured } from "@/modules/notifications/push-server";

export async function GET() {
  return NextResponse.json({
    configured: isVapidConfigured(),
    publicKey: getVapidPublicKey(),
  });
}
