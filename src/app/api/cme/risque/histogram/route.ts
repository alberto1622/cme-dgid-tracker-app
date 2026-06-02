import { NextResponse } from "next/server";
import { getScoreHistogram } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getScoreHistogram();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/risque/histogram error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
