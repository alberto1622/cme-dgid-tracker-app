import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import {
  JOIN_REGISTRY,
  validateJoinKeys,
  type JoinTableDef,
} from "@/lib/join-registry";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QueryResult = { rows: any[] } | any[];

// Helper: extract .rows from db.execute() result (pg returns { rows: [...] })
// Also catches PostgreSQL error 42P01 (relation does not exist) → empty array
async function safeQuery<T>(query: Promise<QueryResult>): Promise<T[]> {
  try {
    const result = await query;
    // db.execute() with node-postgres returns { rows: [...] }
    if (
      result &&
      typeof result === "object" &&
      "rows" in result &&
      Array.isArray(result.rows)
    ) {
      return result.rows as T[];
    }
    // If it's already an array (some Drizzle versions)
    if (Array.isArray(result)) return result as T[];
    return [];
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "42P01") return []; // table does not exist
    throw err;
  }
}

async function safeQueryOne<T>(query: Promise<QueryResult>): Promise<T | null> {
  const rows = await safeQuery<T>(query);
  return rows[0] ?? null;
}

// ── Dashboard KPIs ──────────────────────────────────────────────────
export async function getDashboardKpis() {
  const rows = await safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        COUNT(*)::int AS "totalEntreprises",
        SUM(CASE WHEN present_sigtas THEN 1 ELSE 0 END)::int AS "nbSigtas",
        SUM(CASE WHEN present_svl THEN 1 ELSE 0 END)::int AS "nbSvl",
        SUM(CASE WHEN present_prematrice THEN 1 ELSE 0 END)::int AS "nbPrematrice",
        SUM(CASE WHEN trouve_scraping THEN 1 ELSE 0 END)::int AS "nbScraping",
        SUM(CASE WHEN a_parcelles THEN 1 ELSE 0 END)::int AS "nbAvecParcelles",
        SUM(COALESCE(nb_parcelles_total,0))::int AS "totalParcelles",
        SUM(COALESCE(nb_biens_prematrice,0))::int AS "totalBiensPrematrice",
        ROUND(AVG(score_presence_sources), 1) AS "scoreMoyenPresence"
      FROM cme_schema.mart_data_smart_cme
    `),
  );
  return (
    rows[0] ?? {
      totalEntreprises: 0,
      nbSigtas: 0,
      nbSvl: 0,
      nbPrematrice: 0,
      nbScraping: 0,
      nbAvecParcelles: 0,
      totalParcelles: 0,
      totalBiensPrematrice: 0,
      scoreMoyenPresence: 0,
    }
  );
}

// ── Complétude par région ────────────────────────────────────────────
export async function getCompletudeParRegion() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        libelle_region AS region,
        COUNT(*)::int AS total,
        SUM(CASE WHEN present_sigtas THEN 1 ELSE 0 END)::int AS sigtas,
        SUM(CASE WHEN present_svl THEN 1 ELSE 0 END)::int AS svl,
        SUM(CASE WHEN present_prematrice THEN 1 ELSE 0 END)::int AS prematrice,
        SUM(CASE WHEN a_parcelles THEN 1 ELSE 0 END)::int AS parcelles
      FROM cme_schema.mart_data_smart_cme
      GROUP BY libelle_region
      ORDER BY total DESC
    `),
  );
}

// ── Couverture par source ───────────────────────────────────────────
export async function getSourceCoverage() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT source, total::int, present::int
      FROM (
        SELECT 'ANSD' AS source, COUNT(*) AS total,
          SUM(CASE WHEN libelle_region IS NOT NULL AND libelle_localite IS NOT NULL THEN 1 ELSE 0 END) AS present
        FROM cme_schema.mart_data_smart_cme
        UNION ALL
        SELECT 'SIGTAS', COUNT(*),
          SUM(CASE WHEN present_sigtas THEN 1 ELSE 0 END)
        FROM cme_schema.mart_data_smart_cme
        UNION ALL
        SELECT 'SVL', COUNT(*),
          SUM(CASE WHEN present_svl THEN 1 ELSE 0 END)
        FROM cme_schema.mart_data_smart_cme
        UNION ALL
        SELECT 'PREMATRICE', COUNT(*),
          SUM(CASE WHEN present_prematrice THEN 1 ELSE 0 END)
        FROM cme_schema.mart_data_smart_cme
        UNION ALL
        SELECT 'SCRAPING',
          (SELECT COUNT(*) FROM cme_schema.mart_data_smart_cme),
          COUNT(*)
        FROM cme_schema.dim_acteur_cme
      ) sub
    `),
  );
}

// ── Distribution du score de complétude ─────────────────────────────
export async function getScoreDistribution() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      WITH scores AS (
        SELECT
          m.numero_ninea,
          (
            CASE WHEN m.present_sigtas THEN 1 ELSE 0 END
            + CASE WHEN m.present_svl THEN 1 ELSE 0 END
            + CASE WHEN m.present_prematrice THEN 1 ELSE 0 END
            + CASE WHEN EXISTS (
                SELECT 1 FROM cme_schema.dim_acteur_cme a WHERE a.ninea = m.numero_ninea
              ) THEN 1 ELSE 0 END
            + CASE WHEN EXISTS (
                SELECT 1
                FROM cme_schema.bridge_acteur_parcelle b
                JOIN cme_schema.dim_parcelle p ON p.nicad = b.nicad
                WHERE b.ninea = m.numero_ninea
              ) THEN 1 ELSE 0 END
          ) AS score
        FROM cme_schema.mart_data_smart_cme m
      )
      SELECT
        CASE
          WHEN score = 0 THEN '0 source'
          WHEN score = 1 THEN '1 source'
          WHEN score = 2 THEN '2 sources'
          ELSE '3+ sources'
        END AS bucket,
        COUNT(*)::int AS count
      FROM scores
      GROUP BY bucket
      ORDER BY bucket
    `),
  );
}

// ── Alertes count (données manquantes) ──────────────────────────────
export async function getAlertesCount() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        'sans_sigtas' AS type,
        COUNT(*) FILTER (WHERE NOT present_sigtas)::int AS count,
        'critique' AS severity
      FROM cme_schema.mart_data_smart_cme
      UNION ALL
      SELECT
        'sans_svl' AS type,
        COUNT(*) FILTER (WHERE NOT present_svl)::int AS count,
        'eleve' AS severity
      FROM cme_schema.mart_data_smart_cme
      UNION ALL
      SELECT
        'sans_parcelle' AS type,
        COUNT(*) FILTER (WHERE NOT a_parcelles)::int AS count,
        'moyen' AS severity
      FROM cme_schema.mart_data_smart_cme
      UNION ALL
      SELECT
        'aucune_source' AS type,
        COUNT(*) FILTER (WHERE COALESCE(score_presence_sources, 0) = 0)::int AS count,
        'critique' AS severity
      FROM cme_schema.mart_data_smart_cme
    `),
  );
}

// ── Entreprises CME list (filtrable, dynamic joins) ─────────────────
interface EntrepriseFilters {
  search?: string;
  region?: string;
  secteur?: string;
  has_nicad?: string;
  has_ninea_proprietaire?: string;
  limit?: number;
  offset?: number;
  sort?: string;
  order?: "asc" | "desc";
  tables?: string[];
  joinKeys?: Record<string, string>;
}

// ── Dynamic join SQL builder ────────────────────────────────────────
// All table/column names come from the hardcoded JOIN_REGISTRY — never from user input.

function buildJoinFragment(def: JoinTableDef, keyId: string): string {
  const keyDef = def.joinKeys.find((k) => k.key === keyId) ?? def.joinKeys[0];

  if (def.type === "simple") {
    return `LEFT JOIN ${def.schema} ${def.alias} ON ${def.alias}.${keyDef.localCol} = m.${keyDef.pivotCol}`;
  }

  if (def.type === "lateral") {
    let whereExpr: string;
    if (keyDef.viaBridge) {
      // Join via bridge sub-query (e.g. SVL by nicad_immeuble, TELEDAC by nicad)
      whereExpr = `${keyDef.localCol} IN (SELECT b.nicad FROM cme_schema.bridge_acteur_parcelle b WHERE b.ninea = m.numero_ninea)`;
    } else {
      whereExpr = `${keyDef.localCol} = m.${keyDef.pivotCol}`;
    }
    return `LEFT JOIN LATERAL (
      SELECT ${def.lateralSelect}
      FROM ${def.schema} _t
      WHERE _t.${whereExpr}
    ) ${def.alias} ON true`;
  }

  if (def.type === "bridge_lateral") {
    return `LEFT JOIN LATERAL (
      SELECT ${def.lateralSelect}
      FROM ${def.bridgeSchema} ${def.bridgeAlias}
      JOIN ${def.schema} a ON ${def.bridgeJoinExpr}
      WHERE ${def.bridgeAlias}.ninea = m.numero_ninea
    ) ${def.alias} ON true`;
  }

  return "";
}

function buildDynamicSelect(tables: string[]): string {
  const parts: string[] = [];
  for (const tableId of tables) {
    const def = JOIN_REGISTRY[tableId];
    if (!def) continue;
    for (const col of def.columns) {
      parts.push(`${col.expr} AS ${col.alias}`);
    }
  }
  return parts.length > 0 ? ",\n      " + parts.join(",\n      ") : "";
}

function buildDynamicJoins(
  tables: string[],
  validatedKeys: Record<string, string>,
): string {
  const parts: string[] = [];
  for (const tableId of tables) {
    const def = JOIN_REGISTRY[tableId];
    if (!def) continue;
    parts.push(
      buildJoinFragment(def, validatedKeys[tableId] ?? def.defaultKey),
    );
  }
  return parts.length > 0 ? "\n    " + parts.join("\n    ") : "";
}

export async function getEntreprisesCME(filters: EntrepriseFilters = {}) {
  const {
    search,
    region,
    secteur,
    // risque and fiscal are no longer available (mart computed fields removed)
    limit = 50,
    offset = 0,
    sort = "score_presence_sources",
    order = "desc",
    tables = [],
    joinKeys = {},
  } = filters;

  // Validate tables and keys against registry
  const validTables = tables.filter((t) => JOIN_REGISTRY[t]);
  const validatedKeys = validateJoinKeys(validTables, joinKeys);

  // Build WHERE dynamically using Drizzle sql tagged template for safe parameterization
  const conditions: ReturnType<typeof sql>[] = [];

  if (search) {
    const term = `%${search}%`;
    conditions.push(
      sql`(m.raison_sociale ILIKE ${term} OR m.numero_ninea ILIKE ${term})`,
    );
  }
  if (region) {
    conditions.push(sql`m.libelle_region = ${region}`);
  }
  if (secteur) {
    conditions.push(sql`m.libelle_macrosecteur = ${secteur}`);
  }
  if (filters.has_nicad === "true")
    conditions.push(sql`_parc.ninea IS NOT NULL`);
  if (filters.has_nicad === "false")
    conditions.push(sql`_parc.ninea IS NULL`);
  if (filters.has_ninea_proprietaire === "true")
    conditions.push(
      sql`EXISTS (SELECT 1 FROM cme_schema.dim_cadastre _c WHERE _c.ninea_proprietaire = m.numero_ninea)`,
    );
  if (filters.has_ninea_proprietaire === "false")
    conditions.push(
      sql`NOT EXISTS (SELECT 1 FROM cme_schema.dim_cadastre _c WHERE _c.ninea_proprietaire = m.numero_ninea)`,
    );

  const whereClause =
    conditions.length > 0
      ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
      : sql``;

  // Validate sort column — include dynamic columns from joined tables
  const allowedSorts: Record<string, string> = {
    score_presence_sources: "score_presence_sources",
    raison_sociale: "m.raison_sociale",
    capital: "m.capital",
    nb_parcelles_total: "nb_parcelles_total",
    nb_declarations_svl: "nb_declarations_svl",
    total_svl_fcfa: "total_svl_fcfa",
    nb_biens_prematrice: "nb_biens_prematrice",
  };
  // Add dynamic sort columns from active tables
  for (const tableId of validTables) {
    const def = JOIN_REGISTRY[tableId];
    if (!def) continue;
    for (const col of def.columns) {
      allowedSorts[col.alias] = col.expr;
    }
  }
  const sortExpr = allowedSorts[sort] ?? "score_presence_sources";
  const sortDir = order === "asc" ? sql`ASC` : sql`DESC`;

  // Build dynamic SELECT columns and JOIN fragments
  const dynamicSelect = buildDynamicSelect(validTables);
  // sql.raw is safe: all values come from the hardcoded registry
  const dynamicJoins = buildDynamicJoins(validTables, validatedKeys);

  const query = sql`
    WITH
      _svl_base AS (
        SELECT ninea,
          COUNT(*)::int AS nb_declarations,
          COUNT(DISTINCT annee)::int AS nb_annees,
          MAX(annee)::bigint AS derniere_annee,
          SUM(montant_annuel_fcfa) AS total_fcfa,
          SUM(COALESCE(salaire_total_senegalais_fcfa,0) + COALESCE(salaire_total_etrangers_fcfa,0)) AS masse_salariale,
          MAX(effectif_total)::bigint AS dernier_effectif
        FROM cme_schema.dim_svl WHERE ninea IS NOT NULL GROUP BY ninea
      ),
      _prem_base AS (
        SELECT ninea,
          COUNT(DISTINCT nicad)::int AS nb_biens,
          SUM(valeur_locative_fcfa) AS valeur_locative_totale,
          SUM(base_impot_fcfa) AS base_imposable_totale,
          SUM(montant_impot_fcfa) AS montant_impot_total
        FROM cme_schema.stg_prematrice WHERE ninea IS NOT NULL GROUP BY ninea
      ),
      _act_base AS (
        SELECT ninea,
          COUNT(*)::int AS nb_acteurs,
          STRING_AGG(DISTINCT type_acteur, ', ') AS types,
          BOOL_OR(est_promoteur) AS has_promoteur,
          BOOL_OR(est_sci) AS has_sci,
          ROUND(AVG(score_completude::numeric), 1) AS avg_completude
        FROM cme_schema.dim_acteur_cme WHERE ninea IS NOT NULL GROUP BY ninea
      ),
      _td_base AS (
        SELECT ninea,
          COUNT(*)::int AS nb_permis,
          COUNT(*) FILTER (WHERE etat_simplifie IN ('accordé','accorde','accordee'))::int AS nb_accordes,
          COUNT(*) FILTER (WHERE flag_risque_fiscal = true)::int AS nb_risque_fiscal,
          MAX(annee_dossier)::bigint AS derniere_annee,
          SUM(superficie_batie_m2) AS total_surface_batie
        FROM cme_schema.dim_teledac WHERE ninea IS NOT NULL GROUP BY ninea
      ),
      _parc_base AS (
        SELECT b.ninea,
          COUNT(DISTINCT b.nicad)::int AS nb_parcelles,
          STRING_AGG(DISTINCT c.commune, ', ') AS communes,
          SUM(c.valeur_locative_fcfa) AS valeur_locative_totale
        FROM cme_schema.bridge_acteur_parcelle b
        JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
        WHERE b.ninea IS NOT NULL GROUP BY b.ninea
      )
    SELECT
      m.numero_ninea,
      m.raison_sociale,
      m.sigle,
      m.libelle_regime_juridique,
      m.libelle_activite_principale,
      m.libelle_macrosecteur,
      m.capital,
      m.tranche_capital,
      m.libelle_region,
      m.libelle_localite,
      m.adresse AS adresse_ansd,
      m.nom,
      m.prenom,
      m.numero_cni,
      m.telephone,
      m.email AS email_ansd,
      m.libelle_centre_fiscal,
      m.libelle_regime_imposition,
      m.date_creation_entreprise,
      m.anciennete_entreprise_annees,
      COALESCE(_svl.nb_declarations, 0) AS nb_declarations_svl,
      _svl.nb_annees AS nb_annees_svl,
      _svl.derniere_annee AS derniere_annee_svl,
      COALESCE(_svl.total_fcfa, 0) AS total_svl_fcfa,
      COALESCE(_svl.masse_salariale, 0) AS masse_salariale_svl,
      _svl.dernier_effectif AS dernier_effectif_svl,
      CASE WHEN _sig.ninea IS NOT NULL THEN 1 ELSE 0 END AS nb_enregistrements_sigtas,
      _sig.libelle_centre AS centre_fiscal_sigtas,
      _sig.type_contribuable AS type_contribuable_sigtas,
      _sig.forme_juridique AS forme_juridique_sigtas,
      _sig.categorie_activite AS categorie_activite_sigtas,
      COALESCE(_prem.nb_biens, 0) AS nb_biens_prematrice,
      COALESCE(_prem.base_imposable_totale, 0) AS base_imposable_total_fcfa,
      COALESCE(_prem.valeur_locative_totale, 0) AS valeur_locative_totale_fcfa,
      _act.nb_acteurs AS act_nb_acteurs,
      _act.types AS act_types,
      _act.has_promoteur AS act_has_promoteur,
      _act.has_sci AS act_has_sci,
      _act.avg_completude AS act_avg_completude,
      COALESCE(_td.nb_permis, 0) AS nb_permis_construire,
      COALESCE(_td.nb_accordes, 0) AS td_nb_accordes,
      COALESCE(_td.nb_risque_fiscal, 0) AS td_nb_risque_fiscal,
      _td.derniere_annee AS td_derniere_annee,
      _td.total_surface_batie AS td_total_surface_batie,
      COALESCE(_parc.nb_parcelles, 0) AS nb_parcelles_total,
      COALESCE(_parc.nb_parcelles, 0) AS nb_parcelles,
      _parc.communes AS communes_parcelles,
      (_sig.ninea IS NOT NULL) AS present_sigtas,
      (_svl.ninea IS NOT NULL) AS present_svl,
      (_prem.ninea IS NOT NULL) AS present_prematrice,
      (_act.ninea IS NOT NULL) AS trouve_scraping,
      (_parc.ninea IS NOT NULL) AS a_parcelles,
      (
        CASE WHEN _sig.ninea IS NOT NULL THEN 1 ELSE 0 END +
        CASE WHEN _svl.ninea IS NOT NULL THEN 1 ELSE 0 END +
        CASE WHEN _prem.ninea IS NOT NULL THEN 1 ELSE 0 END +
        CASE WHEN _act.ninea IS NOT NULL THEN 1 ELSE 0 END +
        CASE WHEN _parc.ninea IS NOT NULL THEN 1 ELSE 0 END
      ) AS score_presence_sources,
      (COALESCE(_td.nb_permis, 0) > 0) AS a_permis_construire,
      NULL::text AS statut_fiscal,
      NULL::text AS categorie_risque,
      NULL::numeric AS score_risque_fraude,
      NULL::boolean AS alerte_absent_fiscal,
      NULL::boolean AS alerte_incoherence_adresse,
      NULL::boolean AS alerte_parcelle_sans_declaration,
      NULL::boolean AS presence_web,
      COUNT(*) OVER() AS total_count${sql.raw(dynamicSelect)}
    FROM cme_schema.dim_ansd m
    LEFT JOIN cme_schema.stg_sigtas _sig ON _sig.ninea = m.numero_ninea
    LEFT JOIN _svl_base _svl ON _svl.ninea = m.numero_ninea
    LEFT JOIN _prem_base _prem ON _prem.ninea = m.numero_ninea
    LEFT JOIN _act_base _act ON _act.ninea = m.numero_ninea
    LEFT JOIN _td_base _td ON _td.ninea = m.numero_ninea
    LEFT JOIN _parc_base _parc ON _parc.ninea = m.numero_ninea${sql.raw(dynamicJoins)}
    ${whereClause}
    ORDER BY ${sql.raw(sortExpr)} ${sortDir} NULLS LAST
    LIMIT ${limit} OFFSET ${offset}
  `;

  return safeQuery<Record<string, unknown>>(db.execute(query));
}

// ── Single entreprise by NINEA ──────────────────────────────────────
export async function getEntrepriseByNinea(ninea: string) {
  return safeQueryOne<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        m.numero_ninea, m.raison_sociale, m.sigle,
        m.libelle_regime_juridique, m.libelle_activite_principale, m.libelle_macrosecteur,
        m.capital, m.tranche_capital, m.libelle_region, m.libelle_localite,
        m.adresse AS adresse_ansd, m.nom, m.prenom, m.numero_cni,
        m.telephone, m.email AS email_ansd,
        m.libelle_centre_fiscal, m.libelle_regime_imposition,
        m.date_creation_entreprise, m.anciennete_entreprise_annees,
        COALESCE(_svl.nb_declarations, 0) AS nb_declarations_svl,
        _svl.nb_annees AS nb_annees_svl,
        _svl.derniere_annee AS derniere_annee_svl,
        COALESCE(_svl.total_fcfa, 0) AS total_svl_fcfa,
        COALESCE(_svl.masse_salariale, 0) AS masse_salariale_svl,
        _svl.dernier_effectif AS dernier_effectif_svl,
        CASE WHEN _sig.ninea IS NOT NULL THEN 1 ELSE 0 END AS nb_enregistrements_sigtas,
        _sig.libelle_centre AS centre_fiscal_sigtas,
        _sig.type_contribuable AS type_contribuable_sigtas,
        _sig.forme_juridique AS forme_juridique_sigtas,
        _sig.categorie_activite AS categorie_activite_sigtas,
        COALESCE(_prem.nb_biens, 0) AS nb_biens_prematrice,
        COALESCE(_prem.base_imposable_totale, 0) AS base_imposable_total_fcfa,
        COALESCE(_prem.valeur_locative_totale, 0) AS valeur_locative_totale_fcfa,
        _act.nb_acteurs AS act_nb_acteurs, _act.types AS act_types,
        _act.has_promoteur AS act_has_promoteur, _act.has_sci AS act_has_sci,
        _act.avg_completude AS act_avg_completude,
        COALESCE(_td.nb_permis, 0) AS nb_permis_construire,
        COALESCE(_td.nb_accordes, 0) AS td_nb_accordes,
        COALESCE(_td.nb_risque_fiscal, 0) AS td_nb_risque_fiscal,
        _td.derniere_annee AS td_derniere_annee,
        _td.total_surface_batie AS td_total_surface_batie,
        COALESCE(_parc.nb_parcelles, 0) AS nb_parcelles_total,
        COALESCE(_parc.nb_parcelles, 0) AS nb_parcelles,
        _parc.communes AS communes_parcelles,
        (_sig.ninea IS NOT NULL) AS present_sigtas,
        (_svl.ninea IS NOT NULL) AS present_svl,
        (_prem.ninea IS NOT NULL) AS present_prematrice,
        (_act.ninea IS NOT NULL) AS trouve_scraping,
        (_parc.ninea IS NOT NULL) AS a_parcelles,
        (
          CASE WHEN _sig.ninea IS NOT NULL THEN 1 ELSE 0 END +
          CASE WHEN _svl.ninea IS NOT NULL THEN 1 ELSE 0 END +
          CASE WHEN _prem.ninea IS NOT NULL THEN 1 ELSE 0 END +
          CASE WHEN _act.ninea IS NOT NULL THEN 1 ELSE 0 END +
          CASE WHEN _parc.ninea IS NOT NULL THEN 1 ELSE 0 END
        ) AS score_presence_sources,
        (COALESCE(_td.nb_permis, 0) > 0) AS a_permis_construire,
        NULL::text AS statut_fiscal, NULL::text AS categorie_risque,
        NULL::numeric AS score_risque_fraude,
        NULL::boolean AS alerte_absent_fiscal,
        NULL::boolean AS alerte_incoherence_adresse,
        NULL::boolean AS alerte_parcelle_sans_declaration,
        NULL::boolean AS presence_web
      FROM cme_schema.dim_ansd m
      LEFT JOIN cme_schema.stg_sigtas _sig ON _sig.ninea = m.numero_ninea
      LEFT JOIN LATERAL (
        SELECT ninea,
          COUNT(*)::int AS nb_declarations,
          COUNT(DISTINCT annee)::int AS nb_annees,
          MAX(annee)::bigint AS derniere_annee,
          SUM(montant_annuel_fcfa) AS total_fcfa,
          SUM(COALESCE(salaire_total_senegalais_fcfa,0) + COALESCE(salaire_total_etrangers_fcfa,0)) AS masse_salariale,
          MAX(effectif_total)::bigint AS dernier_effectif
        FROM cme_schema.dim_svl WHERE ninea = m.numero_ninea GROUP BY ninea
      ) _svl ON true
      LEFT JOIN LATERAL (
        SELECT ninea,
          COUNT(DISTINCT nicad)::int AS nb_biens,
          SUM(valeur_locative_fcfa) AS valeur_locative_totale,
          SUM(base_impot_fcfa) AS base_imposable_totale,
          SUM(montant_impot_fcfa) AS montant_impot_total
        FROM cme_schema.stg_prematrice WHERE ninea = m.numero_ninea GROUP BY ninea
      ) _prem ON true
      LEFT JOIN LATERAL (
        SELECT ninea,
          COUNT(*)::int AS nb_acteurs,
          STRING_AGG(DISTINCT type_acteur, ', ') AS types,
          BOOL_OR(est_promoteur) AS has_promoteur,
          BOOL_OR(est_sci) AS has_sci,
          ROUND(AVG(score_completude::numeric), 1) AS avg_completude
        FROM cme_schema.dim_acteur_cme WHERE ninea = m.numero_ninea GROUP BY ninea
      ) _act ON true
      LEFT JOIN LATERAL (
        SELECT ninea,
          COUNT(*)::int AS nb_permis,
          COUNT(*) FILTER (WHERE etat_simplifie IN ('accordé','accorde','accordee'))::int AS nb_accordes,
          COUNT(*) FILTER (WHERE flag_risque_fiscal = true)::int AS nb_risque_fiscal,
          MAX(annee_dossier)::bigint AS derniere_annee,
          SUM(superficie_batie_m2) AS total_surface_batie
        FROM cme_schema.dim_teledac WHERE ninea = m.numero_ninea GROUP BY ninea
      ) _td ON true
      LEFT JOIN LATERAL (
        SELECT b.ninea,
          COUNT(DISTINCT b.nicad)::int AS nb_parcelles,
          STRING_AGG(DISTINCT c.commune, ', ') AS communes,
          SUM(c.valeur_locative_fcfa) AS valeur_locative_totale
        FROM cme_schema.bridge_acteur_parcelle b
        JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
        WHERE b.ninea = m.numero_ninea GROUP BY b.ninea
      ) _parc ON true
      WHERE m.numero_ninea = ${ninea}
    `),
  );
}

// ── Parcelles of an entreprise ──────────────────────────────────────
export async function getParcellesEntreprise(ninea: string) {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        c.nicad, c.commune, c.region, c.quartier,
        c.surface_parcelle_m2, c.valeur_locative_fcfa,
        c.valeur_locative_retenue_fcfa,
        c.type_parcelle,
        c.titulaire, c.occupant,
        c.cni_proprietaire, c.ninea_proprietaire,
        c.raison_sociale_proprietaire, c.activite_proprietaire,
        c.nb_biens, c.nb_locataires, c.total_loyers_fcfa,
        c.est_copropriete, c.nombre_lots_copropriete,
        c.a_matrice, c.a_ninea_proprietaire,
        c.score_completude_parcelle,
        NULL::text AS statut_fiscal,
        NULL::text AS categorie_risque,
        NULL::numeric AS score_risque_fraude,
        ST_AsGeoJSON(c.geom)::text AS geometry_geojson,
        COALESCE(loc_agg.locataires, '[]'::json) AS locataires
      FROM cme_schema.bridge_acteur_parcelle b
      JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
      LEFT JOIN LATERAL (
        SELECT json_agg(lsub ORDER BY lsub.loyer_annuel_locataire_fcfa DESC NULLS LAST) AS locataires
        FROM (
          SELECT
            loc.id_locataire,
            loc.nom_complet_locataire,
            loc.type_occupant,
            loc.loyer_annuel_locataire_fcfa,
            loc.nombre_pieces_locataire,
            loc.activite_economique_locataire,
            loc.type_bien,
            loc.usage,
            loc.date_signature_contrat,
            loc.type_contrat
          FROM cme_schema.dim_matrice_cadastrale loc
          WHERE loc.nicad = c.nicad AND loc.a_locataire = true
        ) lsub
      ) loc_agg ON true
      WHERE b.ninea = ${ninea}
      ORDER BY c.nicad
    `),
  );
}

// ── Permis of an entreprise ─────────────────────────────────────────
export async function getPermisEntreprise(ninea: string) {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        numero_dossier, date_dossier, annee_dossier,
        commune, type_travaux_simplifie, usage_simplifie,
        nombre_niveaux, superficie_batie_m2, etat_simplifie,
        flag_risque_fiscal
      FROM cme_schema.dim_teledac
      WHERE ninea = ${ninea}
      ORDER BY annee_dossier DESC, date_dossier DESC
    `),
  );
}

// ── Heatmap: region × secteur ───────────────────────────────────────
export async function getHeatmapData() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        libelle_region AS region,
        libelle_macrosecteur AS secteur,
        COUNT(*)::int AS count,
        ROUND(AVG(COALESCE(score_risque_fraude, 0)), 1) AS "avgScore"
      FROM cme_schema.mart_data_smart_cme
      GROUP BY libelle_region, libelle_macrosecteur
      HAVING COUNT(*) > 0
      ORDER BY "avgScore" DESC
    `),
  );
}

// ── Score histogram ─────────────────────────────────────────────────
export async function getScoreHistogram() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        CASE
          WHEN score_risque_fraude < 10 THEN '0-9'
          WHEN score_risque_fraude < 20 THEN '10-19'
          WHEN score_risque_fraude < 30 THEN '20-29'
          WHEN score_risque_fraude < 40 THEN '30-39'
          WHEN score_risque_fraude < 50 THEN '40-49'
          WHEN score_risque_fraude < 60 THEN '50-59'
          WHEN score_risque_fraude < 70 THEN '60-69'
          WHEN score_risque_fraude < 80 THEN '70-79'
          WHEN score_risque_fraude < 90 THEN '80-89'
          ELSE '90-100'
        END AS bin,
        COUNT(*)::int AS count
      FROM cme_schema.mart_data_smart_cme
      WHERE score_risque_fraude IS NOT NULL
      GROUP BY bin
      ORDER BY bin
    `),
  );
}

// ── Top secteurs by risk ────────────────────────────────────────────
export async function getTopSecteurs() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        libelle_macrosecteur AS secteur,
        COUNT(*)::int AS total,
        SUM(CASE WHEN categorie_risque = 'critique' THEN 1 ELSE 0 END)::int AS critique,
        SUM(CASE WHEN categorie_risque = 'eleve' THEN 1 ELSE 0 END)::int AS eleve,
        SUM(CASE WHEN categorie_risque = 'moyen' THEN 1 ELSE 0 END)::int AS moyen,
        SUM(CASE WHEN categorie_risque = 'faible' THEN 1 ELSE 0 END)::int AS faible,
        ROUND(AVG(COALESCE(score_risque_fraude, 0)), 1) AS "avgScore"
      FROM cme_schema.mart_data_smart_cme
      WHERE libelle_macrosecteur IS NOT NULL
      GROUP BY libelle_macrosecteur
      ORDER BY critique DESC, eleve DESC
      LIMIT 10
    `),
  );
}

// ── Acteurs immobiliers stats ────────────────────────────────────────
export async function getActeursImmoStats() {
  const [kpis, parType] = await Promise.all([
    safeQueryOne<Record<string, unknown>>(
      db.execute(sql`
        SELECT
          COUNT(*)::int AS "totalActeurs",
          SUM(CASE WHEN a_ninea THEN 1 ELSE 0 END)::int AS "nbAvecNinea",
          SUM(CASE WHEN a_geolocalisation THEN 1 ELSE 0 END)::int AS "nbGeolocalises",
          ROUND(AVG(score_completude::numeric), 1) AS "completudeMoyenne",
          SUM(COALESCE(nombre_parcelles, 0))::int AS "totalParcelles",
          SUM(COALESCE(nombre_biens, 0))::int AS "totalBiens",
          ROUND(AVG(score_presence::numeric), 1) AS "presenceMoyenne"
        FROM cme_schema.dim_acteur_cme
      `),
    ),
    safeQuery<Record<string, unknown>>(
      db.execute(sql`
        SELECT
          type_acteur AS type,
          COUNT(*)::int AS count,
          SUM(CASE WHEN a_ninea THEN 1 ELSE 0 END)::int AS "avecNinea",
          SUM(CASE WHEN a_geolocalisation THEN 1 ELSE 0 END)::int AS geolocalises
        FROM cme_schema.dim_acteur_cme
        WHERE type_acteur IS NOT NULL
        GROUP BY type_acteur
        ORDER BY count DESC
      `),
    ),
  ]);
  return {
    kpis: kpis ?? {
      totalActeurs: 0,
      nbAvecNinea: 0,
      nbGeolocalises: 0,
      completudeMoyenne: 0,
      totalParcelles: 0,
      totalBiens: 0,
      presenceMoyenne: 0,
    },
    parType,
  };
}

// ── Acteurs CME list (filtrable) ────────────────────────────────
interface ActeurCmeFilters {
  search?: string;
  type_acteur?: string;
  source_scraper?: string;
  region?: string;
  ville?: string;
  secteur_activite?: string;
  a_ninea?: string;
  a_geolocalisation?: string;
  limit?: number;
  offset?: number;
  sort?: string;
  order?: "asc" | "desc";
}

export async function getActeursCme(filters: ActeurCmeFilters = {}) {
  const {
    search,
    type_acteur,
    source_scraper,
    region,
    ville,
    secteur_activite,
    a_ninea,
    a_geolocalisation,
    limit = 50,
    offset = 0,
    sort = "score_completude",
    order = "desc",
  } = filters;

  const conditions: ReturnType<typeof sql>[] = [];

  if (search) {
    const term = `%${search}%`;
    conditions.push(
      sql`(denomination ILIKE ${term} OR ninea ILIKE ${term} OR enseigne ILIKE ${term} OR sigle ILIKE ${term})`,
    );
  }
  if (type_acteur) {
    conditions.push(sql`type_acteur = ${type_acteur}`);
  }
  if (source_scraper) {
    conditions.push(sql`source_scraper = ${source_scraper}`);
  }
  if (region) {
    conditions.push(sql`region = ${region}`);
  }
  if (ville) {
    conditions.push(sql`ville = ${ville}`);
  }
  if (secteur_activite) {
    conditions.push(sql`secteur_activite = ${secteur_activite}`);
  }
  if (a_ninea === "true") {
    conditions.push(sql`a_ninea = true`);
  } else if (a_ninea === "false") {
    conditions.push(sql`a_ninea = false`);
  }
  if (a_geolocalisation === "true") {
    conditions.push(sql`a_geolocalisation = true`);
  } else if (a_geolocalisation === "false") {
    conditions.push(sql`a_geolocalisation = false`);
  }

  const whereClause =
    conditions.length > 0
      ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
      : sql``;

  const allowedSorts: Record<string, string> = {
    score_completude: "score_completude",
    denomination: "denomination",
    type_acteur: "type_acteur",
    source_scraper: "source_scraper",
    region: "region",
    capital: "capital",
    nombre_parcelles: "nombre_parcelles",
    score_presence: "score_presence",
  };
  const sortCol = allowedSorts[sort] ?? "score_completude";
  const sortDir = order === "asc" ? sql`ASC` : sql`DESC`;

  const query = sql`
    SELECT a.*,
      COUNT(*) OVER() AS total_count,
      COALESCE(td.nb_permis_teledac, 0) AS nb_permis_teledac,
      COALESCE(td.nb_permis_accordes, 0) AS nb_permis_accordes,
      COALESCE(td.nb_risque_fiscal, 0) AS nb_risque_fiscal,
      td.derniere_annee_permis
    FROM cme_schema.dim_acteur_cme a
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*)::int AS nb_permis_teledac,
        COUNT(*) FILTER (WHERE t.etat_simplifie = 'accordé')::int AS nb_permis_accordes,
        COUNT(*) FILTER (WHERE t.flag_risque_fiscal = true)::int AS nb_risque_fiscal,
        MAX(t.annee_dossier) AS derniere_annee_permis
      FROM cme_schema.dim_teledac t
      WHERE t.telephone IS NOT NULL
        AND t.telephone <> ''
        AND (
          t.telephone = a.telephone1
          OR t.telephone = a.telephone2
          OR t.telephone = a.telephone3
        )
    ) td ON true
    ${whereClause}
    ORDER BY ${sql.raw("a." + sortCol)} ${sortDir} NULLS LAST
    LIMIT ${limit} OFFSET ${offset}
  `;

  return safeQuery<Record<string, unknown>>(db.execute(query));
}

// ── Single acteur by actor_id ───────────────────────────────────
export async function getActeurById(actorId: string) {
  return safeQueryOne<Record<string, unknown>>(
    db.execute(sql`
      SELECT * FROM cme_schema.dim_acteur_cme WHERE actor_id = ${actorId}
    `),
  );
}

// ── Parcelles of an acteur (via bridge) ─────────────────────────
export async function getActeurParcelles(actorId: string) {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        c.nicad, c.commune, c.region, c.surface_parcelle_m2,
        c.valeur_locative_fcfa, c.type_parcelle, c.titulaire,
        c.nb_biens, c.total_loyers_fcfa,
        b.methode_lien, b.confiance,
        ST_AsGeoJSON(c.geom)::text AS geometry_geojson
      FROM cme_schema.bridge_acteur_parcelle b
      JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
      WHERE b.actor_id = ${actorId}
      ORDER BY c.nicad
    `),
  );
}

// ── Acteur filters (distinct values) ────────────────────────────
export async function getActeurFilters() {
  const [types, sources, regions, villes, secteurs] = await Promise.all([
    safeQuery<{ value: string }>(
      db.execute(sql`
      SELECT DISTINCT type_acteur AS value
      FROM cme_schema.dim_acteur_cme
      WHERE type_acteur IS NOT NULL
      ORDER BY value
    `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
      SELECT DISTINCT source_scraper AS value
      FROM cme_schema.dim_acteur_cme
      WHERE source_scraper IS NOT NULL
      ORDER BY value
    `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
      SELECT DISTINCT region AS value
      FROM cme_schema.dim_acteur_cme
      WHERE region IS NOT NULL
      ORDER BY value
    `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
      SELECT DISTINCT ville AS value
      FROM cme_schema.dim_acteur_cme
      WHERE ville IS NOT NULL
      ORDER BY value
      LIMIT 100
    `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
      SELECT DISTINCT secteur_activite AS value
      FROM cme_schema.dim_acteur_cme
      WHERE secteur_activite IS NOT NULL
      ORDER BY value
    `),
    ),
  ]);
  return {
    types: types.map((t) => t.value),
    sources: sources.map((s) => s.value),
    regions: regions.map((r) => r.value),
    villes: villes.map((v) => v.value),
    secteurs: secteurs.map((s) => s.value),
  };
}

// ── Presence multi-sources ──────────────────────────────────────────
export async function getPresenceMultisources() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT source, present::int, absent::int
      FROM (
        SELECT 'ANSD' AS source,
          COUNT(*) FILTER (WHERE est_present_ansd),
          COUNT(*) FILTER (WHERE NOT est_present_ansd)
        FROM cme_schema.dim_acteur_cme
        UNION ALL
        SELECT 'SIGTAS',
          COUNT(*) FILTER (WHERE est_present_sigtas),
          COUNT(*) FILTER (WHERE NOT est_present_sigtas)
        FROM cme_schema.dim_acteur_cme
        UNION ALL
        SELECT 'SVL',
          COUNT(*) FILTER (WHERE est_present_svl),
          COUNT(*) FILTER (WHERE NOT est_present_svl)
        FROM cme_schema.dim_acteur_cme
      ) sub
    `),
  );
}

// ── Résolution NINEA / NICAD / dénomination → liste de NiCADs ────────
export async function resolveNicadsBySearch(q: string): Promise<string[]> {
  if (!q || q.trim().length < 2) return [];
  const pattern = `%${q.trim()}%`;
  const rows = await safeQuery<{ nicad: string }>(
    db.execute(sql`
      SELECT DISTINCT nicad FROM (
        -- Recherche directe par NICAD ou titulaire ou NINEA propriétaire
        SELECT c.nicad
        FROM cme_schema.dim_cadastre c
        WHERE c.nicad              ILIKE ${pattern}
           OR c.ninea_proprietaire ILIKE ${pattern}
           OR c.titulaire          ILIKE ${pattern}

        UNION

        -- Recherche via acteurs (NINEA, dénomination, enseigne)
        SELECT b.nicad
        FROM cme_schema.bridge_acteur_parcelle b
        JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
        WHERE a.ninea        ILIKE ${pattern}
           OR a.denomination ILIKE ${pattern}
           OR a.enseigne     ILIKE ${pattern}

        UNION

        -- Recherche via entreprises CME (raison sociale)
        SELECT b.nicad
        FROM cme_schema.bridge_acteur_parcelle b
        JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
        JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
        WHERE m.numero_ninea   ILIKE ${pattern}
           OR m.raison_sociale ILIKE ${pattern}
      ) sub
      WHERE nicad IS NOT NULL
      LIMIT 100
    `),
  );
  return rows.map((r) => r.nicad);
}

// ── Parcelles for map ───────────────────────────────────────────────
interface ParcelleMapFilters {
  risque?: string;
  fiscal?: string;
  commune?: string;
  type_acteur?: string;
  region?: string;
  nicad?: string;
  nicads?: string[];
  limit?: number;
}

// Shared SELECT body for single/multi NICAD direct queries
const PARCELLE_SELECT_BODY = sql`
  SELECT
    c.nicad, c.commune, c.region, c.departement AS cadastre_departement,
    c.arrondissement, c.quartier,
    c.surface_parcelle_m2, c.valeur_locative_fcfa, c.type_parcelle,
    c.titulaire, c.occupant,
    c.cni_proprietaire, c.ninea_proprietaire,
    c.raison_sociale_proprietaire, c.activite_proprietaire,
    c.nb_biens, c.nb_locataires, c.total_loyers_fcfa,
    c.valeur_locative_retenue_fcfa,
    c.est_copropriete, c.nombre_lots_copropriete,
    c.a_matrice, c.a_lien_ansd, c.a_ninea_proprietaire,
    c.score_completude_parcelle,
    ST_AsGeoJSON(c.geom)::text AS geometry_geojson,
    COALESCE(agg.acteurs, '[]'::json) AS acteurs,
    COALESCE(perm.permis, '[]'::json) AS permis,
    COALESCE(loc_agg.locataires, '[]'::json) AS locataires
  FROM matching_nicads mn
  JOIN cme_schema.dim_cadastre c ON c.nicad = mn.nicad
  LEFT JOIN LATERAL (
    SELECT json_agg(sub ORDER BY sub.denomination) AS acteurs
    FROM (
      SELECT a.actor_id, a.denomination, a.ninea, a.type_acteur,
             a.est_agence, a.est_promoteur, a.est_constructeur, a.est_sci, a.est_programme,
             a.telephone1, a.telephone2, a.telephone3, a.email,
             a.score_completude, a.score_presence,
             a.est_present_ansd, a.est_present_sigtas, a.est_present_svl,
             a.a_ninea, a.a_telephone, a.a_email, a.a_geolocalisation, a.a_adresse, a.a_nicad,
             m.raison_sociale, m.numero_ninea
      FROM cme_schema.bridge_acteur_parcelle b
      JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
      LEFT JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
      WHERE b.nicad = c.nicad
    ) sub
  ) agg ON true
  LEFT JOIN LATERAL (
    SELECT json_agg(psub) AS permis
    FROM (
      SELECT pc.numero_dossier, pc.annee_dossier, pc.type_travaux_simplifie,
             pc.usage_simplifie, pc.etat_simplifie, pc.superficie_batie_m2,
             pc.flag_risque_fiscal,
             pc.parcelle_trouvee_cadastre, pc.entreprise_trouvee_cme
      FROM cme_schema.dim_teledac pc
      WHERE pc.nicad = c.nicad
    ) psub
  ) perm ON true
  LEFT JOIN LATERAL (
    SELECT json_agg(lsub ORDER BY lsub.loyer_annuel_locataire_fcfa DESC NULLS LAST) AS locataires
    FROM (
      SELECT loc.id_locataire, loc.nom_complet_locataire,
             loc.type_occupant, loc.loyer_annuel_locataire_fcfa,
             loc.nombre_pieces_locataire, loc.activite_economique_locataire,
             loc.type_bien, loc.usage, loc.date_signature_contrat, loc.type_contrat
      FROM cme_schema.dim_matrice_cadastrale loc
      WHERE loc.nicad = c.nicad AND loc.a_locataire = true
    ) lsub
  ) loc_agg ON true
`;

export async function getParcellesCMEMap(filters: ParcelleMapFilters = {}) {
  const limit = filters.limit ?? 1000;

  // Multiple NiCADs (from query panel multi-result)
  if (filters.nicads && filters.nicads.length > 0) {
    const nicadList = filters.nicads.map((n) => sql`${n}`);
    return safeQuery<Record<string, unknown>>(
      db.execute(sql`
        WITH matching_nicads AS (
          SELECT nicad FROM cme_schema.dim_cadastre
          WHERE nicad IN (${sql.join(nicadList, sql`, `)}) AND geom IS NOT NULL
        )
        ${PARCELLE_SELECT_BODY}
      `),
    );
  }

  // When a specific NICAD is requested, bypass the bridge and fetch directly
  if (filters.nicad) {
    const nicad = filters.nicad;
    return safeQuery<Record<string, unknown>>(
      db.execute(sql`
        WITH matching_nicads AS (
          SELECT nicad FROM cme_schema.dim_cadastre
          WHERE nicad = ${nicad} AND geom IS NOT NULL
          LIMIT 1
        )
        ${PARCELLE_SELECT_BODY}
      `),
    );
  }

  // Separate parcelle-level vs acteur-level filters
  const filterConditions: ReturnType<typeof sql>[] = [];
  if (filters.risque)
    filterConditions.push(sql`m.categorie_risque = ${filters.risque}`);
  if (filters.fiscal)
    filterConditions.push(sql`m.statut_fiscal = ${filters.fiscal}`);
  if (filters.commune)
    filterConditions.push(sql`c.commune = ${filters.commune}`);
  if (filters.type_acteur)
    filterConditions.push(sql`a.type_acteur = ${filters.type_acteur}`);
  if (filters.region) filterConditions.push(sql`c.region = ${filters.region}`);

  const whereClause =
    filterConditions.length > 0
      ? sql`AND ${sql.join(filterConditions, sql` AND `)}`
      : sql``;


  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      WITH matching_nicads AS (
        SELECT DISTINCT b.nicad
        FROM cme_schema.bridge_acteur_parcelle b
        JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
        JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
        LEFT JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
        WHERE c.geom IS NOT NULL
        ${whereClause}
      )
      SELECT
        c.nicad, c.commune, c.region, c.departement AS cadastre_departement,
        c.arrondissement, c.quartier,
        c.surface_parcelle_m2, c.valeur_locative_fcfa, c.type_parcelle,
        c.titulaire, c.occupant,
        c.cni_proprietaire, c.ninea_proprietaire,
        c.raison_sociale_proprietaire, c.activite_proprietaire,
        c.nb_biens, c.nb_locataires, c.total_loyers_fcfa,
        c.valeur_locative_retenue_fcfa,
        c.est_copropriete, c.nombre_lots_copropriete,
        c.a_matrice, c.a_lien_ansd, c.a_ninea_proprietaire,
        c.score_completude_parcelle,
        ST_AsGeoJSON(c.geom)::text AS geometry_geojson,
        COALESCE(agg.acteurs, '[]'::json) AS acteurs,
        COALESCE(perm.permis, '[]'::json) AS permis,
        COALESCE(loc_agg.locataires, '[]'::json) AS locataires
      FROM matching_nicads mn
      JOIN cme_schema.dim_cadastre c ON c.nicad = mn.nicad
      LEFT JOIN LATERAL (
        SELECT json_agg(sub) AS acteurs
        FROM (
          SELECT
            a.actor_id, a.denomination, a.type_acteur, a.ninea, a.source_scraper,
            a.enseigne, a.sigle, a.origine,
            a.telephone1, a.telephone2, a.telephone3, a.email, a.url_profil,
            a.adresse, a.localite, a.ville, a.departement,
            a.region AS acteur_region, a.latitude, a.longitude,
            a.activite, a.secteur_activite, a.forme_juridique,
            a.capital AS acteur_capital,
            a.centre_fiscal, a.regime_fiscal, a.nicad_principal,
            a.nombre_biens, a.nombre_parcelles,
            a.score_completude, a.score_presence,
            a.a_ninea, a.a_telephone, a.a_email, a.a_adresse,
            a.a_geolocalisation, a.a_nicad,
            a.est_present_cme, a.est_present_ansd, a.est_present_sigtas,
            a.est_present_svl, a.est_present_scraper,
            a.est_promoteur, a.est_agence, a.est_constructeur,
            a.est_sci, a.est_programme,
            a.description,
            b.methode_lien, b.confiance,
            m.statut_fiscal, m.categorie_risque, m.score_risque_fraude,
            m.raison_sociale, m.numero_ninea,
            m.present_sigtas, m.present_svl, m.present_prematrice,
            m.trouve_scraping, m.a_parcelles,
            m.score_presence_sources,
            m.nb_parcelles_total, m.nb_biens_prematrice,
            m.capital AS mart_capital, m.tranche_capital,
            m.libelle_region, m.libelle_localite, m.libelle_macrosecteur
          FROM cme_schema.bridge_acteur_parcelle b
          JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
          LEFT JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
          WHERE b.nicad = c.nicad
        ) sub
      ) agg ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(psub ORDER BY psub.annee_dossier DESC, psub.date_dossier DESC) AS permis
        FROM (
          SELECT
            pc.numero_dossier, pc.etat_dossier, pc.etat_simplifie,
            pc.date_dossier, pc.annee_dossier,
            pc.type_foncier, pc.titre_foncier,
            pc.superficie_parcelle_m2 AS permis_superficie_m2,
            pc.assise_au_sol_m2, pc.superficie_batie_m2,
            pc.nombre_niveaux, pc.usage_simplifie,
            pc.type_travaux, pc.type_travaux_simplifie,
            pc.type_batiment,
            pc.prenom_nom AS demandeur_nom, pc.telephone AS demandeur_tel,
            pc.email AS demandeur_email,
            pc.pour_compte_de, pc.type_demandeur,
            pc.numero_cni AS demandeur_cni, pc.ninea AS permis_ninea,
            pc.raison_sociale AS permis_raison_sociale,
            pc.nom_commercial, pc.numero_rccm,
            pc.est_personne_morale,
            pc.flag_risque_fiscal,
            pc.parcelle_trouvee_cadastre, pc.entreprise_trouvee_cme
          FROM cme_schema.dim_teledac pc
          WHERE pc.nicad = c.nicad
        ) psub
      ) perm ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(lsub ORDER BY lsub.loyer_annuel_locataire_fcfa DESC NULLS LAST) AS locataires
        FROM (
          SELECT
            loc.id_locataire,
            loc.nom_complet_locataire,
            loc.type_occupant,
            loc.loyer_annuel_locataire_fcfa,
            loc.nombre_pieces_locataire,
            loc.activite_economique_locataire,
            loc.type_bien,
            loc.usage,
            loc.date_signature_contrat,
            loc.type_contrat
          FROM cme_schema.dim_matrice_cadastrale loc
          WHERE loc.nicad = c.nicad AND loc.a_locataire = true
        ) lsub
      ) loc_agg ON true
      LIMIT ${limit}
    `),
  );
}

// ── Distinct filters values ─────────────────────────────────────────
export async function getCmeFilters() {
  const [regions, secteurs, communes, types_acteur, regions_cadastre] =
    await Promise.all([
      safeQuery<{ value: string }>(
        db.execute(sql`
      SELECT DISTINCT libelle_region AS value
      FROM cme_schema.dim_ansd
      WHERE libelle_region IS NOT NULL
      ORDER BY value
    `),
      ),
      safeQuery<{ value: string }>(
        db.execute(sql`
      SELECT DISTINCT libelle_macrosecteur AS value
      FROM cme_schema.dim_ansd
      WHERE libelle_macrosecteur IS NOT NULL
      ORDER BY value
    `),
      ),
      safeQuery<{ value: string }>(
        db.execute(sql`
      SELECT DISTINCT libelle_localite AS value
      FROM cme_schema.dim_ansd
      WHERE libelle_localite IS NOT NULL
      ORDER BY value
    `),
      ),
      safeQuery<{ value: string }>(
        db.execute(sql`
      SELECT DISTINCT type_acteur AS value
      FROM cme_schema.dim_acteur_cme
      WHERE type_acteur IS NOT NULL
      ORDER BY value
    `),
      ),
      safeQuery<{ value: string }>(
        db.execute(sql`
      SELECT DISTINCT region AS value
      FROM cme_schema.dim_cadastre
      WHERE region IS NOT NULL
      ORDER BY value
    `),
      ),
    ]);
  return {
    regions: regions.map((r) => r.value),
    secteurs: secteurs.map((s) => s.value),
    communes: communes.map((c) => c.value),
    types_acteur: types_acteur.map((t) => t.value),
    regions_cadastre: regions_cadastre.map((r) => r.value),
  };
}

// ── Permis KPIs ─────────────────────────────────────────────────────
export async function getPermisKpis() {
  const row = await safeQueryOne<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        COUNT(*)::int AS "totalPermis",
        COALESCE(SUM(superficie_batie_m2), 0)::bigint AS "totalSurfaceBatie",
        SUM(CASE WHEN type_foncier IS NOT NULL AND LOWER(TRIM(type_foncier)) LIKE '%bail%' THEN 1 ELSE 0 END)::int AS "nbBail",
        SUM(CASE WHEN type_foncier IS NOT NULL AND LOWER(TRIM(type_foncier)) LIKE '%titre%' THEN 1 ELSE 0 END)::int AS "nbTitreFoncier",
        SUM(CASE WHEN LOWER(TRIM(etat_simplifie)) IN ('accordé', 'accorde', 'accordee') THEN 1 ELSE 0 END)::int AS "nbAccorde",
        SUM(CASE WHEN LOWER(TRIM(etat_simplifie)) IN ('refusé', 'refuse', 'refusée') THEN 1 ELSE 0 END)::int AS "nbRefuse"
      FROM cme_schema.dim_teledac
    `),
  );
  return (
    row ?? {
      totalPermis: 0,
      totalSurfaceBatie: 0,
      nbBail: 0,
      nbTitreFoncier: 0,
      nbAccorde: 0,
      nbRefuse: 0,
    }
  );
}

// ── Distinct etat_simplifie values (debug helper) ───────────────────
export async function getPermisDistinctEtats() {
  return safeQuery<{ etat: string; count: number }>(
    db.execute(sql`
      SELECT etat_simplifie AS etat, COUNT(*)::int AS count
      FROM cme_schema.dim_teledac
      WHERE etat_simplifie IS NOT NULL
      GROUP BY etat_simplifie
      ORDER BY count DESC
    `),
  );
}

// ── Permis data ─────────────────────────────────────────────────────
interface PermisFilters {
  annee?: string;
  type_travaux?: string;
  usage?: string;
  etat?: string;
  risque_fiscal?: string;
  has_nicad?: string;
  has_ninea?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function getPermisData(filters: PermisFilters = {}) {
  const conditions: ReturnType<typeof sql>[] = [
    sql`(type_travaux_simplifie IS NULL OR type_travaux_simplifie != 'false')`,
  ];
  if (filters.annee)
    conditions.push(sql`annee_dossier = ${parseInt(filters.annee)}`);
  if (filters.type_travaux)
    conditions.push(sql`type_travaux_simplifie = ${filters.type_travaux}`);
  if (filters.usage) conditions.push(sql`usage_simplifie = ${filters.usage}`);
  if (filters.etat) conditions.push(sql`etat_simplifie = ${filters.etat}`);
  if (filters.risque_fiscal === "true")
    conditions.push(sql`flag_risque_fiscal = true`);
  if (filters.has_nicad === "true")
    conditions.push(sql`nicad IS NOT NULL AND nicad != ''`);
  if (filters.has_nicad === "false")
    conditions.push(sql`(nicad IS NULL OR nicad = '')`);
  if (filters.has_ninea === "true")
    conditions.push(sql`ninea IS NOT NULL AND ninea != ''`);
  if (filters.has_ninea === "false")
    conditions.push(sql`(ninea IS NULL OR ninea = '')`);
  if (filters.search) {
    const p = `%${filters.search}%`;
    conditions.push(
      sql`(numero_dossier ILIKE ${p} OR raison_sociale ILIKE ${p} OR ninea ILIKE ${p})`,
    );
  }

  const whereClause = sql`WHERE ${sql.join(conditions, sql` AND `)}`;
  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        numero_dossier, ninea, raison_sociale, nom_commercial,
        type_travaux, type_travaux_simplifie, usage_simplifie,
        superficie_batie_m2, etat_simplifie,
        annee_dossier, date_dossier,
        flag_risque_fiscal, type_foncier, nicad,
        nombre_niveaux, type_batiment,
        prenom_nom, pour_compte_de, type_demandeur, commune,
        COUNT(*) OVER() AS total_count
      FROM cme_schema.dim_teledac
      ${whereClause}
      ORDER BY annee_dossier DESC, numero_dossier
      LIMIT ${limit} OFFSET ${offset}
    `),
  );
}

// ── Permis map data (TELEDAC joined to cadastre) ──────────────────
interface PermisMapFilters {
  annee?: string;
  etat?: string;
  commune?: string;
  type_travaux?: string;
  risque_fiscal?: string;
  limit?: number;
}

export async function getPermisMapData(filters: PermisMapFilters = {}) {
  const conditions: ReturnType<typeof sql>[] = [];
  if (filters.annee)
    conditions.push(sql`t.annee_dossier = ${parseInt(filters.annee)}`);
  if (filters.etat) conditions.push(sql`t.etat_simplifie = ${filters.etat}`);
  if (filters.commune) conditions.push(sql`c.commune = ${filters.commune}`);
  if (filters.type_travaux)
    conditions.push(sql`t.type_travaux_simplifie = ${filters.type_travaux}`);
  if (filters.risque_fiscal === "true")
    conditions.push(sql`t.flag_risque_fiscal = true`);

  const whereClause =
    conditions.length > 0
      ? sql`AND ${sql.join(conditions, sql` AND `)}`
      : sql``;
  const limit = filters.limit ?? 1000;

  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      WITH parcelles_teledac AS (
        SELECT DISTINCT t.nicad
        FROM cme_schema.dim_teledac t
        JOIN cme_schema.dim_cadastre c ON c.nicad = t.nicad
        WHERE t.nicad IS NOT NULL AND c.geom IS NOT NULL
        ${whereClause}
      )
      SELECT
        c.nicad, c.commune, c.region, c.departement,
        c.surface_parcelle_m2, c.titulaire,
        ST_AsGeoJSON(c.geom)::text AS geometry_geojson,
        COALESCE(t_agg.teledac, '[]'::json) AS teledac
      FROM parcelles_teledac pt
      JOIN cme_schema.dim_cadastre c ON c.nicad = pt.nicad
      LEFT JOIN LATERAL (
        SELECT json_agg(sub ORDER BY sub.annee_dossier DESC) AS teledac
        FROM (
          SELECT numero_dossier, etat_simplifie, date_dossier, annee_dossier,
                 type_travaux_simplifie, usage_simplifie, superficie_batie_m2,
                 nombre_niveaux, type_batiment, prenom_nom, ninea, raison_sociale,
                 flag_risque_fiscal, parcelle_trouvee_cadastre, entreprise_trouvee_cme,
                 commune AS permis_commune
          FROM cme_schema.dim_teledac
          WHERE nicad = c.nicad
        ) sub
      ) t_agg ON true
      LIMIT ${limit}
    `),
  );
}

// ── Permis map filters (distinct values) ──────────────────────────
export async function getPermisMapFilters() {
  const [annees, etats, communes, typesTravaux, usages] = await Promise.all([
    safeQuery<{ value: number }>(
      db.execute(sql`
        SELECT DISTINCT annee_dossier AS value
        FROM cme_schema.dim_teledac
        WHERE annee_dossier IS NOT NULL
        ORDER BY value DESC
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT etat_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE etat_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT c.commune AS value
        FROM cme_schema.dim_teledac t
        JOIN cme_schema.dim_cadastre c ON c.nicad = t.nicad
        WHERE c.commune IS NOT NULL AND t.nicad IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT type_travaux_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE type_travaux_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT usage_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE usage_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
  ]);
  return {
    annees: annees.map((a) => a.value),
    etats: etats.map((e) => e.value),
    communes: communes.map((c) => c.value),
    types_travaux: typesTravaux.map((t) => t.value),
    usages: usages.map((u) => u.value),
  };
}

// ── Permis evolution by year × type_travaux ─────────────────────────
export async function getPermisEvolution() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        annee_dossier AS annee,
        COALESCE(type_travaux_simplifie, 'Non renseigné') AS categorie,
        COUNT(*)::int AS count
      FROM cme_schema.dim_teledac
      WHERE annee_dossier IS NOT NULL
      GROUP BY annee_dossier, type_travaux_simplifie
      ORDER BY annee_dossier
    `),
  );
}

// ── Matrice travaux × usage ─────────────────────────────────────────
export async function getMatriceTravauxUsage() {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        type_travaux_simplifie AS type_travaux,
        usage_simplifie AS usage,
        COUNT(*)::int AS count
      FROM cme_schema.dim_teledac
      WHERE type_travaux_simplifie IS NOT NULL AND usage_simplifie IS NOT NULL
      GROUP BY type_travaux_simplifie, usage_simplifie
      ORDER BY count DESC
    `),
  );
}

// ── Unified cartography map data (UNION acteurs + TELEDAC) ──────────
interface UnifiedMapFilters {
  risque?: string;
  fiscal?: string;
  commune?: string;
  region?: string;
  type_acteur?: string;
  annee_permis?: string;
  etat_permis?: string;
  type_travaux?: string;
  risque_fiscal?: string;
  source?: string; // 'acteurs_only' | 'permis_only' | default = tous
  search?: string; // NICAD, NINEA ou denomination
  limit?: number;
}

export async function getUnifiedMapData(filters: UnifiedMapFilters = {}) {
  // Build conditions for the acteur CTE
  const acteurConditions: ReturnType<typeof sql>[] = [];
  if (filters.risque)
    acteurConditions.push(sql`m.categorie_risque = ${filters.risque}`);
  if (filters.fiscal)
    acteurConditions.push(sql`m.statut_fiscal = ${filters.fiscal}`);
  if (filters.commune)
    acteurConditions.push(sql`c.commune = ${filters.commune}`);
  if (filters.type_acteur)
    acteurConditions.push(sql`a.type_acteur = ${filters.type_acteur}`);
  if (filters.region) acteurConditions.push(sql`c.region = ${filters.region}`);
  if (filters.search) {
    const s = `%${filters.search}%`;
    acteurConditions.push(
      sql`(c.nicad ILIKE ${s} OR a.ninea ILIKE ${s} OR a.denomination ILIKE ${s})`,
    );
  }

  const acteurWhere =
    acteurConditions.length > 0
      ? sql`AND ${sql.join(acteurConditions, sql` AND `)}`
      : sql``;

  // Build conditions for the permis CTE
  const permisConditions: ReturnType<typeof sql>[] = [];
  if (filters.annee_permis)
    permisConditions.push(
      sql`t.annee_dossier = ${parseInt(filters.annee_permis)}`,
    );
  if (filters.etat_permis)
    permisConditions.push(sql`t.etat_simplifie = ${filters.etat_permis}`);
  if (filters.type_travaux)
    permisConditions.push(
      sql`t.type_travaux_simplifie = ${filters.type_travaux}`,
    );
  if (filters.risque_fiscal === "true")
    permisConditions.push(sql`t.flag_risque_fiscal = true`);
  if (filters.commune)
    permisConditions.push(sql`c.commune = ${filters.commune}`);
  if (filters.region) permisConditions.push(sql`c.region = ${filters.region}`);
  if (filters.search) {
    const s = `%${filters.search}%`;
    permisConditions.push(sql`c.nicad ILIKE ${s}`);
  }

  const permisWhere =
    permisConditions.length > 0
      ? sql`AND ${sql.join(permisConditions, sql` AND `)}`
      : sql``;

  const limit = filters.limit ?? 1000;

  // Build the UNION CTE based on the source filter
  const isActeursOnly = filters.source === "acteurs_only";
  const isPermisOnly = filters.source === "permis_only";

  const acteurCte = sql`
    SELECT DISTINCT b.nicad
    FROM cme_schema.bridge_acteur_parcelle b
    JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
    JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
    LEFT JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
    WHERE c.geom IS NOT NULL
    ${acteurWhere}
  `;

  const permisCte = sql`
    SELECT DISTINCT t.nicad
    FROM cme_schema.dim_teledac t
    JOIN cme_schema.dim_cadastre c ON c.nicad = t.nicad
    WHERE t.nicad IS NOT NULL AND c.geom IS NOT NULL
    ${permisWhere}
  `;

  let allNicadsCte;
  if (isActeursOnly) {
    allNicadsCte = acteurCte;
  } else if (isPermisOnly) {
    allNicadsCte = permisCte;
  } else {
    allNicadsCte = sql`${acteurCte} UNION ${permisCte}`;
  }

  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      WITH all_nicads AS (
        ${allNicadsCte}
      )
      SELECT
        c.nicad, c.commune, c.region, c.departement AS cadastre_departement,
        c.arrondissement, c.quartier,
        c.surface_parcelle_m2, c.valeur_locative_fcfa, c.type_parcelle,
        c.titulaire, c.occupant,
        c.cni_proprietaire, c.ninea_proprietaire,
        c.raison_sociale_proprietaire, c.activite_proprietaire,
        c.nb_biens, c.nb_locataires, c.total_loyers_fcfa,
        c.valeur_locative_retenue_fcfa,
        c.est_copropriete, c.nombre_lots_copropriete,
        c.a_matrice, c.a_lien_ansd, c.a_ninea_proprietaire,
        c.score_completude_parcelle,
        ST_AsGeoJSON(c.geom)::text AS geometry_geojson,
        COALESCE(agg.acteurs, '[]'::json) AS acteurs,
        COALESCE(perm.permis, '[]'::json) AS permis,
        COALESCE(loc_agg.locataires, '[]'::json) AS locataires
      FROM all_nicads mn
      JOIN cme_schema.dim_cadastre c ON c.nicad = mn.nicad
      LEFT JOIN LATERAL (
        SELECT json_agg(sub) AS acteurs
        FROM (
          SELECT
            a.actor_id, a.denomination, a.type_acteur, a.ninea, a.source_scraper,
            a.enseigne, a.sigle, a.origine,
            a.telephone1, a.telephone2, a.telephone3, a.email, a.url_profil,
            a.adresse, a.localite, a.ville, a.departement,
            a.region AS acteur_region, a.latitude, a.longitude,
            a.activite, a.secteur_activite, a.forme_juridique,
            a.capital AS acteur_capital,
            a.centre_fiscal, a.regime_fiscal, a.nicad_principal,
            a.nombre_biens, a.nombre_parcelles,
            a.score_completude, a.score_presence,
            a.a_ninea, a.a_telephone, a.a_email, a.a_adresse,
            a.a_geolocalisation, a.a_nicad,
            a.est_present_cme, a.est_present_ansd, a.est_present_sigtas,
            a.est_present_svl, a.est_present_scraper,
            a.est_promoteur, a.est_agence, a.est_constructeur,
            a.est_sci, a.est_programme,
            a.description,
            b.methode_lien, b.confiance,
            m.statut_fiscal, m.categorie_risque, m.score_risque_fraude,
            m.raison_sociale, m.numero_ninea,
            m.present_sigtas, m.present_svl, m.present_prematrice,
            m.trouve_scraping, m.a_parcelles,
            m.score_presence_sources,
            m.nb_parcelles_total, m.nb_biens_prematrice,
            m.capital AS mart_capital, m.tranche_capital,
            m.libelle_region, m.libelle_localite, m.libelle_macrosecteur
          FROM cme_schema.bridge_acteur_parcelle b
          JOIN cme_schema.dim_acteur_cme a ON a.actor_id = b.actor_id
          LEFT JOIN cme_schema.mart_data_smart_cme m ON m.numero_ninea = a.ninea
          WHERE b.nicad = c.nicad
        ) sub
      ) agg ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(psub ORDER BY psub.annee_dossier DESC, psub.date_dossier DESC) AS permis
        FROM (
          SELECT
            pc.numero_dossier, pc.etat_dossier, pc.etat_simplifie,
            pc.date_dossier, pc.annee_dossier,
            pc.type_foncier, pc.titre_foncier,
            pc.superficie_parcelle_m2 AS permis_superficie_m2,
            pc.assise_au_sol_m2, pc.superficie_batie_m2,
            pc.nombre_niveaux, pc.usage_simplifie,
            pc.type_travaux, pc.type_travaux_simplifie,
            pc.type_batiment,
            pc.prenom_nom AS demandeur_nom, pc.telephone AS demandeur_tel,
            pc.email AS demandeur_email,
            pc.pour_compte_de, pc.type_demandeur,
            pc.numero_cni AS demandeur_cni, pc.ninea AS permis_ninea,
            pc.raison_sociale AS permis_raison_sociale,
            pc.nom_commercial, pc.numero_rccm,
            pc.est_personne_morale,
            pc.flag_risque_fiscal,
            pc.parcelle_trouvee_cadastre, pc.entreprise_trouvee_cme
          FROM cme_schema.dim_teledac pc
          WHERE pc.nicad = c.nicad
        ) psub
      ) perm ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(lsub ORDER BY lsub.loyer_annuel_locataire_fcfa DESC NULLS LAST) AS locataires
        FROM (
          SELECT
            loc.id_locataire,
            loc.nom_complet_locataire,
            loc.type_occupant,
            loc.loyer_annuel_locataire_fcfa,
            loc.nombre_pieces_locataire,
            loc.activite_economique_locataire,
            loc.type_bien,
            loc.usage,
            loc.date_signature_contrat,
            loc.type_contrat
          FROM cme_schema.dim_matrice_cadastrale loc
          WHERE loc.nicad = c.nicad AND loc.a_locataire = true
        ) lsub
      ) loc_agg ON true
      LIMIT ${limit}
    `),
  );
}

// ── SIGTAS details for a NINEA ──────────────────────────────────────
export async function getSigtasDetails(ninea: string) {
  return safeQueryOne<Record<string, unknown>>(
    db.execute(sql`
      SELECT
        ninea, libelle_centre, denomination, activite,
        categorie_activite, forme_juridique, forme_juridique_simplifiee,
        telephone_principal, email, adresse
      FROM cme_schema.stg_sigtas
      WHERE ninea = ${ninea}
    `),
  );
}

// ── SVL declarations for a NINEA ────────────────────────────────────
export async function getSvlDetails(ninea: string) {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT DISTINCT
        ninea, annee,
        trimestre_code AS trimestre, trimestre_desc,
        effectif_total,
        salaire_total_senegalais_fcfa, salaire_total_etrangers_fcfa,
        montant_annuel_fcfa, montant_habitation_fcfa,
        nicad_immeuble, nom_complet, centre_desc, adresse,
        adresse_immeuble, usage_desc,
        ninea_proprietaire, denomination_proprietaire,
        quartier_proprietaire, adresse_proprietaire,
        date_enregistrement, heure_enregistrement
      FROM cme_schema.dim_svl
      WHERE ninea = ${ninea}
      ORDER BY annee DESC, trimestre_code DESC
    `),
  );
}

// ── Prématrice items for a NINEA ────────────────────────────────────
export async function getPrematriceDetails(ninea: string) {
  return safeQuery<Record<string, unknown>>(
    db.execute(sql`
      SELECT DISTINCT
        ninea, nicad,
        libelle_centre, libelle_localite,
        annee_imposition, annee_emission,
        nom_complet_contribuable, profession, adresse_contribuable,
        valeur_locative_fcfa, base_impot_fcfa, montant_impot_fcfa,
        libelle_rubrique
      FROM cme_schema.stg_prematrice
      WHERE ninea = ${ninea}
      ORDER BY annee_imposition DESC, nicad
    `),
  );
}

// ── Unified cartography filters ─────────────────────────────────────
export async function getUnifiedMapFilters() {
  const [
    communes,
    regions,
    types_acteur,
    annees_permis,
    etats_permis,
    types_travaux,
    usages,
  ] = await Promise.all([
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT commune AS value FROM (
          SELECT DISTINCT c.commune
          FROM cme_schema.bridge_acteur_parcelle b
          JOIN cme_schema.dim_cadastre c ON c.nicad = b.nicad
          WHERE c.commune IS NOT NULL AND c.geom IS NOT NULL
          UNION
          SELECT DISTINCT c.commune
          FROM cme_schema.dim_teledac t
          JOIN cme_schema.dim_cadastre c ON c.nicad = t.nicad
          WHERE c.commune IS NOT NULL AND t.nicad IS NOT NULL AND c.geom IS NOT NULL
        ) sub
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT region AS value
        FROM cme_schema.dim_cadastre
        WHERE region IS NOT NULL AND geom IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT type_acteur AS value
        FROM cme_schema.dim_acteur_cme
        WHERE type_acteur IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: number }>(
      db.execute(sql`
        SELECT DISTINCT annee_dossier AS value
        FROM cme_schema.dim_teledac
        WHERE annee_dossier IS NOT NULL
        ORDER BY value DESC
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT etat_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE etat_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT type_travaux_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE type_travaux_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
    safeQuery<{ value: string }>(
      db.execute(sql`
        SELECT DISTINCT usage_simplifie AS value
        FROM cme_schema.dim_teledac
        WHERE usage_simplifie IS NOT NULL
        ORDER BY value
      `),
    ),
  ]);
  return {
    communes: communes.map((c) => c.value),
    regions: regions.map((r) => r.value),
    types_acteur: types_acteur.map((t) => t.value),
    annees_permis: annees_permis.map((a) => a.value),
    etats_permis: etats_permis.map((e) => e.value),
    types_travaux: types_travaux.map((t) => t.value),
    usages: usages.map((u) => u.value),
  };
}
