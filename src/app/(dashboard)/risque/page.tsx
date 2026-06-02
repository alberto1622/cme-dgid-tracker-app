"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, FileX, ShieldAlert, FileWarning } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/cme/KpiCard";
import { Heatmap } from "@/components/charts/Heatmap";
import { Histogram } from "@/components/charts/Histogram";
import { RiskBadge } from "@/components/cme/RiskBadge";
import { fmtNb } from "@/lib/format";
import type { HeatmapCell, HistogramBin, SecteurRisque, PresenceMultisource } from "@/types/cme";
import Link from "next/link";

type DashKpis = {
  kpis: { totalEntreprises: number; scoreRisqueMoyen: number };
  risque: { level: string; count: number }[];
  alertes: { type: string; count: number }[];
};

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch { return null; }
}

export default function RisquePage() {
  const [dashData, setDashData] = useState<DashKpis | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapCell[]>([]);
  const [histogram, setHistogram] = useState<HistogramBin[]>([]);
  const [secteurs, setSecteurs] = useState<SecteurRisque[]>([]);
  const [multisources, setMultisources] = useState<PresenceMultisource[]>([]);
  const [topCritique, setTopCritique] = useState<{ numero_ninea: string; raison_sociale: string; score_risque_fraude: number; categorie_risque: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchJson<DashKpis>("/api/cme/dashboard"),
      fetchJson<HeatmapCell[]>("/api/cme/risque/heatmap"),
      fetchJson<HistogramBin[]>("/api/cme/risque/histogram"),
      fetchJson<SecteurRisque[]>("/api/cme/risque/secteurs"),
      fetchJson<PresenceMultisource[]>("/api/cme/risque/multisources"),
      fetchJson<{ numero_ninea: string; raison_sociale: string; score_risque_fraude: number; categorie_risque: string }[]>(
        "/api/cme/entreprises?risque=critique&limit=8&sort=score_risque_fraude&order=desc"
      ),
    ]).then(([d, h, hi, s, m, tc]) => {
      setDashData(d);
      setHeatmap(h ?? []);
      setHistogram(hi ?? []);
      setSecteurs(s ?? []);
      setMultisources(m ?? []);
      setTopCritique(tc ?? []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const critique = dashData?.risque?.find((r) => r.level === "critique")?.count ?? 0;
  const eleve = dashData?.risque?.find((r) => r.level === "eleve")?.count ?? 0;
  const absentFiscal = dashData?.alertes?.find((a) => a.type === "absent_fiscal")?.count ?? 0;
  const sansParcelle = dashData?.alertes?.find((a) => a.type === "sans_parcelle")?.count ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>Analyse du risque</h1>
        <p className="text-sm text-muted-foreground">Scoring, heatmap et couverture multi-sources</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Risque critique" value={fmtNb(critique)} accentColor="var(--risk-critical)" icon={<AlertTriangle size={20} />} />
        <KpiCard label="Risque élevé" value={fmtNb(eleve)} accentColor="var(--risk-high)" icon={<ShieldAlert size={20} />} />
        <KpiCard label="Absent fiscal" value={fmtNb(absentFiscal)} accentColor="var(--fiscal-absent)" icon={<FileX size={20} />} />
        <KpiCard label="Sans parcelle" value={fmtNb(sansParcelle)} accentColor="var(--risk-medium)" icon={<FileWarning size={20} />} />
      </div>

      {/* Heatmap + Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Heatmap Région × Secteur</CardTitle>
          </CardHeader>
          <CardContent>
            <Heatmap data={heatmap} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribution des scores</CardTitle>
          </CardHeader>
          <CardContent>
            <Histogram data={histogram} />
          </CardContent>
        </Card>
      </div>

      {/* Top secteurs + Top critiques */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top secteurs risqués</CardTitle>
          </CardHeader>
          <CardContent>
            {secteurs.length > 0 ? (
              <div className="space-y-2">
                {secteurs.slice(0, 8).map((s) => {
                  const total = s.critique + s.eleve + s.moyen + s.faible;
                  const maxTotal = (secteurs[0]?.critique ?? 0) + (secteurs[0]?.eleve ?? 0) + (secteurs[0]?.moyen ?? 0) + (secteurs[0]?.faible ?? 0);
                  return (
                    <div key={s.secteur} className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground w-28 truncate shrink-0" title={s.secteur}>{s.secteur}</span>
                      <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden flex">
                        <div className="h-full" style={{ width: `${(s.critique / (maxTotal || 1)) * 100}%`, background: "var(--risk-critical)" }} />
                        <div className="h-full" style={{ width: `${(s.eleve / (maxTotal || 1)) * 100}%`, background: "var(--risk-high)" }} />
                        <div className="h-full" style={{ width: `${(s.moyen / (maxTotal || 1)) * 100}%`, background: "var(--risk-medium)" }} />
                        <div className="h-full" style={{ width: `${(s.faible / (maxTotal || 1)) * 100}%`, background: "var(--risk-low)" }} />
                      </div>
                      <span className="text-xs font-semibold w-8 text-right">{total}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Entreprises critiques</CardTitle>
              <Link href="/entreprises?risque=critique" className="text-xs text-primary hover:underline">Voir tout →</Link>
            </div>
          </CardHeader>
          <CardContent>
            {topCritique.length > 0 ? (
              <div className="space-y-2">
                {topCritique.map((e) => (
                  <div key={e.numero_ninea} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50">
                    <div>
                      <p className="text-sm font-medium">{e.raison_sociale}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">{e.numero_ninea}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{e.score_risque_fraude}</span>
                      <RiskBadge level={e.categorie_risque} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Multi-sources coverage */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Couverture multi-sources</CardTitle>
        </CardHeader>
        <CardContent>
          {multisources.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {multisources.map((m) => {
                const total = m.present + m.absent;
                const pct = total > 0 ? (m.present / total) * 100 : 0;
                return (
                  <div key={m.source} className="text-center">
                    <p className="text-sm font-semibold">{m.source}</p>
                    <div className="mt-2 h-3 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct > 70 ? "var(--risk-low)" : pct > 40 ? "var(--risk-medium)" : "var(--risk-critical)" }} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{fmtNb(m.present)} / {fmtNb(total)} ({pct.toFixed(0)}%)</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Aucune donnée</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
