import { NextResponse } from "next/server";
import { getPresenceMultisources } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getPresenceMultisources();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/risque/multisources error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
