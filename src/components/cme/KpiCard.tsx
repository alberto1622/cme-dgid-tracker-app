"use client";

import { Sparkline } from "@/components/charts/Sparkline";

interface KpiCardProps {
  label: string;
  value: string | number;
  delta?: number;
  foot?: string;
  sparkData?: number[];
  accentColor?: string;
  icon?: React.ReactNode;
}

export function KpiCard({ label, value, delta, foot, sparkData, accentColor, icon }: KpiCardProps) {
  return (
    <div className="kpi" style={{ "--accent-color": accentColor ?? "var(--primary)" } as React.CSSProperties}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="kpi-label">{label}</p>
          <p className="kpi-value">{value}</p>
          {(delta != null || foot) && (
            <p className="kpi-foot">
              {delta != null && (
                <span className={`kpi-delta ${delta >= 0 ? "up" : "down"}`}>
                  {delta >= 0 ? "+" : ""}
                  {delta.toFixed(1)}%{" "}
                </span>
              )}
              {foot}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          {icon && <div className="text-muted-foreground">{icon}</div>}
          {sparkData && sparkData.length > 1 && (
            <Sparkline data={sparkData} color={accentColor ?? "var(--primary)"} />
          )}
        </div>
      </div>
    </div>
  );
}
