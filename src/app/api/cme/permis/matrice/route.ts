import { NextResponse } from "next/server";
import { getMatriceTravauxUsage } from "@/api/cme-db";

export async function GET() {
  try {
    const data = await getMatriceTravauxUsage();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/permis/matrice error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
