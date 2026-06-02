import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getPermisData } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await getPermisData({
      annee: sp.get("annee") ?? undefined,
      type_travaux: sp.get("type_travaux") ?? undefined,
      usage: sp.get("usage") ?? undefined,
      etat: sp.get("etat") ?? undefined,
      risque_fiscal: sp.get("risque_fiscal") ?? undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
      offset: sp.has("offset") ? parseInt(sp.get("offset")!) : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/permis error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
