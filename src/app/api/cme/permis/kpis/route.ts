import { NextResponse } from "next/server";
import { getPermisKpis } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getPermisKpis();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/permis/kpis error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
