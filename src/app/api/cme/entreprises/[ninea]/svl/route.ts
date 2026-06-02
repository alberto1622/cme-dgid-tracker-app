import { NextResponse } from "next/server";
import { getSvlDetails } from "@/api/cme-db";

export async function GET(_req: Request, { params }: { params: Promise<{ ninea: string }> }) {
  try {
    const { ninea } = await params;
    const data = await getSvlDetails(ninea);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises/[ninea]/svl error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
