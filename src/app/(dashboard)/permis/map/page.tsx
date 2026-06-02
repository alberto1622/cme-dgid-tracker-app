"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, MapPin, FileText, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChip } from "@/components/cme/FilterChip";
import { fmtNb } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { PermisMapParcelle } from "@/components/map/parcelle-types";

const LeafletMap = dynamic(
  () => import("@/components/map/PermisLeafletMap"),
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> },
);

type LayerMode = "etat" | "risque" | "densite";

type PermisMapFilters = {
  annees: number[];
  etats: string[];
  communes: string[];
  types_travaux: string[];
};

export default function PermisMapPage() {
  const [parcelles, setParcelles] = useState<PermisMapParcelle[]>([]);
  const [filters, setFilters] = useState<PermisMapFilters>({
    annees: [],
    etats: [],
    communes: [],
    types_travaux: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedNicad, setSelectedNicad] = useState<string | null>(null);
  const [layerMode, setLayerMode] = useState<LayerMode>("etat");

  // Filter state
  const [annee, setAnnee] = useState("");
  const [etat, setEtat] = useState("");
  const [commune, setCommune] = useState("");
  const [typeTravaux, setTypeTravaux] = useState("");
  const [risqueFiscal, setRisqueFiscal] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const qs = buildQuery({
        annee,
        etat,
        commune,
        type_travaux: typeTravaux,
        risque_fiscal: risqueFiscal || undefined,
        limit: 1000,
      });
      try {
        const res = await fetch(`/api/cme/permis/map${qs}`, { cache: "no-store" });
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
  }, [annee, etat, commune, typeTravaux, risqueFiscal]);

  useEffect(() => {
    fetch("/api/cme/permis/map?filters=1")
      .then((r) =>
        r.ok
          ? r.json()
          : { annees: [], etats: [], communes: [], types_travaux: [] },
      )
      .then(setFilters)
      .catch(() => {});
  }, []);

  // KPIs
  const totalParcelles = parcelles.length;
  const totalPermis = parcelles.reduce((s, p) => s + (p.teledac?.length ?? 0), 0);
  const nbRisqueFiscal = parcelles.reduce(
    (s, p) => s + (p.teledac ?? []).filter((t) => t.flag_risque_fiscal).length,
    0,
  );

  const anneeOptions = filters.annees.map((a) => ({
    value: String(a),
    label: String(a),
  }));
  const etatOptions = filters.etats.map((e) => ({ value: e, label: e }));
  const communeOptions = filters.communes.map((c) => ({ value: c, label: c }));
  const travauxOptions = filters.types_travaux.map((t) => ({
    value: t,
    label: t,
  }));

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <Link
            href="/permis"
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            title="Retour au registre"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1
              className="text-2xl font-bold"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Carte des permis TELEDAC
            </h1>
            <p className="text-sm text-muted-foreground">
              Permis de construire liés aux parcelles cadastrales
            </p>
          </div>
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-0.5">
          {(["etat", "risque", "densite"] as LayerMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setLayerMode(mode)}
              className={`px-3 py-1 text-xs rounded-md transition-colors ${layerMode === mode ? "bg-card shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"}`}
            >
              {mode === "etat"
                ? "État"
                : mode === "risque"
                  ? "Risque fiscal"
                  : "Densité"}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
          <MapPin size={14} className="text-muted-foreground" />
          <span className="font-semibold">{fmtNb(totalParcelles)}</span>
          <span className="text-muted-foreground">parcelles</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
          <FileText size={14} className="text-muted-foreground" />
          <span className="font-semibold">{fmtNb(totalPermis)}</span>
          <span className="text-muted-foreground">permis</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-lg border text-sm">
          <AlertTriangle size={14} style={{ color: "var(--risk-critical)" }} />
          <span className="font-semibold">{fmtNb(nbRisqueFiscal)}</span>
          <span className="text-muted-foreground">risque fiscal</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip
          label="Année"
          value={annee}
          options={anneeOptions}
          onChange={setAnnee}
        />
        <FilterChip
          label="État"
          value={etat}
          options={etatOptions}
          onChange={setEtat}
        />
        <FilterChip
          label="Commune"
          value={commune}
          options={communeOptions}
          onChange={setCommune}
        />
        <FilterChip
          label="Type travaux"
          value={typeTravaux}
          options={travauxOptions}
          onChange={setTypeTravaux}
        />
        <FilterChip
          label="Risque fiscal"
          value={risqueFiscal}
          options={[{ value: "true", label: "Oui" }]}
          onChange={setRisqueFiscal}
        />
      </div>

      {/* Map layout */}
      <div className="map-layout max-lg:grid-cols-1 max-lg:grid-rows-[300px_1fr]">
        {/* Sidebar */}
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
                const teledac = p.teledac ?? [];
                const hasRisk = teledac.some((t) => t.flag_risque_fiscal);
                const mainEtat = teledac[0]?.etat_simplifie ?? "inconnu";
                return (
                  <button
                    key={p.nicad}
                    onClick={() => setSelectedNicad(p.nicad)}
                    className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${selectedNicad === p.nicad ? "bg-muted" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold">
                        {p.nicad}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          mainEtat === "accordé"
                            ? "bg-green-100 text-green-800"
                            : mainEtat === "refusé"
                              ? "bg-red-100 text-red-800"
                              : "bg-yellow-100 text-yellow-800"
                        }`}
                      >
                        {mainEtat}
                      </span>
                    </div>
                    {p.commune && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {p.commune}
                      </p>
                    )}
                    <div className="flex gap-2 items-center mt-1">
                      <span className="text-[10px] text-muted-foreground font-medium">
                        {teledac.length} permis
                      </span>
                      {p.surface_parcelle_m2 && (
                        <span className="text-[10px] text-muted-foreground">
                          {fmtNb(p.surface_parcelle_m2)} m²
                        </span>
                      )}
                      {hasRisk && (
                        <span className="text-[10px] font-medium" style={{ color: "var(--risk-critical)" }}>
                          Risque fiscal
                        </span>
                      )}
                    </div>
                    {teledac.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {teledac.slice(0, 2).map((t, i) => (
                          <div
                            key={t.numero_dossier ?? i}
                            className="flex items-center gap-1.5 text-[11px]"
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{
                                background:
                                  t.etat_simplifie === "accordé"
                                    ? "#166534"
                                    : t.etat_simplifie === "refusé"
                                      ? "#991b1b"
                                      : "#a16207",
                              }}
                            />
                            <span className="truncate font-mono">
                              {t.numero_dossier || "—"}
                            </span>
                            {t.annee_dossier && (
                              <span className="text-[9px] text-muted-foreground shrink-0">
                                {t.annee_dossier}
                              </span>
                            )}
                          </div>
                        ))}
                        {teledac.length > 2 && (
                          <div className="text-[10px] text-muted-foreground/60 italic">
                            +{teledac.length - 2} autre
                            {teledac.length - 2 > 1 ? "s" : ""}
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
              Aucune parcelle avec permis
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
