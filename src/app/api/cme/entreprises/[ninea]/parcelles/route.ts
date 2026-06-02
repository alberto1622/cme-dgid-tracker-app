import { NextResponse } from "next/server";
import { getParcellesEntreprise } from "@/api/cme-db";

export async function GET(_req: Request, { params }: { params: Promise<{ ninea: string }> }) {
  try {
    const { ninea } = await params;
    const data = await getParcellesEntreprise(ninea);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises/[ninea]/parcelles error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
