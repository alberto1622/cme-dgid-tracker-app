"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  Users,
  FileText,
  // AlertTriangle,
  Building2,
  Search,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChip } from "@/components/cme/FilterChip";
import { RiskBadge } from "@/components/cme/RiskBadge";
import { FiscalBadge } from "@/components/cme/FiscalBadge";
import { fmtNb } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { MapParcelle } from "@/components/map/parcelle-types";
import { worstRisk, worstFiscal } from "@/components/map/parcelle-helpers";
import type { UnifiedLayerMode } from "@/components/map/UnifiedLeafletMap";

const LeafletMap = dynamic(() => import("@/components/map/UnifiedLeafletMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export default function CartographiePageWrapper() {
  return (
    <Suspense fallback={<Skeleton className="h-full w-full" />}>
      <CartographiePage />
    </Suspense>
  );
}

type UnifiedFilters = {
  communes: string[];
  regions: string[];
  types_acteur: string[];
  annees_permis: number[];
  etats_permis: string[];
  types_travaux: string[];
  usages: string[];
};

// const LAYER_MODES: { value: UnifiedLayerMode; label: string }[] = [
//   { value: "risque", label: "Risque" },
//   { value: "fiscal", label: "Fiscal" },
//   { value: "valeur", label: "Valeur" },
//   { value: "acteur", label: "Type acteur" },
//   { value: "etat_permis", label: "État permis" },
//   { value: "risque_fiscal_permis", label: "Risque fiscal permis" },
//   { value: "densite_permis", label: "Densité permis" },
// ];

function CartographiePage() {
  const searchParams = useSearchParams();
  const initialSource =
    searchParams.get("source") === "permis"
      ? "permis_only"
      : searchParams.get("source") === "acteurs"
        ? "acteurs_only"
        : "";

  const [parcelles, setParcelles] = useState<MapParcelle[]>([]);
  const [filters, setFilters] = useState<UnifiedFilters>({
    communes: [],
    regions: [],
    types_acteur: [],
    annees_permis: [],
    etats_permis: [],
    types_travaux: [],
    usages: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedNicad, setSelectedNicad] = useState<string | null>(null);
  const [layerMode, setLayerMode] = useState<UnifiedLayerMode>("risque");

  // Filter state
  const [commune, setCommune] = useState("");
  const [region, setRegion] = useState("");
  const [source, setSource] = useState(initialSource);
  const [risque, setRisque] = useState("");
  const [fiscal, setFiscal] = useState("");
  const [typeActeur, setTypeActeur] = useState("");
  const [anneePermis, setAnneePermis] = useState("");
  const [etatPermis, setEtatPermis] = useState("");
  const [typeTravaux, setTypeTravaux] = useState("");
  const [risqueFiscal, setRisqueFiscal] = useState("");
  const [search, setSearch] = useState("");

  // Fetch data
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const qs = buildQuery({
        commune,
        region,
        source: source || undefined,
        risque,
        fiscal,
        type_acteur: typeActeur,
        annee_permis: anneePermis,
        etat_permis: etatPermis,
        type_travaux: typeTravaux,
        risque_fiscal: risqueFiscal || undefined,
        search: search || undefined,
        limit: 1000,
      });
      try {
        const res = await fetch(`/api/cme/cartographie${qs}`, {
          cache: "no-store",
        });
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) setParcelles(data);
        }
      } catch {
        /* network error */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    commune,
    region,
    source,
    risque,
    fiscal,
    typeActeur,
    anneePermis,
    etatPermis,
    typeTravaux,
    risqueFiscal,
    search,
  ]);

  // Fetch filter options
  useEffect(() => {
    fetch("/api/cme/cartographie?filters=1")
      .then((r) =>
        r.ok
          ? r.json()
          : {
              communes: [],
              regions: [],
              types_acteur: [],
              annees_permis: [],
              etats_permis: [],
              types_travaux: [],
              usages: [],
            },
      )
      .then(setFilters)
      .catch(() => {});
  }, []);

  // KPIs computed client-side
  const totalParcelles = parcelles.length;
  const totalActeurs = parcelles.reduce(
    (s, p) => s + (p.acteurs?.length ?? 0),
    0,
  );
  const totalPermis = parcelles.reduce(
    (s, p) => s + (p.permis?.length ?? 0),
    0,
  );
  // const nbRisqueFiscal = parcelles.reduce(
  //   (s, p) => s + (p.permis ?? []).filter((pc) => pc.flag_risque_fiscal).length,
  //   0,
  // );

  // Filter options
  const riskOpts = [
    { value: "critique", label: "Critique" },
    { value: "eleve", label: "Élevé" },
    { value: "moyen", label: "Moyen" },
    { value: "faible", label: "Faible" },
  ];
  const fiscalOpts = [
    { value: "a_jour", label: "À jour" },
    { value: "partiel", label: "Partiel" },
    { value: "non_declare", label: "Non déclaré" },
  ];
  const sourceOpts = [
    { value: "acteurs_only", label: "Acteurs seuls" },
    { value: "permis_only", label: "Permis seuls" },
  ];

  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-6.5rem)] overflow-hidden -mt-3">
      {/* Header + Layer mode toggles */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Cartographie unifiée
          </h1>
          <p className="text-sm text-muted-foreground">
            Acteurs, entreprises, permis et locataires sur une seule carte
          </p>
        </div>
        <div className="flex flex-wrap gap-4 mr-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
            <MapPin size={14} className="text-muted-foreground" />
            <span className="font-semibold">{fmtNb(totalParcelles)}</span>
            <span className="text-muted-foreground">parcelles</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
            <Building2 size={14} className="text-muted-foreground" />
            <span className="font-semibold">{fmtNb(totalActeurs)}</span>
            <span className="text-muted-foreground">acteurs</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
            <FileText size={14} className="text-muted-foreground" />
            <span className="font-semibold">{fmtNb(totalPermis)}</span>
            <span className="text-muted-foreground">permis</span>
          </div>
          {/* <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
            <AlertTriangle
              size={14}
              style={{ color: "var(--risk-critical)" }}
            />
            <span className="font-semibold">{fmtNb(nbRisqueFiscal)}</span>
            <span className="text-muted-foreground">risque fiscal</span>
          </div> */}
        </div>
        {/* <div className="flex gap-0.5 bg-muted rounded-lg p-0.5 flex-wrap">
          {LAYER_MODES.map((mode) => (
            <button
              key={mode.value}
              onClick={() => setLayerMode(mode.value)}
              className={`px-3 py-1 text-xs rounded-md transition-colors ${
                layerMode === mode.value
                  ? "bg-card shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>*/}
      </div>

      {/* KPIs */}

      {/* Filters */}
      <div className="space-y-1.5">
        {/* Recherche rapide */}
        <div className="flex justify-between mr-4">
          <div className="relative w-72">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              placeholder="NICAD, NINEA ou dénomination…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-card border rounded-full pl-8 pr-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-ring"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Général
            </span>
            <FilterChip
              label="Commune"
              value={commune}
              options={filters.communes.map((c) => ({ value: c, label: c }))}
              onChange={setCommune}
            />
            <FilterChip
              label="Région"
              value={region}
              options={filters.regions.map((r) => ({ value: r, label: r }))}
              onChange={setRegion}
            />
            <FilterChip
              label="Source"
              value={source}
              options={sourceOpts}
              onChange={setSource}
            />
          </div>
        </div>
        {/* Ligne 1 : Général + Acteurs */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Acteurs
            </span>
            <FilterChip
              label="Risque"
              value={risque}
              options={riskOpts}
              onChange={setRisque}
            />
            <FilterChip
              label="Fiscal"
              value={fiscal}
              options={fiscalOpts}
              onChange={setFiscal}
            />
            <FilterChip
              label="Type acteur"
              value={typeActeur}
              options={filters.types_acteur.map((t) => ({
                value: t,
                label: t,
              }))}
              onChange={setTypeActeur}
            />
          </div>
        </div>
        {/* Ligne 2 : Permis */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Permis
          </span>
          <FilterChip
            label="Année"
            value={anneePermis}
            options={filters.annees_permis.map((a) => ({
              value: String(a),
              label: String(a),
            }))}
            onChange={setAnneePermis}
          />
          <FilterChip
            label="État"
            value={etatPermis}
            options={filters.etats_permis.map((e) => ({
              value: e,
              label: e,
            }))}
            onChange={setEtatPermis}
          />
          <FilterChip
            label="Type travaux"
            value={typeTravaux}
            options={filters.types_travaux.map((t) => ({
              value: t,
              label: t,
            }))}
            onChange={setTypeTravaux}
          />
          {/* <FilterChip
            label="Risque fiscal"
            value={risqueFiscal}
            options={[{ value: "true", label: "Oui" }]}
            onChange={setRisqueFiscal}
          /> */}
        </div>
      </div>

      {/* Map layout */}
      <div
        className="grid flex-1 min-h-0 max-lg:grid-cols-1 max-lg:grid-rows-[300px_1fr]"
        style={{ gridTemplateColumns: "380px 1fr" }}
      >
        {/* Sidebar parcelles list */}
        <div className="border-r bg-card overflow-y-auto">
          <div className="p-3 border-b sticky top-0 bg-card z-10">
            <p className="text-xs text-muted-foreground">
              {fmtNb(parcelles.length)} parcelles affichées
            </p>
          </div>
          {loading ? (
            <div className="p-3 space-y-2">
              {[...Array(10)].map((_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : parcelles.length > 0 ? (
            <div className="divide-y">
              {parcelles.map((p) => {
                const acteurs = p.acteurs ?? [];
                const permis = p.permis ?? [];
                const locataires = p.locataires ?? [];
                // const risk = worstRisk(acteurs);
                // const fisc = worstFiscal(acteurs);
                return (
                  <button
                    key={p.nicad}
                    onClick={() => setSelectedNicad(p.nicad)}
                    className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${
                      selectedNicad === p.nicad ? "bg-muted" : ""
                    }`}
                  >
                    {/* Row 1: NICAD + badges */}
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold">
                        {p.nicad}
                      </span>
                      {/* {acteurs.length > 0 && <RiskBadge level={risk} />} */}
                    </div>
                    {/* Row 2: Titulaire */}
                    {p.titulaire && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        <span className="text-[10px] text-muted-foreground/70">
                          Prop:
                        </span>{" "}
                        {p.titulaire}
                      </p>
                    )}
                    {/* Row 3: Surface + fiscal + indicators */}
                    <div className="flex gap-2 items-center mt-1 flex-wrap">
                      {/* {acteurs.length > 0 && <FiscalBadge status={fisc} />} */}
                      {p.surface_parcelle_m2 && (
                        <span className="text-[10px] text-muted-foreground">
                          {fmtNb(p.surface_parcelle_m2)} m²
                        </span>
                      )}
                    </div>
                    {/* Row 4: Data presence indicators */}
                    <div className="flex gap-3 items-center mt-1.5">
                      {acteurs.length > 0 && (
                        <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                          <Building2 size={10} />
                          {acteurs.length} acteur
                          {acteurs.length > 1 ? "s" : ""}
                        </span>
                      )}
                      {permis.length > 0 && (
                        <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                          <FileText size={10} />
                          {permis.length} permis
                        </span>
                      )}
                      {locataires.length > 0 && (
                        <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                          <Users size={10} />
                          {locataires.length} loc.
                        </span>
                      )}
                    </div>
                    {/* Row 5: Acteurs preview */}
                    {acteurs.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {acteurs.slice(0, 2).map((a, i) => (
                          <div
                            key={a.actor_id ?? i}
                            className="flex items-center gap-1.5 text-[11px]"
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{
                                background:
                                  a.type_acteur === "Promoteur"
                                    ? "#c6a531"
                                    : a.type_acteur === "SCI"
                                      ? "#166534"
                                      : a.type_acteur === "Agence"
                                        ? "#2563eb"
                                        : a.type_acteur === "Constructeur"
                                          ? "#9333ea"
                                          : "#6b5e50",
                              }}
                            />
                            <span className="truncate">
                              {a.denomination || a.raison_sociale || "—"}
                            </span>
                            {a.type_acteur && (
                              <span className="text-[9px] text-muted-foreground italic shrink-0">
                                {a.type_acteur}
                              </span>
                            )}
                          </div>
                        ))}
                        {acteurs.length > 2 && (
                          <div className="text-[10px] text-muted-foreground/60 italic">
                            +{acteurs.length - 2} autre
                            {acteurs.length - 2 > 1 ? "s" : ""}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Row 6: Permis preview */}
                    {permis.length > 0 && acteurs.length === 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {permis.slice(0, 2).map((pc, i) => {
                          const etat = pc.etat_simplifie ?? "inconnu";
                          return (
                            <div
                              key={pc.numero_dossier ?? i}
                              className="flex items-center gap-1.5 text-[11px]"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{
                                  background:
                                    etat === "accordé"
                                      ? "#166534"
                                      : etat === "refusé"
                                        ? "#991b1b"
                                        : "#a16207",
                                }}
                              />
                              <span className="truncate font-mono">
                                {pc.numero_dossier || "—"}
                              </span>
                              {pc.annee_dossier && (
                                <span className="text-[9px] text-muted-foreground shrink-0">
                                  {pc.annee_dossier}
                                </span>
                              )}
                            </div>
                          );
                        })}
                        {permis.length > 2 && (
                          <div className="text-[10px] text-muted-foreground/60 italic">
                            +{permis.length - 2} autre
                            {permis.length - 2 > 1 ? "s" : ""}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              Aucune parcelle
            </p>
          )}
        </div>

        {/* Map */}
        <div className="relative">
          <LeafletMap
            parcelles={parcelles}
            layerMode={layerMode}
            selectedNicad={selectedNicad}
          />
        </div>
      </div>
    </div>
  );
}
