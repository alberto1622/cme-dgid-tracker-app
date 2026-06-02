export type RiskLevel = "faible" | "moyen" | "eleve" | "critique";
export type FiscalStatus = "a_jour" | "partiel" | "non_declare";

export const RISK_COLORS: Record<string, { bg: string; text: string }> = {
  faible: { bg: "var(--risk-low-bg)", text: "var(--risk-low)" },
  moyen: { bg: "var(--risk-medium-bg)", text: "var(--risk-medium)" },
  eleve: { bg: "var(--risk-high-bg)", text: "var(--risk-high)" },
  critique: { bg: "var(--risk-critical-bg)", text: "var(--risk-critical)" },
};

export const RISK_LABELS: Record<string, string> = {
  faible: "Faible",
  moyen: "Moyen",
  eleve: "Élevé",
  critique: "Critique",
};

export const FISCAL_COLORS: Record<string, { bg: string; text: string }> = {
  a_jour: { bg: "var(--fiscal-conforme-bg)", text: "var(--fiscal-conforme)" },
  partiel: { bg: "var(--fiscal-partiel-bg)", text: "var(--fiscal-partiel)" },
  non_declare: { bg: "var(--fiscal-absent-bg)", text: "var(--fiscal-absent)" },
};

export const FISCAL_LABELS: Record<string, string> = {
  a_jour: "À jour",
  partiel: "Partiel",
  non_declare: "Non déclaré",
};
