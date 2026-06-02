"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChip } from "@/components/cme/FilterChip";
import { RiskBadge } from "@/components/cme/RiskBadge";
import { FiscalBadge } from "@/components/cme/FiscalBadge";
import { fmtNb } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { CmeFilters } from "@/types/cme";
import type { MapParcelle } from "@/components/map/parcelle-types";
import { worstRisk, worstFiscal } from "@/components/map/parcelle-helpers";

const LeafletMap = dynamic(() => import("@/components/map/CmeLeafletMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

type LayerMode = "risque" | "fiscal" | "valeur" | "acteur";

export default function CadastreMapPage() {
  const [parcelles, setParcelles] = useState<MapParcelle[]>([]);
  const [filters, setFilters] = useState<CmeFilters>({
    regions: [],
    secteurs: [],
    communes: [],
    types_acteur: [],
    regions_cadastre: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedNicad, setSelectedNicad] = useState<string | null>(null);
  const [layerMode, setLayerMode] = useState<LayerMode>("risque");

  // Filter state
  const [risque, setRisque] = useState("");
  const [fiscal, setFiscal] = useState("");
  const [commune, setCommune] = useState("");
  const [typeActeur, setTypeActeur] = useState("");
  const [regionCadastre, setRegionCadastre] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const qs = buildQuery({
        risque,
        fiscal,
        commune,
        type_acteur: typeActeur,
        region: regionCadastre,
        limit: 1000,
      });
      try {
        const res = await fetch(`/api/cme/parcelles${qs}`, { cache: "no-store" });
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) setParcelles(data);
        }
      } catch {
        /* network error */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [risque, fiscal, commune, typeActeur, regionCadastre]);
  useEffect(() => {
    fetch("/api/cme/filters")
      .then((r) =>
        r.ok
          ? r.json()
          : {
              regions: [],
              secteurs: [],
              communes: [],
              types_acteur: [],
              regions_cadastre: [],
            },
      )
      .then(setFilters)
      .catch(() => {});
  }, []);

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

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Cartographie
          </h1>
          <p className="text-sm text-muted-foreground">
            Parcelles cadastrales des entreprises CME
          </p>
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-0.5">
          {(["risque", "fiscal", "valeur", "acteur"] as LayerMode[]).map(
            (mode) => (
              <button
                key={mode}
                onClick={() => setLayerMode(mode)}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${layerMode === mode ? "bg-card shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"}`}
              >
                {mode === "risque"
                  ? "Risque"
                  : mode === "fiscal"
                    ? "Statut fiscal"
                    : mode === "valeur"
                      ? "Valeur locative"
                      : "Acteur"}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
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
          label="Commune"
          value={commune}
          options={filters.communes.map((c) => ({ value: c, label: c }))}
          onChange={setCommune}
        />
        <FilterChip
          label="Type acteur"
          value={typeActeur}
          options={filters.types_acteur.map((t) => ({ value: t, label: t }))}
          onChange={setTypeActeur}
        />
        <FilterChip
          label="Région"
          value={regionCadastre}
          options={filters.regions_cadastre.map((r) => ({
            value: r,
            label: r,
          }))}
          onChange={setRegionCadastre}
        />
      </div>

      {/* Map layout */}
      <div className="map-layout max-lg:grid-cols-1 max-lg:grid-rows-[300px_1fr]">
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
                const risk = worstRisk(acteurs);
                const fisc = worstFiscal(acteurs);
                return (
                  <button
                    key={p.nicad}
                    onClick={() => setSelectedNicad(p.nicad)}
                    className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${selectedNicad === p.nicad ? "bg-muted" : ""}`}
                  >
                    {/* Row 1: NICAD + risk */}
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold">
                        {p.nicad}
                      </span>
                      <RiskBadge level={risk} />
                    </div>
                    {/* Row 2: Propriétaire */}
                    {p.titulaire && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        <span className="text-[10px] text-muted-foreground/70">
                          Prop:
                        </span>{" "}
                        {p.titulaire}
                      </p>
                    )}
                    {/* Row 3: Surface + fiscal */}
                    <div className="flex gap-2 items-center mt-1">
                      <FiscalBadge status={fisc} />
                      {p.surface_parcelle_m2 && (
                        <span className="text-[10px] text-muted-foreground">
                          {fmtNb(p.surface_parcelle_m2)} m²
                        </span>
                      )}
                      {p.nb_locataires != null && p.nb_locataires > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          {p.nb_locataires} loc.
                        </span>
                      )}
                      {permis.length > 0 && (
                        <span className="text-[10px] text-muted-foreground font-medium">
                          {permis.length} permis
                        </span>
                      )}
                    </div>
                    {/* Row 4: Locataires preview */}
                    {(p.locataires ?? []).length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        <div className="text-[10px] font-medium text-muted-foreground/70">
                          {p.locataires.length} locataire{p.locataires.length > 1 ? "s" : ""}
                        </div>
                        {p.locataires.slice(0, 3).map((loc, i) => (
                          <div
                            key={loc.id_locataire ?? i}
                            className="flex items-center gap-1.5 text-[11px]"
                          >
                            <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-blue-600" />
                            <span className="truncate">
                              {loc.nom_complet_locataire || "—"}
                            </span>
                            {loc.type_occupant && (
                              <span className="text-[9px] text-muted-foreground italic shrink-0">
                                {loc.type_occupant}
                              </span>
                            )}
                            {loc.loyer_annuel_locataire_fcfa != null && (
                              <span className="text-[9px] text-muted-foreground shrink-0">
                                {fmtNb(loc.loyer_annuel_locataire_fcfa)} F
                              </span>
                            )}
                          </div>
                        ))}
                        {p.locataires.length > 3 && (
                          <div className="text-[10px] text-muted-foreground/60 italic">
                            +{p.locataires.length - 3} autre
                            {p.locataires.length - 3 > 1 ? "s" : ""}
                          </div>
                        )}
                      </div>
                    )}
                    {/* Row 5: Acteurs grouped */}
                    {acteurs.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        <div className="text-[10px] font-medium text-muted-foreground/70">
                          {acteurs.length} acteur{acteurs.length > 1 ? "s" : ""}
                        </div>
                        {acteurs.slice(0, 3).map((a, i) => (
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
                        {acteurs.length > 3 && (
                          <div className="text-[10px] text-muted-foreground/60 italic">
                            +{acteurs.length - 3} autre
                            {acteurs.length - 3 > 1 ? "s" : ""}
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
