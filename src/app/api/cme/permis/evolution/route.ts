import { NextResponse } from "next/server";
import { getPermisEvolution } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getPermisEvolution();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/permis/evolution error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
