import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";

type QueryResult = { rows: unknown[] } | unknown[];

function toRows(result: unknown): Record<string, unknown>[] {
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as QueryResult & { rows: unknown[] }).rows)
  ) {
    return (result as { rows: Record<string, unknown>[] }).rows;
  }
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  return [];
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ entreprises: [], permis: [], parcelles: [] });
  }

  const pattern = `%${q}%`;
  const prefixPattern = `${q}%`;

  try {
    const [entreprises, permis, parcelles] = await Promise.all([
      db.execute(sql`
        SELECT
          numero_ninea           AS id,
          raison_sociale         AS title,
          CONCAT_WS(' · ',
            NULLIF(libelle_region, ''),
            NULLIF(libelle_macrosecteur, '')
          )                      AS subtitle,
          libelle_regime_juridique AS badge,
          present_sigtas, present_svl, present_prematrice
        FROM cme_schema.mart_data_smart_cme
        WHERE numero_ninea    ILIKE ${pattern}
           OR raison_sociale  ILIKE ${pattern}
           OR sigle           ILIKE ${pattern}
        ORDER BY
          CASE WHEN numero_ninea ILIKE ${prefixPattern}   THEN 0
               WHEN raison_sociale ILIKE ${prefixPattern} THEN 1
               ELSE 2 END,
          raison_sociale
        LIMIT 5
      `),

      db.execute(sql`
        SELECT
          numero_dossier           AS id,
          COALESCE(raison_sociale, numero_dossier) AS title,
          CONCAT_WS(' · ',
            NULLIF(commune, ''),
            NULLIF(type_travaux_simplifie, ''),
            NULLIF(etat_simplifie, '')
          )                        AS subtitle,
          etat_simplifie           AS badge,
          flag_risque_fiscal,
          annee_dossier
        FROM cme_schema.dim_teledac
        WHERE numero_dossier ILIKE ${pattern}
           OR raison_sociale ILIKE ${pattern}
           OR ninea          ILIKE ${pattern}
        ORDER BY
          CASE WHEN numero_dossier ILIKE ${prefixPattern} THEN 0 ELSE 1 END,
          annee_dossier DESC NULLS LAST
        LIMIT 5
      `),

      db.execute(sql`
        SELECT
          nicad   AS id,
          nicad   AS title,
          CONCAT_WS(' · ',
            NULLIF(commune, ''),
            NULLIF(titulaire, '')
          )       AS subtitle,
          commune AS badge
        FROM cme_schema.dim_cadastre
        WHERE nicad    ILIKE ${pattern}
           OR titulaire ILIKE ${pattern}
        ORDER BY
          CASE WHEN nicad ILIKE ${prefixPattern} THEN 0 ELSE 1 END,
          nicad
        LIMIT 5
      `),
    ]);

    return NextResponse.json({
      entreprises: toRows(entreprises),
      permis: toRows(permis),
      parcelles: toRows(parcelles),
    });
  } catch (error) {
    console.error("[API] search error:", error);
    return NextResponse.json({ entreprises: [], permis: [], parcelles: [] });
  }
}
