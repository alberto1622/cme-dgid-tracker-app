"use client";

import { RISK_LABELS } from "@/lib/constants";

const CLASS_MAP: Record<string, string> = {
  faible: "badge-risk-faible",
  moyen: "badge-risk-modere",
  eleve: "badge-risk-eleve",
  critique: "badge-risk-critique",
};

interface RiskBadgeProps {
  level: string;
  className?: string;
}

export function RiskBadge({ level, className }: RiskBadgeProps) {
  const key = level?.toLowerCase() ?? "";
  const cls = CLASS_MAP[key];
  if (!cls) return null;
  return (
    <span className={`${cls} ${className ?? ""}`}>
      {RISK_LABELS[key]}
    </span>
  );
}
