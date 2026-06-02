import { NextResponse } from "next/server";
import { getHeatmapData } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getHeatmapData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/risque/heatmap error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
