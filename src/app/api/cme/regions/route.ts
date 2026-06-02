import { NextResponse } from "next/server";
import { getCompletudeParRegion } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getCompletudeParRegion();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/regions error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
