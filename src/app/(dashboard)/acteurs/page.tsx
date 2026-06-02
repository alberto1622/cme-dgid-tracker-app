"use client";

import { useEffect, useState } from "react";
import { Search, CheckCircle2, XCircle, FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { FilterChip } from "@/components/cme/FilterChip";
import { KpiCard } from "@/components/cme/KpiCard";
import { ActeurDrawer } from "@/components/cme/ActeurDrawer";
import { fmtNb, fmtPct, fmtFcfa } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { CmeActeur, ActeurFilters } from "@/types/cme";

const TYPE_COLORS: Record<string, string> = {
  Promoteur: "var(--source-sigtas)",
  SCI: "var(--source-svl)",
  Agence: "var(--source-prematrice)",
  Constructeur: "var(--source-parcelle)",
  Lotisseur: "var(--source-scraping)",
};

function CompletudeBadge({ score }: { score: number | null }) {
  const v = Number(score) || 0;
  const color =
    v >= 75
      ? "var(--risk-low)"
      : v >= 50
        ? "var(--risk-medium)"
        : v >= 25
          ? "var(--risk-high)"
          : "var(--risk-critical)";
  const bg =
    v >= 75
      ? "var(--risk-low-bg)"
      : v >= 50
        ? "var(--risk-medium-bg)"
        : v >= 25
          ? "var(--risk-high-bg)"
          : "var(--risk-critical-bg)";
  return (
    <span
      className="text-xs font-medium px-2 py-0.5 rounded-full"
      style={{ backgroundColor: bg, color }}
    >
      {fmtPct(v)}
    </span>
  );
}

function BoolDot({ value, label }: { value: boolean; label?: string }) {
  return (
    <span title={label}>
      {value ? (
        <CheckCircle2 size={15} className="text-green-600" />
      ) : (
        <XCircle size={15} className="text-red-400" />
      )}
    </span>
  );
}

function SourceDots({ acteur }: { acteur: CmeActeur }) {
  const sources: [string, boolean][] = [
    ["ANSD", acteur.est_present_ansd],
    ["SIGTAS", acteur.est_present_sigtas],
    ["SVL", acteur.est_present_svl],
  ];
  return (
    <div className="flex items-center gap-0.5">
      {sources.map(([label, present]) => (
        <span
          key={label}
          className="inline-block w-2.5 h-2.5 rounded-full"
          style={{ background: present ? "#166534" : "#e5e7eb" }}
          title={`${label}: ${present ? "Oui" : "Non"}`}
        />
      ))}
    </div>
  );
}

export default function ActeursPage() {
  const [acteurs, setActeurs] = useState<CmeActeur[]>([]);
  const [filters, setFilters] = useState<ActeurFilters>({
    types: [],
    sources: [],
    regions: [],
    villes: [],
    secteurs: [],
  });
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<CmeActeur | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Filter state
  const [search, setSearch] = useState("");
  const [typeActeur, setTypeActeur] = useState("");
  const [sourceScraper, setSourceScraper] = useState("");
  const [region, setRegion] = useState("");
  const [ville, setVille] = useState("");
  const [secteur, setSecteur] = useState("");
  const [ninea, setNinea] = useState("");
  const [geo, setGeo] = useState("");

  const LIMIT = 50;

  // KPI state
  const [kpis, setKpis] = useState<{
    total: number;
    ninea: number;
    geo: number;
    completude: number;
    totalParcelles: number;
    totalBiens: number;
    presenceMoyenne: number;
  } | null>(null);

  // Load KPIs from dashboard endpoint on mount
  useEffect(() => {
    fetch("/api/cme/dashboard", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.acteurs?.kpis) {
          const ak = data.acteurs.kpis;
          setKpis({
            total: Number(ak.totalActeurs) || 0,
            ninea: Number(ak.nbAvecNinea) || 0,
            geo: Number(ak.nbGeolocalises) || 0,
            completude: Number(ak.completudeMoyenne) || 0,
            totalParcelles: Number(ak.totalParcelles) || 0,
            totalBiens: Number(ak.totalBiens) || 0,
            presenceMoyenne: Number(ak.presenceMoyenne) || 0,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const qs = buildQuery({
        search,
        type_acteur: typeActeur,
        source_scraper: sourceScraper,
        region,
        ville,
        secteur_activite: secteur,
        a_ninea: ninea,
        a_geolocalisation: geo,
        limit: LIMIT,
        offset: page * LIMIT,
      });
      try {
        const res = await fetch(`/api/cme/acteurs${qs}`, { cache: "no-store" });
        if (!cancelled && res.ok) {
          const rows: CmeActeur[] = await res.json();
          setActeurs(rows);
          setTotalCount(Number(rows[0]?.total_count) || rows.length);
        }
      } catch {
        /* empty */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    search,
    typeActeur,
    sourceScraper,
    region,
    ville,
    secteur,
    ninea,
    geo,
    page,
  ]);

  useEffect(() => {
    fetch("/api/cme/acteurs?filters=1")
      .then((r) =>
        r.ok
          ? r.json()
          : { types: [], sources: [], regions: [], villes: [], secteurs: [] },
      )
      .then(setFilters)
      .catch(() => {});
  }, []);

  function openDrawer(a: CmeActeur) {
    setSelected(a);
    setDrawerOpen(true);
  }

  const nineaOptions = [
    { value: "true", label: "Avec NINEA" },
    { value: "false", label: "Sans NINEA" },
  ];
  const geoOptions = [
    { value: "true", label: "Géolocalisé" },
    { value: "false", label: "Non géolocalisé" },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Acteurs immobiliers
        </h1>
        <p className="text-sm text-muted-foreground">
          Référentiel des acteurs du secteur immobilier sénégalais — promoteurs,
          SCI, agences, constructeurs, lotisseurs
        </p>
      </div>

      {/* KPIs */}
      {kpis && kpis.total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Total acteurs"
            value={fmtNb(kpis.total)}
            accentColor="var(--primary)"
          />
          <KpiCard
            label="Avec NINEA"
            value={fmtNb(kpis.ninea)}
            foot={
              kpis.total > 0
                ? `${((kpis.ninea / kpis.total) * 100).toFixed(0)}%`
                : undefined
            }
            accentColor="var(--source-sigtas)"
          />
          <KpiCard
            label="Géolocalisés"
            value={fmtNb(kpis.geo)}
            foot={
              kpis.total > 0
                ? `${((kpis.geo / kpis.total) * 100).toFixed(0)}%`
                : undefined
            }
            accentColor="var(--source-prematrice)"
          />
          <KpiCard
            label="Complétude moy."
            value={fmtPct(kpis.completude)}
            accentColor="var(--source-svl)"
          />
          <KpiCard
            label="Parcelles"
            value={fmtNb(kpis.totalParcelles)}
            accentColor="var(--source-parcelle)"
          />
          {/* <KpiCard label="Biens" value={fmtNb(kpis.totalBiens)} accentColor="var(--source-scraping)" />
          <KpiCard label="Sources moy." value={`${kpis.presenceMoyenne}/5`} accentColor="var(--primary)" /> */}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="Rechercher nom, NINEA, enseigne…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="bg-card border rounded-full pl-9 pr-3 py-1.5 text-xs w-64 focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <FilterChip
          label="Type"
          value={typeActeur}
          options={filters.types.map((t) => ({ value: t, label: t }))}
          onChange={(v) => {
            setTypeActeur(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="Région"
          value={region}
          options={filters.regions.map((r) => ({ value: r, label: r }))}
          onChange={(v) => {
            setRegion(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="Ville"
          value={ville}
          options={filters.villes.map((v) => ({ value: v, label: v }))}
          onChange={(v) => {
            setVille(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="Secteur"
          value={secteur}
          options={filters.secteurs.map((s) => ({ value: s, label: s }))}
          onChange={(v) => {
            setSecteur(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="Source"
          value={sourceScraper}
          options={filters.sources.map((s) => ({ value: s, label: s }))}
          onChange={(v) => {
            setSourceScraper(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="NINEA"
          value={ninea}
          options={nineaOptions}
          onChange={(v) => {
            setNinea(v);
            setPage(0);
          }}
        />
        <FilterChip
          label="Géoloc."
          value={geo}
          options={geoOptions}
          onChange={(v) => {
            setGeo(v);
            setPage(0);
          }}
        />

        <span className="ml-auto text-xs text-muted-foreground">
          {fmtNb(totalCount)} résultat(s)
        </span>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(10)].map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : acteurs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dénomination</th>
                    <th>Type</th>
                    <th>Région · Ville</th>
                    <th>Secteur</th>
                    <th>Capital</th>
                    <th>NINEA</th>
                    <th>Géoloc.</th>
                    <th>Sources</th>
                    <th>Parcelles</th>
                    <th>Permis TELEDAC</th>
                    {/* <th>Complétude</th> */}
                  </tr>
                </thead>
                <tbody>
                  {acteurs.map((a, i) => {
                    const typeColor =
                      TYPE_COLORS[a.type_acteur ?? ""] ?? "#6b7280";
                    return (
                      <tr
                        key={a.actor_id ?? i}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => openDrawer(a)}
                      >
                        <td className="max-w-55">
                          <div className="font-medium truncate">
                            {a.denomination || a.enseigne || "—"}
                          </div>
                          {a.ninea && (
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {a.ninea}
                            </span>
                          )}
                        </td>
                        <td>
                          {a.type_acteur ? (
                            <span
                              className="text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap"
                              style={{
                                backgroundColor: typeColor + "20",
                                color: typeColor,
                              }}
                            >
                              {a.type_acteur}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="text-xs text-muted-foreground">
                          {a.region}
                          {a.ville ? ` · ${a.ville}` : ""}
                        </td>
                        <td className="text-xs max-w-35 truncate">
                          {a.secteur_activite || "—"}
                        </td>
                        <td className="text-xs">{fmtFcfa(a.capital)}</td>
                        <td className="text-center">
                          <BoolDot value={a.a_ninea} label="NINEA" />
                        </td>
                        <td className="text-center">
                          <BoolDot
                            value={a.a_geolocalisation}
                            label="Géolocalisation"
                          />
                        </td>
                        <td>
                          <SourceDots acteur={a} />
                        </td>
                        <td className="text-center font-mono text-xs">
                          {fmtNb(a.nombre_parcelles)}
                        </td>
                        <td>
                          {a.nb_permis_teledac > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <FileText
                                size={13}
                                className="text-muted-foreground shrink-0"
                              />
                              <span className="font-mono text-xs font-semibold">
                                {a.nb_permis_teledac}
                              </span>
                              {a.nb_permis_accordes > 0 && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 text-green-800">
                                  {a.nb_permis_accordes} acc.
                                </span>
                              )}
                              {a.nb_risque_fiscal > 0 && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-800">
                                  {a.nb_risque_fiscal} risque
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                        {/* <td>
                          <CompletudeBadge score={a.score_completude} />
                        </td> */}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              Aucun acteur trouvé
            </p>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalCount > LIMIT && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Affichage {page * LIMIT + 1}-
            {Math.min((page + 1) * LIMIT, totalCount)} sur {fmtNb(totalCount)}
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

      {/* Drawer */}
      <ActeurDrawer
        acteur={selected}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
