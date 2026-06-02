import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getPermisMapData, getPermisMapFilters } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;

    // If ?filters=1, return distinct filter values
    if (sp.get("filters") === "1") {
      const filters = await getPermisMapFilters();
      return NextResponse.json(filters);
    }

    const data = await getPermisMapData({
      annee: sp.get("annee") ?? undefined,
      etat: sp.get("etat") ?? undefined,
      commune: sp.get("commune") ?? undefined,
      type_travaux: sp.get("type_travaux") ?? undefined,
      risque_fiscal: sp.get("risque_fiscal") ?? undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/permis/map error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
