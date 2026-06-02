import { NextResponse } from "next/server";
import { getCmeFilters } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getCmeFilters();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/filters error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
