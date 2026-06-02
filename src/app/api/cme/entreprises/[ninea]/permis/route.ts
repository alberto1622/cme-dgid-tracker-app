import { NextResponse } from "next/server";
import { getPermisEntreprise } from "@/api/cme-db";

export async function GET(_req: Request, { params }: { params: Promise<{ ninea: string }> }) {
  try {
    const { ninea } = await params;
    const data = await getPermisEntreprise(ninea);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises/[ninea]/permis error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
