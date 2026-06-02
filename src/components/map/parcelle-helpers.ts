import type { ActeurInfo } from "./parcelle-types";

const RISK_ORDER = ["critique", "eleve", "moyen", "faible"];

export function worstRisk(acteurs: ActeurInfo[]): string {
  for (const r of RISK_ORDER) {
    if (acteurs.some((a) => a.categorie_risque === r)) return r;
  }
  return "inconnu";
}

export function worstFiscal(acteurs: ActeurInfo[]): string {
  const order = ["non_declare", "partiel", "a_jour"];
  for (const f of order) {
    if (acteurs.some((a) => a.statut_fiscal === f)) return f;
  }
  return "inconnu";
}

export function firstActeurType(acteurs: ActeurInfo[]): string {
  return acteurs[0]?.type_acteur ?? "inconnu";
}
