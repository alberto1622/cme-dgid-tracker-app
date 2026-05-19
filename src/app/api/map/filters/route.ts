import { NextResponse } from "next/server";
import { getMapFilterOptions } from "@/api/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const options = await getMapFilterOptions();
    return NextResponse.json(options);
  } catch (error) {
    console.error("[api/map/filters]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
