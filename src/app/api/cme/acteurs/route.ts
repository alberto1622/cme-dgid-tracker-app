import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getActeursCme, getActeurFilters } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;

    // If ?filters=1, return filter options
    if (sp.get("filters") === "1") {
      const filters = await getActeurFilters();
      return NextResponse.json(filters);
    }

    const data = await getActeursCme({
      search: sp.get("search") ?? undefined,
      type_acteur: sp.get("type_acteur") ?? undefined,
      source_scraper: sp.get("source_scraper") ?? undefined,
      region: sp.get("region") ?? undefined,
      ville: sp.get("ville") ?? undefined,
      secteur_activite: sp.get("secteur_activite") ?? undefined,
      a_ninea: sp.get("a_ninea") ?? undefined,
      a_geolocalisation: sp.get("a_geolocalisation") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      order: (sp.get("order") as "asc" | "desc") ?? undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
      offset: sp.has("offset") ? parseInt(sp.get("offset")!) : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/acteurs error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
