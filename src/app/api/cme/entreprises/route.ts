import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getEntreprisesCME } from "@/api/cme-db";
import { VALID_TABLE_IDS } from "@/lib/join-registry";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;

    // Parse tables (comma-separated, validated against whitelist)
    let tables: string[] | undefined;
    const tablesParam = sp.get("tables");
    if (tablesParam) {
      tables = tablesParam
        .split(",")
        .map((t) => t.trim())
        .filter((t) => VALID_TABLE_IDS.includes(t));
    }

    // Parse joinKeys (JSON string → Record<string, string>)
    let joinKeys: Record<string, string> | undefined;
    const joinKeysParam = sp.get("joinKeys");
    if (joinKeysParam) {
      try {
        const parsed = JSON.parse(joinKeysParam);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          joinKeys = parsed as Record<string, string>;
        }
      } catch {
        // Invalid JSON — ignore, use defaults
      }
    }

    const data = await getEntreprisesCME({
      search: sp.get("search") ?? undefined,
      region: sp.get("region") ?? undefined,
      secteur: sp.get("secteur") ?? undefined,
      has_nicad: sp.get("has_nicad") ?? undefined,
      has_ninea_proprietaire: sp.get("has_ninea_proprietaire") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      order: (sp.get("order") as "asc" | "desc") ?? undefined,
      limit: sp.has("limit") ? parseInt(sp.get("limit")!) : undefined,
      offset: sp.has("offset") ? parseInt(sp.get("offset")!) : undefined,
      tables,
      joinKeys,
    });
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/entreprises error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
