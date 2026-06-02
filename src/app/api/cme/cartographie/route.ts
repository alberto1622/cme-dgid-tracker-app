import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUnifiedMapData, getUnifiedMapFilters } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;

    // If ?filters=1, return distinct filter values
    if (sp.get("filters") === "1") {
      const filters = await getUnifiedMapFilters();
      return NextResponse.json(filters);
    }

    const data = await getUnifiedMapData({
      risque: sp.get("risque") ?? undefined,
      fiscal: sp.get("fiscal") ?? undefined,
      commune: sp.get("commune") ?? undefined,
      region: sp.get("region") ?? undefined,
      type_acteur: sp.get("type_acteur") ?? undefined,
      annee_permis: sp.get("annee_permis") ?? undefined,
      etat_permis: sp.get("etat_permis") ?? undefined,
      type_travaux: sp.get("type_travaux") ?? undefined,
      risque_fiscal: sp.get("risque_fiscal") ?? undefined,
      source: sp.get("source") ?? undefined,
      search: sp.get("search") ?? undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/cartographie error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
