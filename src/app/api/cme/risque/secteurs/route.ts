import { NextResponse } from "next/server";
import { getTopSecteurs } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getTopSecteurs();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/risque/secteurs error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
