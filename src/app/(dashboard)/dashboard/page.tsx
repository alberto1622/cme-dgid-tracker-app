"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Database,
  FileSearch,
  BarChart3,
  Users,
  MapPin,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/cme/KpiCard";
import { DonutWithLegend } from "@/components/charts/Donut";
import { fmtNb, fmtPct } from "@/lib/format";
import Link from "next/link";

type SourceCoverageItem = {
  source: string;
  total: number;
  present: number;
};

type ScoreDistributionItem = {
  bucket: string;
  count: number;
};

type ActeurTypeItem = {
  type: string;
  count: number;
  avecNinea: number;
  geolocalises: number;
};

type ActeursData = {
  kpis: {
    totalActeurs: number;
    nbAvecNinea: number;
    nbGeolocalises: number;
    completudeMoyenne: number;
  };
  parType: ActeurTypeItem[];
};

type DashboardData = {
  kpis: {
    totalEntreprises: number;
    nbSigtas: number;
    nbSvl: number;
    nbPrematrice: number;
    nbScraping: number;
    nbAvecParcelles: number;
    totalParcelles: number;
    totalBiensPrematrice: number;
    scoreMoyenPresence: number;
  };
  sourceCoverage: SourceCoverageItem[];
  scoreDistribution: ScoreDistributionItem[];
  alertes: { type: string; count: number; severity: string }[];
  acteurs: ActeursData;
};

type RegionData = {
  region: string;
  total: number;
  sigtas: number;
  svl: number;
  prematrice: number;
  parcelles: number;
};

type TopEntreprise = {
  numero_ninea: string;
  raison_sociale: string;
  libelle_region: string;
  score_presence_sources: number;
  present_sigtas: boolean;
  present_svl: boolean;
  present_prematrice: boolean;
  a_parcelles: boolean;
  trouve_scraping: boolean;
};

const SOURCE_COLORS: Record<string, string> = {
  ANSD: "var(--source-ansd)",
  SIGTAS: "var(--source-sigtas)",
  SVL: "var(--source-svl)",
  PREMATRICE: "var(--source-prematrice)",
  PARCELLE: "var(--source-parcelle)",
  SCRAPING: "var(--source-scraping)",
};

const SCORE_BUCKET_COLORS: Record<string, string> = {
  "0 source": "#991b1b",
  "1 source": "#c2410c",
  "2 sources": "#c6a531",
  "3+ sources": "#166534",
};

const ALERTE_LABELS: Record<string, string> = {
  sans_sigtas: "Sans données SIGTAS",
  sans_svl: "Sans données SVL",
  sans_parcelle: "Sans parcelle cadastrale",
  aucune_source: "Aucune source secondaire",
};

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [regions, setRegions] = useState<RegionData[]>([]);
  const [topMost, setTopMost] = useState<TopEntreprise[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [d, r, t] = await Promise.all([
        fetchJson<DashboardData>("/api/cme/dashboard"),
        fetchJson<RegionData[]>("/api/cme/regions"),
        fetchJson<TopEntreprise[]>(
          "/api/cme/entreprises?limit=6&sort=score_presence_sources&order=desc",
        ),
      ]);
      if (cancelled) return;
      setData(d);
      setRegions(r ?? []);
      setTopMost(t ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis ?? {
    totalEntreprises: 0,
    nbSigtas: 0,
    nbSvl: 0,
    nbPrematrice: 0,
    nbScraping: 0,
    nbAvecParcelles: 0,
    totalParcelles: 0,
    totalBiensPrematrice: 0,
    scoreMoyenPresence: 0,
  };

  const total = Number(kpis.totalEntreprises) || 1;
  const scorePct = ((Number(kpis.scoreMoyenPresence) || 0) / 5) * 100;

  const coverageDonut = (
    Array.isArray(data?.sourceCoverage) ? data.sourceCoverage : []
  ).map((s) => ({
    label: s.source,
    value: Number(s.present) || 0,
    color: SOURCE_COLORS[s.source] ?? "#6b7280",
  }));

  const scoreDonut = (
    Array.isArray(data?.scoreDistribution) ? data.scoreDistribution : []
  ).map((s) => ({
    label: s.bucket,
    value: Number(s.count) || 0,
    color: SCORE_BUCKET_COLORS[s.bucket] ?? "#6b7280",
  }));

  const totalAlertes = (data?.alertes ?? []).reduce(
    (s, a) => s + (Number(a.count) || 0),
    0,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      {/* <div> */}
      {/* <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Vue d&apos;ensemble
        </h1>
        <p className="text-muted-foreground text-sm">
          Complétude des données — Centre des Moyennes Entreprises
        </p>
      </div> */}
      {/* 
       KPI Cards 
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Entreprises CME Scrapées"
          value={fmtNb(kpis.totalEntreprises)}
          accentColor="var(--primary)"
          icon={<Building2 size={20} />}
        />
        <KpiCard
          label="Sources SIGTAS"
          value={fmtPct((Number(kpis.nbSigtas) / total) * 100)}
          foot={`${fmtNb(kpis.nbSigtas)} / ${fmtNb(kpis.totalEntreprises)}`}
          accentColor="var(--source-sigtas)"
          icon={<Database size={20} />}
        />
        <KpiCard
          label="Sources SVL"
          value={fmtPct((Number(kpis.nbSvl) / total) * 100)}
          foot={`${fmtNb(kpis.nbSvl)} / ${fmtNb(kpis.totalEntreprises)}`}
          accentColor="var(--source-svl)"
          icon={<FileSearch size={20} />}
        />
        <KpiCard
          label="Score complétude moyen"
          value={fmtPct(scorePct)}
          foot={`${Number(kpis.scoreMoyenPresence || 0).toFixed(1)} / 5 sources`}
          accentColor="var(--source-prematrice)"
          icon={<BarChart3 size={20} />}
        />
      </div> 
      */}

      {/* Donuts */}
      {/*
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Couverture par source</CardTitle>
          </CardHeader>
          <CardContent>
            {coverageDonut.length > 0 ? (
              <DonutWithLegend
                data={coverageDonut}
                centerValue={fmtNb(kpis.totalEntreprises)}
                centerLabel="Total"
              />
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Score de complétude</CardTitle>
          </CardHeader>
          <CardContent>
            {scoreDonut.length > 0 ? (
              <DonutWithLegend
                data={scoreDonut}
                centerValue={fmtPct(scorePct)}
                centerLabel="Moy."
              />
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>
      </div>
      */}

      {/* Acteurs immobiliers */}
      <ActeursSection acteurs={data?.acteurs ?? null} />

      {/* Regions + Alertes */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition par région</CardTitle>
          </CardHeader>
          <CardContent>
            {regions.length > 0 ? (
              <div className="space-y-3">
                {/* Légende */}
                <div className="flex flex-wrap gap-x-4 gap-y-1 pb-1 border-b border-border">
                  {[
                    { label: "SIGTAS", color: "var(--source-sigtas)" },
                    { label: "SVL", color: "var(--source-svl)" },
                    { label: "Prématrice", color: "var(--source-prematrice)" },
                    { label: "Parcelles", color: "var(--source-parcelle)" },
                  ].map(({ label, color }) => (
                    <span key={label} className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0 inline-block" style={{ background: color }} />
                      {label}
                    </span>
                  ))}
                </div>
                {regions.slice(0, 10).map((r) => {
                  const maxTotal = regions[0]?.total ?? 1;
                  const safeTotal = r.total || 1;
                  const segments = [
                    { key: "sigtas",     color: "var(--source-sigtas)",     value: r.sigtas },
                    { key: "svl",        color: "var(--source-svl)",        value: r.svl },
                    { key: "prematrice", color: "var(--source-prematrice)", value: r.prematrice },
                    { key: "parcelles",  color: "var(--source-parcelle)",   value: r.parcelles },
                  ];
                  return (
                    <div key={r.region} className="flex items-center gap-3">
                      <span
                        className="text-xs text-muted-foreground w-24 truncate shrink-0"
                        title={r.region}
                      >
                        {r.region}
                      </span>
                      <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full flex"
                          style={{ width: `${(r.total / maxTotal) * 100}%` }}
                        >
                          {segments.map(({ key, color, value }) => (
                            <div
                              key={key}
                              className="h-full"
                              style={{
                                width: `${(value / safeTotal) * 100}%`,
                                background: color,
                              }}
                              title={`${key}: ${fmtNb(value)}`}
                            />
                          ))}
                        </div>
                      </div>
                      <span className="text-xs font-semibold w-10 text-right">
                        {fmtNb(r.total)}
                      </span>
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
            <CardTitle className="text-base">
              Alertes — données manquantes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {totalAlertes > 0 ? (
              <div className="space-y-2">
                {(data?.alertes ?? []).map((a) => (
                  <div
                    key={a.type}
                    className={`alert-card ${a.severity === "critique" ? "critical" : a.severity === "eleve" ? "high" : "medium"}`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">
                        {ALERTE_LABELS[a.type] ?? a.type.replace(/_/g, " ")}
                      </span>
                      <span className="font-bold">{fmtNb(a.count)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune alerte</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top least covered enterprises */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Entreprises les plus couvertes
            </CardTitle>
            <Link
              href="/entreprises"
              className="text-xs text-primary hover:underline"
            >
              Voir tout →
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {topMost.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>NINEA</th>
                    <th>Raison sociale</th>
                    <th>Région</th>
                    <th>SIGTAS</th>
                    <th>SVL</th>
                    <th>PREMATRICE</th>
                    <th>Parcelles</th>
                    <th>Scraping</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {topMost.map((e) => (
                    <tr key={e.numero_ninea}>
                      <td className="font-mono text-xs">{e.numero_ninea}</td>
                      <td className="font-medium">{e.raison_sociale}</td>
                      <td className="text-muted-foreground">
                        {e.libelle_region}
                      </td>
                      <td>
                        <SourceDot present={e.present_sigtas} />
                      </td>
                      <td>
                        <SourceDot present={e.present_svl} />
                      </td>
                      <td>
                        <SourceDot present={e.present_prematrice} />
                      </td>
                      <td>
                        <SourceDot present={e.a_parcelles} />
                      </td>
                      <td>
                        <SourceDot present={e.trouve_scraping} />
                      </td>
                      <td className="font-bold">
                        {e.score_presence_sources ?? 0} / 5
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Aucune donnée disponible
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SourceDot({ present }: { present: boolean }) {
  return (
    <span
      className="inline-block w-2.5 h-2.5 rounded-full"
      style={{ background: present ? "#166534" : "#991b1b" }}
      title={present ? "Présent" : "Absent"}
    />
  );
}

const ACTEUR_TYPE_COLORS: Record<string, string> = {
  Promoteur: "var(--source-sigtas)",
  SCI: "var(--source-svl)",
  Agence: "var(--source-prematrice)",
  Constructeur: "var(--source-parcelle)",
  Lotisseur: "var(--source-scraping)",
};

function ActeursSection({ acteurs }: { acteurs: ActeursData | null }) {
  if (!acteurs) return null;

  const ak = acteurs.kpis;
  const totalActeurs = Number(ak.totalActeurs) || 0;
  const nbNinea = Number(ak.nbAvecNinea) || 0;
  const nbGeo = Number(ak.nbGeolocalises) || 0;
  const completude = Number(ak.completudeMoyenne) || 0;
  const parType = Array.isArray(acteurs.parType) ? acteurs.parType : [];

  if (totalActeurs === 0 && parType.length === 0) return null;

  const maxCount = parType.length > 0 ? Number(parType[0].count) || 1 : 1;

  const typeDonut = parType.map((t) => ({
    label: t.type,
    value: Number(t.count) || 0,
    color: ACTEUR_TYPE_COLORS[t.type] ?? "#6b7280",
  }));

  return (
    <>
      {/* Section header */}
      <div className="pt-2">
        <h2
          className="text-lg font-bold"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Acteurs immobiliers
        </h2>
        <p className="text-muted-foreground text-sm">
          Données issues du scraping web (promoteurs, SCI, agences,
          constructeurs, lotisseurs)
        </p>
      </div>

      {/* Acteurs KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total acteurs"
          value={fmtNb(totalActeurs)}
          accentColor="var(--source-scraping)"
          icon={<Users size={20} />}
        />
        <KpiCard
          label="Avec NINEA"
          value={fmtPct(totalActeurs ? (nbNinea / totalActeurs) * 100 : 0)}
          foot={`${fmtNb(nbNinea)} / ${fmtNb(totalActeurs)}`}
          accentColor="var(--source-sigtas)"
          icon={<Database size={20} />}
        />
        <KpiCard
          label="Géolocalisés"
          value={fmtPct(totalActeurs ? (nbGeo / totalActeurs) * 100 : 0)}
          foot={`${fmtNb(nbGeo)} / ${fmtNb(totalActeurs)}`}
          accentColor="var(--source-parcelle)"
          icon={<MapPin size={20} />}
        />
        <KpiCard
          label="Complétude moyenne"
          value={completude.toFixed(1)}
          accentColor="var(--source-prematrice)"
          icon={<BarChart3 size={20} />}
        />
      </div>

      {/* Donut + barres par type */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition par type</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center ">
            {typeDonut.length > 0 ? (
              <DonutWithLegend
                data={typeDonut}
                centerValue={fmtNb(totalActeurs)}
                centerLabel="Acteurs"
                size={280}
                className="flex-col items-center"
              />
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              NINEA et géolocalisation par type
            </CardTitle>
          </CardHeader>
          <CardContent>
            {parType.length > 0 ? (
              <div className="space-y-3">
                {parType.map((t) => {
                  const count = Number(t.count) || 0;
                  const ninea = Number(t.avecNinea) || 0;
                  const geo = Number(t.geolocalises) || 0;
                  return (
                    <div key={t.type} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">{t.type}</span>
                        <span className="text-xs text-muted-foreground">
                          {fmtNb(count)}
                        </span>
                      </div>
                      <div className="flex-1 h-4 bg-muted rounded-full overflow-hidden flex">
                        <div
                          className="h-full"
                          style={{
                            width: `${(count / maxCount) * 100}%`,
                            background: ACTEUR_TYPE_COLORS[t.type] ?? "#6b7280",
                            opacity: 0.3,
                          }}
                          title={`Total: ${count}`}
                        />
                      </div>
                      <div className="flex gap-4 text-[11px] text-muted-foreground">
                        <span>
                          NINEA :{" "}
                          <strong className="text-foreground">
                            {fmtPct(count ? (ninea / count) * 100 : 0)}
                          </strong>
                        </span>
                        <span>
                          Géoloc. :{" "}
                          <strong className="text-foreground">
                            {fmtPct(count ? (geo / count) * 100 : 0)}
                          </strong>
                        </span>
                      </div>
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
    </>
  );
}
