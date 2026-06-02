import { NextResponse } from "next/server";
import { getEntrepriseByNinea } from "@/api/cme-db";

export async function GET(_req: Request, { params }: { params: Promise<{ ninea: string }> }) {
  try {
    const { ninea } = await params;
    const data = await getEntrepriseByNinea(ninea);
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises/[ninea] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
