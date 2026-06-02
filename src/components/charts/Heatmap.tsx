"use client";

import type { HeatmapCell } from "@/types/cme";

interface HeatmapProps {
  data: HeatmapCell[];
  xKey?: "secteur";
  yKey?: "region";
}

function scoreToColor(score: number): string {
  if (score >= 75) return "var(--risk-critical)";
  if (score >= 50) return "var(--risk-high)";
  if (score >= 25) return "var(--risk-medium)";
  return "var(--risk-low)";
}

function scoreToOpacity(score: number): number {
  return 0.3 + (score / 100) * 0.7;
}

export function Heatmap({ data }: HeatmapProps) {
  if (!data.length) return <p className="text-sm text-muted-foreground">Aucune donnée</p>;

  const regions = [...new Set(data.map((d) => d.region))];
  const secteurs = [...new Set(data.map((d) => d.secteur))];
  const lookup = new Map(data.map((d) => [`${d.region}|${d.secteur}`, d]));

  return (
    <div className="overflow-x-auto">
      <table className="heatmap w-full">
        <thead>
          <tr>
            <th className="text-left text-[10px] text-muted-foreground p-1 min-w-[90px]" />
            {secteurs.map((s) => (
              <th key={s} className="text-center text-[10px] text-muted-foreground p-1 truncate max-w-[60px]" title={s}>
                {s.length > 8 ? s.slice(0, 7) + "…" : s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {regions.map((r) => (
            <tr key={r}>
              <td className="text-[10px] text-muted-foreground p-1 truncate" title={r}>
                {r.length > 12 ? r.slice(0, 11) + "…" : r}
              </td>
              {secteurs.map((s) => {
                const cell = lookup.get(`${r}|${s}`);
                const score = Number(cell?.avgScore) || 0;
                const count = cell?.count ?? 0;
                return (
                  <td key={s} className="p-0.5">
                    <div
                      className="heatmap-cell"
                      style={{
                        backgroundColor: count > 0 ? scoreToColor(score) : "var(--muted)",
                        opacity: count > 0 ? scoreToOpacity(score) : 0.2,
                        color: score >= 50 ? "#fff" : "var(--foreground)",
                      }}
                      title={`${r} × ${s}: ${count} entreprises, score ${score.toFixed(0)}`}
                    >
                      {count > 0 ? count : ""}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
