"use client";

import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Search, FileText, Ruler, Landmark, Map as MapIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/cme/KpiCard";
import { StackedAreaChart } from "@/components/charts/StackedAreaChart";
import { FilterChip } from "@/components/cme/FilterChip";
import { PermisDrawer } from "@/components/cme/PermisDrawer";
import type { PermisRow } from "@/components/cme/PermisDrawer";
import { fmtNb } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { PermisEvolutionRaw, MatriceTravauxUsage } from "@/types/cme";
import Link from "next/link";

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

type PermisKpis = {
  totalPermis: number;
  totalSurfaceBatie: number;
  nbBail: number;
  nbTitreFoncier: number;
  nbAccorde: number;
  nbRefuse: number;
};

// Color palette for type_travaux series
const TRAVAUX_COLORS = [
  "#c6a531",
  "#2563eb",
  "#166534",
  "#991b1b",
  "#9333ea",
  "#c2410c",
  "#0891b2",
  "#6b5e50",
  "#dc2626",
  "#4f46e5",
];

export default function PermisPage() {
  const searchParams = useSearchParams();

  const [kpis, setKpis] = useState<PermisKpis | null>(null);
  const [evolutionRaw, setEvolutionRaw] = useState<PermisEvolutionRaw[]>([]);
  const [matrice, setMatrice] = useState<MatriceTravauxUsage[]>([]);
  const [filterOptions, setFilterOptions] = useState<{
    annees: number[];
    etats: string[];
    types_travaux: string[];
    usages: string[];
  }>({ annees: [], etats: [], types_travaux: [], usages: [] });
  const [permis, setPermis] = useState<PermisRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedPermis, setSelectedPermis] = useState<PermisRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Filters — initialise search depuis URL si présente
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [annee, setAnnee] = useState("");
  const [typeTravaux, setTypeTravaux] = useState("");
  const [usage, setUsage] = useState("");
  const [risqueFiscal, setRisqueFiscal] = useState("");
  const [hasNicad, setHasNicad] = useState("");
  const [hasNinea, setHasNinea] = useState("");

  const LIMIT = 10;

  useEffect(() => {
    Promise.all([
      fetchJson<PermisKpis>("/api/cme/permis/kpis"),
      fetchJson<PermisEvolutionRaw[]>("/api/cme/permis/evolution"),
      fetchJson<MatriceTravauxUsage[]>("/api/cme/permis/matrice"),
      fetchJson<{
        annees: number[];
        etats: string[];
        types_travaux: string[];
        usages: string[];
      }>("/api/cme/permis/map?filters=1"),
    ]).then(([kp, ev, mat, flt]) => {
      setKpis(kp ?? null);
      setEvolutionRaw(ev ?? []);
      setMatrice(mat ?? []);
      if (flt) setFilterOptions(flt);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const qs = buildQuery({
        search: search || undefined,
        annee,
        type_travaux: typeTravaux,
        usage,
        risque_fiscal: risqueFiscal || undefined,
        has_nicad: hasNicad || undefined,
        has_ninea: hasNinea || undefined,
        limit: LIMIT,
        offset: page * LIMIT,
      });
      const data = await fetchJson<PermisRow[]>(`/api/cme/permis${qs}`);
      if (!cancelled) {
        setPermis(data ?? []);
        setTotalCount((data ?? [])[0]?.total_count ?? (data ?? []).length);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [search, annee, typeTravaux, usage, risqueFiscal, hasNicad, hasNinea, page]);

  // Pivot raw evolution data: { annee, categorie, count }[] → labels + series
  const { labels, series } = useMemo(() => {
    if (!evolutionRaw.length) return { labels: [], series: [] };

    const anneesSet = new Set<number>();
    const catSet = new Set<string>();
    for (const r of evolutionRaw) {
      anneesSet.add(r.annee);
      catSet.add(r.categorie);
    }
    const sortedAnnees = [...anneesSet].sort((a, b) => a - b);

    // Sort categories by total count descending so the biggest shows first
    const catTotals = new Map<string, number>();
    for (const r of evolutionRaw) {
      catTotals.set(r.categorie, (catTotals.get(r.categorie) ?? 0) + r.count);
    }
    const sortedCats = [...catSet].sort(
      (a, b) => (catTotals.get(b) ?? 0) - (catTotals.get(a) ?? 0),
    );

    const lookup = new Map<string, number>();
    for (const r of evolutionRaw) {
      lookup.set(`${r.annee}|${r.categorie}`, r.count);
    }

    const chartLabels = sortedAnnees.map(String);
    const chartSeries = sortedCats.map((cat, idx) => ({
      label: cat,
      color: TRAVAUX_COLORS[idx % TRAVAUX_COLORS.length],
      data: sortedAnnees.map((a) => lookup.get(`${a}|${cat}`) ?? 0),
    }));

    return { labels: chartLabels, series: chartSeries };
  }, [evolutionRaw]);

  // Matrice travaux × usage
  const travauxTypes = [...new Set(matrice.map((m) => m.type_travaux))];
  const usages = [...new Set(matrice.map((m) => m.usage))];
  const matriceLookup = new Map(
    matrice.map((m) => [`${m.type_travaux}|${m.usage}`, m.count]),
  );

  const anneeOptions = filterOptions.annees.map((a) => ({
    value: String(a),
    label: String(a),
  }));
  const travauxOptions = filterOptions.types_travaux.map((t) => ({
    value: t,
    label: t,
  }));
  const usageOptions = filterOptions.usages.map((u) => ({
    value: u,
    label: u,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Permis de construire
          </h1>
          <p className="text-sm text-muted-foreground">
            Suivi TELEDAC des autorisations de construire
          </p>
        </div>
        <Link
          href="/permis/map"
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border hover:bg-muted transition-colors"
        >
          <MapIcon size={16} />
          Voir sur la carte
        </Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Permis enregistrés"
          value={kpis ? fmtNb(kpis.totalPermis) : "—"}
          accentColor="var(--primary)"
          icon={<FileText size={20} />}
        />
        <KpiCard
          label="Surface bâtie totale"
          value={kpis ? `${fmtNb(kpis.totalSurfaceBatie)} m²` : "—"}
          accentColor="var(--chart-4)"
          icon={<Ruler size={20} />}
        />
        <KpiCard
          label="Bail"
          value={kpis ? fmtNb(kpis.nbBail) : "—"}
          accentColor="var(--chart-4)"
          icon={<FileText size={20} />}
        />
        <KpiCard
          label="Titre foncier"
          value={kpis ? fmtNb(kpis.nbTitreFoncier) : "—"}
          accentColor="var(--primary)"
          icon={<Landmark size={20} />}
        />
      </div>

      {/* Evolution + Matrice */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-stretch">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Évolution par type de travaux
            </CardTitle>
          </CardHeader>
          <CardContent>
            <StackedAreaChart labels={labels} series={series} />
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="text-base">Matrice Travaux × Usage</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            {matrice.length > 0 ? (
              <div className="overflow-auto flex-1">
                <table className="w-full h-full text-[10px] font-mono">
                  <thead>
                    <tr>
                      <th className="text-left p-1" />
                      {usages.map((u) => (
                        <th
                          key={u}
                          className="text-center p-1 truncate max-w-[60px]"
                          title={u}
                        >
                          {u.length > 8 ? u.slice(0, 7) + "\u2026" : u}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {travauxTypes.map((t) => (
                      <tr key={t}>
                        <td
                          className="p-1 text-muted-foreground truncate"
                          title={t}
                        >
                          {t.length > 14 ? t.slice(0, 13) + "\u2026" : t}
                        </td>
                        {usages.map((u) => {
                          const cnt = matriceLookup.get(`${t}|${u}`) ?? 0;
                          return (
                            <td key={u} className="p-0.5 text-center">
                              <div
                                className="rounded-sm py-5"
                                style={{
                                  background:
                                    cnt > 0
                                      ? `rgba(198, 165, 49, ${Math.min(cnt / 100, 1) * 0.7 + 0.1})`
                                      : "var(--muted)",
                                }}
                              >
                                {cnt}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune donnée</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registre des permis</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                placeholder="N° dossier, NINEA, raison sociale…"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="bg-card border rounded-full pl-9 pr-3 py-1.5 text-xs w-60 focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <FilterChip
              label="Année"
              value={annee}
              options={anneeOptions}
              onChange={(v) => {
                setAnnee(v);
                setPage(0);
              }}
            />
            <FilterChip
              label="Type travaux"
              value={typeTravaux}
              options={travauxOptions}
              onChange={(v) => {
                setTypeTravaux(v);
                setPage(0);
              }}
            />
            <FilterChip
              label="Usage"
              value={usage}
              options={usageOptions}
              onChange={(v) => {
                setUsage(v);
                setPage(0);
              }}
            />
            <FilterChip
              label="NICAD"
              value={hasNicad}
              options={[
                { value: "true",  label: "Avec NICAD" },
                { value: "false", label: "Sans NICAD" },
              ]}
              onChange={(v) => { setHasNicad(v); setPage(0); }}
            />
            <FilterChip
              label="NINEA"
              value={hasNinea}
              options={[
                { value: "true",  label: "Avec NINEA" },
                { value: "false", label: "Sans NINEA" },
              ]}
              onChange={(v) => { setHasNinea(v); setPage(0); }}
            />
          </div>

          {loading ? (
            <div className="space-y-2">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : permis.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>TELEDAC</th>
                    <th>Demandeur</th>
                    <th>Type dem.</th>
                    <th>Pour le compte de</th>
                    <th>NINEA</th>
                    <th>Raison sociale</th>
                    <th>Nom commercial</th>
                    <th>Commune</th>
                    <th>NICAD</th>
                    <th>Type travaux</th>
                    <th>Usage</th>
                    <th>Type bâtiment</th>
                    <th>Niveaux</th>
                    <th>Surface</th>
                    <th>Type foncier</th>
                    <th>État</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {permis.map((p) => {
                    const etatLc = (p.etat_simplifie ?? "").toLowerCase();
                    const etatClass = etatLc.includes("accord")
                      ? "bg-green-100 text-green-800"
                      : etatLc.includes("refus")
                        ? "bg-red-100 text-red-800"
                        : "bg-yellow-100 text-yellow-800";
                    return (
                      <tr
                        key={p.numero_dossier}
                        className="cursor-pointer"
                        onClick={() => { setSelectedPermis(p); setDrawerOpen(true); }}
                      >
                        <td className="font-mono text-xs">{p.numero_dossier}</td>
                        <td className="text-xs max-w-[130px] truncate" title={p.prenom_nom ?? ""}>{p.prenom_nom || "—"}</td>
                        <td className="text-xs">{p.type_demandeur || "—"}</td>
                        <td className="text-xs max-w-[130px] truncate" title={p.pour_compte_de ?? ""}>{p.pour_compte_de || "—"}</td>
                        <td className="font-mono text-xs">
                          <Link href={`/entreprises?search=${p.ninea}`} className="text-primary hover:underline">
                            {p.ninea}
                          </Link>
                        </td>
                        <td className="font-medium max-w-[150px] truncate" title={p.raison_sociale}>{p.raison_sociale}</td>
                        <td className="text-xs max-w-[120px] truncate" title={p.nom_commercial ?? ""}>{p.nom_commercial || "—"}</td>
                        <td className="text-xs">{p.commune || "—"}</td>
                        <td className="font-mono text-xs">{p.nicad || "—"}</td>
                        <td className="text-xs max-w-[120px] truncate" title={p.type_travaux ?? p.type_travaux_simplifie ?? ""}>{p.type_travaux || p.type_travaux_simplifie || "—"}</td>
                        <td className="text-xs">{p.usage_simplifie || "—"}</td>
                        <td className="text-xs max-w-[100px] truncate" title={p.type_batiment ?? ""}>{p.type_batiment || "—"}</td>
                        <td className="text-xs text-center">{p.nombre_niveaux ?? "—"}</td>
                        <td className="text-xs">{p.superficie_batie_m2 ? `${fmtNb(p.superficie_batie_m2)} m²` : "—"}</td>
                        <td className="text-xs max-w-[100px] truncate" title={p.type_foncier ?? ""}>{p.type_foncier || "—"}</td>
                        <td>
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${etatClass}`}
                          >
                            {p.etat_simplifie}
                          </span>
                        </td>
                        <td className="text-xs whitespace-nowrap">
                          {p.date_dossier
                            ? new Date(p.date_dossier).toLocaleDateString(
                                "fr-FR",
                              )
                            : (p.annee_dossier ?? "—")}
                        </td>
                        {/* <td>
                          {p.flag_risque_fiscal ? (
                            <span className="badge-risk-critique">Oui</span>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              Non
                            </span>
                          )}
                        </td> */}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Aucun permis trouvé
            </p>
          )}

          {totalCount > LIMIT && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Affichage {page * LIMIT + 1}-
                {Math.min((page + 1) * LIMIT, totalCount)} sur{" "}
                {fmtNb(totalCount)}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                  className="px-3 py-1 rounded border disabled:opacity-40 hover:bg-muted"
                >
                  Précédent
                </button>
                <button
                  disabled={(page + 1) * LIMIT >= totalCount}
                  onClick={() => setPage(page + 1)}
                  className="px-3 py-1 rounded border disabled:opacity-40 hover:bg-muted"
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <PermisDrawer
        permis={selectedPermis}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
