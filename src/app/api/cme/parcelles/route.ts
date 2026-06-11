import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getParcellesCMEMap } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const nicadsParam = sp.get("nicads");
    const data = await getParcellesCMEMap({
      risque: sp.get("risque") ?? undefined,
      fiscal: sp.get("fiscal") ?? undefined,
      commune: sp.get("commune") ?? undefined,
      type_acteur: sp.get("type_acteur") ?? undefined,
      region: sp.get("region") ?? undefined,
      nicad: sp.get("nicad") ?? undefined,
      nicads: nicadsParam
        ? nicadsParam.split(",").map((n) => n.trim()).filter(Boolean)
        : undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/parcelles error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
