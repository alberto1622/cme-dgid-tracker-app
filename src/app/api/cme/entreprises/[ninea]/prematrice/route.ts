import { NextResponse } from "next/server";
import { getPrematriceDetails } from "@/api/cme-db";

export async function GET(_req: Request, { params }: { params: Promise<{ ninea: string }> }) {
  try {
    const { ninea } = await params;
    const data = await getPrematriceDetails(ninea);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises/[ninea]/prematrice error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
