"use client";

import { FISCAL_LABELS } from "@/lib/constants";

const CLASS_MAP: Record<string, string> = {
  a_jour: "badge-fiscal-conforme",
  partiel: "badge-fiscal-partiel",
  non_declare: "badge-fiscal-absent",
};

interface FiscalBadgeProps {
  status: string;
  className?: string;
}

export function FiscalBadge({ status, className }: FiscalBadgeProps) {
  const key = status?.toLowerCase() ?? "";
  const cls = CLASS_MAP[key];
  if (!cls) return null;
  return (
    <span className={`${cls} ${className ?? ""}`}>
      {FISCAL_LABELS[key]}
    </span>
  );
}
