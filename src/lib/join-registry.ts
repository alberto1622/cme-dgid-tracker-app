// ── Join Registry: single source of truth for dynamic table joins ──────────
// Used by both the backend (SQL builder) and frontend (column headers, panel).
// All table/column names are hardcoded here — never from user input.

export interface JoinKeyDef {
  key: string;        // identifier (e.g. "ninea")
  label: string;      // display label (e.g. "NINEA")
  localCol: string;   // column on the joined table
  pivotCol: string;   // column on m (mart_data_smart_cme)
  viaBridge?: boolean; // join via bridge_acteur_parcelle sub-query
}

export interface JoinColumnDef {
  alias: string;      // SQL alias in result (e.g. "sigtas_centre")
  header: string;     // <th> text (e.g. "Centre SIGTAS")
  expr: string;       // SQL expression (e.g. "sig.libelle_centre")
  format?: "text" | "number" | "fcfa" | "mono";
}

export interface JoinTableDef {
  id: string;
  label: string;
  schema: string;             // e.g. "cme_schema.stg_sigtas"
  alias: string;              // e.g. "sig"
  type: "simple" | "lateral" | "bridge_lateral";
  defaultKey: string;
  joinKeys: JoinKeyDef[];
  columns: JoinColumnDef[];
  // For LATERAL: internal SELECT fragment
  lateralSelect?: string;
  // For bridge_lateral
  bridgeSchema?: string;
  bridgeAlias?: string;
  bridgeJoinExpr?: string;
}

export const JOIN_REGISTRY: Record<string, JoinTableDef> = {
  // ── SIGTAS (simple 1:1) ──────────────────────────────────────────
  sigtas: {
    id: "sigtas",
    label: "SIGTAS",
    schema: "cme_schema.stg_sigtas",
    alias: "sig",
    type: "simple",
    defaultKey: "ninea",
    joinKeys: [
      { key: "ninea", label: "NINEA", localCol: "ninea", pivotCol: "numero_ninea" },
    ],
    columns: [
      { alias: "sigtas_centre", header: "Centre SIGTAS", expr: "sig.libelle_centre", format: "text" },
      { alias: "sigtas_denomination", header: "Dénomination SIGTAS", expr: "sig.denomination", format: "text" },
      { alias: "sigtas_activite", header: "Activité SIGTAS", expr: "sig.activite", format: "text" },
      { alias: "sigtas_categorie_activite", header: "Cat. activité SIGTAS", expr: "sig.categorie_activite", format: "text" },
      { alias: "sigtas_forme_juridique", header: "Forme jur. SIGTAS", expr: "sig.forme_juridique", format: "text" },
      { alias: "sigtas_forme_juridique_simplifiee", header: "Forme jur. simpl. SIGTAS", expr: "sig.forme_juridique_simplifiee", format: "text" },
      { alias: "sigtas_telephone", header: "Tél. SIGTAS", expr: "sig.telephone_principal", format: "mono" },
      { alias: "sigtas_email", header: "Email SIGTAS", expr: "sig.email", format: "text" },
      { alias: "sigtas_adresse", header: "Adresse SIGTAS", expr: "sig.adresse", format: "text" },
    ],
  },

  // ── SVL (LATERAL agrégé) ─────────────────────────────────────────
  svl: {
    id: "svl",
    label: "SVL",
    schema: "cme_schema.dim_svl",
    alias: "svl_agg",
    type: "lateral",
    defaultKey: "ninea",
    joinKeys: [
      { key: "ninea", label: "NINEA", localCol: "ninea", pivotCol: "numero_ninea" },
      { key: "numero_cni", label: "CNI", localCol: "numero_cni", pivotCol: "numero_cni" },
      { key: "nicad_immeuble", label: "NICAD (immeuble)", localCol: "nicad_immeuble", pivotCol: "numero_ninea", viaBridge: true },
    ],
    lateralSelect: `
      COUNT(*)::int AS svl_nb_declarations,
      COUNT(DISTINCT annee)::int AS svl_nb_annees,
      MAX(annee) AS svl_derniere_annee,
      SUM(effectif_total)::int AS svl_effectif_total,
      SUM(salaire_total_senegalais_fcfa + salaire_total_etrangers_fcfa) AS svl_masse_salariale,
      SUM(montant_annuel_fcfa) AS svl_total_fcfa,
      COUNT(DISTINCT nicad_immeuble) FILTER (WHERE nicad_immeuble IS NOT NULL)::int AS svl_nb_immeubles`,
    columns: [
      { alias: "svl_nb_declarations", header: "Décl. SVL (src)", expr: "svl_agg.svl_nb_declarations", format: "number" },
      { alias: "svl_nb_annees", header: "Années SVL", expr: "svl_agg.svl_nb_annees", format: "number" },
      { alias: "svl_derniere_annee", header: "Dern. année SVL", expr: "svl_agg.svl_derniere_annee", format: "number" },
      { alias: "svl_effectif_total", header: "Effectif SVL (src)", expr: "svl_agg.svl_effectif_total", format: "number" },
      { alias: "svl_masse_salariale", header: "Masse sal. SVL (src)", expr: "svl_agg.svl_masse_salariale", format: "fcfa" },
      { alias: "svl_total_fcfa", header: "Total SVL (src)", expr: "svl_agg.svl_total_fcfa", format: "fcfa" },
      { alias: "svl_nb_immeubles", header: "Immeubles SVL", expr: "svl_agg.svl_nb_immeubles", format: "number" },
    ],
  },

  // ── Prématrice (LATERAL agrégé) ──────────────────────────────────
  prematrice: {
    id: "prematrice",
    label: "Prématrice",
    schema: "cme_schema.stg_prematrice",
    alias: "prem_agg",
    type: "lateral",
    defaultKey: "ninea",
    joinKeys: [
      { key: "ninea", label: "NINEA", localCol: "ninea", pivotCol: "numero_ninea" },
    ],
    lateralSelect: `
      COUNT(DISTINCT nicad)::int AS prem_nb_nicad,
      COUNT(DISTINCT annee_imposition)::int AS prem_nb_annees,
      MAX(annee_imposition) AS prem_derniere_annee,
      SUM(valeur_locative_fcfa) AS prem_valeur_locative_totale,
      SUM(base_impot_fcfa) AS prem_base_imposable_totale,
      SUM(montant_impot_fcfa) AS prem_montant_impot_total`,
    columns: [
      { alias: "prem_nb_nicad", header: "NICAD prématrice", expr: "prem_agg.prem_nb_nicad", format: "number" },
      { alias: "prem_nb_annees", header: "Années prématrice", expr: "prem_agg.prem_nb_annees", format: "number" },
      { alias: "prem_derniere_annee", header: "Dern. année prém.", expr: "prem_agg.prem_derniere_annee", format: "number" },
      { alias: "prem_valeur_locative_totale", header: "VL totale (src)", expr: "prem_agg.prem_valeur_locative_totale", format: "fcfa" },
      { alias: "prem_base_imposable_totale", header: "Base impos. (src)", expr: "prem_agg.prem_base_imposable_totale", format: "fcfa" },
      { alias: "prem_montant_impot_total", header: "Montant impôt (src)", expr: "prem_agg.prem_montant_impot_total", format: "fcfa" },
    ],
  },

  // ── ANSD (simple 1:1) ───────────────────────────────────────────
  ansd: {
    id: "ansd",
    label: "ANSD",
    schema: "cme_schema.dim_ansd",
    alias: "ansd",
    type: "simple",
    defaultKey: "numero_ninea",
    joinKeys: [
      { key: "numero_ninea", label: "NINEA", localCol: "numero_ninea", pivotCol: "numero_ninea" },
      { key: "numero_cni", label: "CNI", localCol: "numero_cni", pivotCol: "numero_cni" },
      { key: "telephone", label: "Téléphone", localCol: "telephone", pivotCol: "telephone" },
    ],
    columns: [
      { alias: "ansd_activite", header: "Activité ANSD", expr: "ansd.libelle_activite_principale", format: "text" },
      { alias: "ansd_macrosecteur", header: "Macrosecteur ANSD", expr: "ansd.libelle_macrosecteur", format: "text" },
      { alias: "ansd_capital", header: "Capital ANSD", expr: "ansd.capital", format: "fcfa" },
      { alias: "ansd_adresse", header: "Adresse ANSD", expr: "ansd.adresse", format: "text" },
      { alias: "ansd_telephone", header: "Tél. ANSD", expr: "ansd.telephone", format: "mono" },
      { alias: "ansd_email", header: "Email ANSD", expr: "ansd.email", format: "text" },
    ],
  },

  // ── TELEDAC (LATERAL agrégé) ─────────────────────────────────────
  teledac: {
    id: "teledac",
    label: "TELEDAC",
    schema: "cme_schema.dim_teledac",
    alias: "td_agg",
    type: "lateral",
    defaultKey: "ninea",
    joinKeys: [
      { key: "ninea", label: "NINEA", localCol: "ninea", pivotCol: "numero_ninea" },
      { key: "nicad", label: "NICAD", localCol: "nicad", pivotCol: "numero_ninea", viaBridge: true },
      { key: "numero_cni", label: "CNI", localCol: "numero_cni", pivotCol: "numero_cni" },
    ],
    lateralSelect: `
      COUNT(*)::int AS td_nb_permis,
      COUNT(*) FILTER (WHERE etat_simplifie IN ('accordé','accorde','accordee'))::int AS td_nb_accordes,
      COUNT(*) FILTER (WHERE flag_risque_fiscal = true)::int AS td_nb_risque_fiscal,
      MAX(annee_dossier) AS td_derniere_annee,
      COALESCE(SUM(superficie_batie_m2), 0) AS td_total_surface_batie`,
    columns: [
      { alias: "td_nb_permis", header: "Permis TELEDAC", expr: "td_agg.td_nb_permis", format: "number" },
      { alias: "td_nb_accordes", header: "Permis accordés", expr: "td_agg.td_nb_accordes", format: "number" },
      { alias: "td_nb_risque_fiscal", header: "Risque fiscal TD", expr: "td_agg.td_nb_risque_fiscal", format: "number" },
      { alias: "td_derniere_annee", header: "Dern. année TD", expr: "td_agg.td_derniere_annee", format: "number" },
      { alias: "td_total_surface_batie", header: "Surface bâtie TD", expr: "td_agg.td_total_surface_batie", format: "number" },
    ],
  },

  // ── Acteur CME (bridge LATERAL) ──────────────────────────────────
  acteur_cme: {
    id: "acteur_cme",
    label: "Acteurs CME",
    schema: "cme_schema.dim_acteur_cme",
    alias: "act_agg",
    type: "bridge_lateral",
    defaultKey: "ninea",
    bridgeSchema: "cme_schema.bridge_acteur_parcelle",
    bridgeAlias: "bap",
    bridgeJoinExpr: "a.actor_id = bap.actor_id",
    joinKeys: [
      { key: "ninea", label: "NINEA (via bridge)", localCol: "ninea", pivotCol: "numero_ninea" },
    ],
    lateralSelect: `
      COUNT(DISTINCT a.actor_id)::int AS act_nb_acteurs,
      STRING_AGG(DISTINCT a.type_acteur, ', ') FILTER (WHERE a.type_acteur IS NOT NULL) AS act_types,
      BOOL_OR(a.est_promoteur) AS act_has_promoteur,
      BOOL_OR(a.est_sci) AS act_has_sci,
      ROUND(AVG(a.score_completude::numeric), 1) AS act_avg_completude`,
    columns: [
      { alias: "act_nb_acteurs", header: "Nb acteurs CME", expr: "act_agg.act_nb_acteurs", format: "number" },
      { alias: "act_types", header: "Types acteurs", expr: "act_agg.act_types", format: "text" },
      { alias: "act_has_promoteur", header: "Promoteur?", expr: "act_agg.act_has_promoteur", format: "text" },
      { alias: "act_has_sci", header: "SCI?", expr: "act_agg.act_has_sci", format: "text" },
      { alias: "act_avg_completude", header: "Complétude moy.", expr: "act_agg.act_avg_completude", format: "number" },
    ],
  },
};

// Helper: get all valid table IDs
export const VALID_TABLE_IDS = Object.keys(JOIN_REGISTRY);

// Helper: validate joinKeys against registry
export function validateJoinKeys(
  tables: string[],
  joinKeys: Record<string, string>,
): Record<string, string> {
  const validated: Record<string, string> = {};
  for (const tableId of tables) {
    const def = JOIN_REGISTRY[tableId];
    if (!def) continue;
    const requestedKey = joinKeys[tableId];
    const validKey = def.joinKeys.find((k) => k.key === requestedKey);
    validated[tableId] = validKey ? requestedKey : def.defaultKey;
  }
  return validated;
}
