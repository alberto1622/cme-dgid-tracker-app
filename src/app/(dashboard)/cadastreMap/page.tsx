"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Loader2, X } from "lucide-react";
import { MapQueryPanel } from "@/components/cme/MapQueryPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtNb } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { MapParcelle } from "@/components/map/parcelle-types";

const LeafletMap = dynamic(() => import("@/components/map/CmeLeafletMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

type LayerMode = "risque" | "fiscal" | "valeur" | "acteur"; // conservé pour CmeLeafletMap

export default function CadastreMapPage() {
  const searchParams = useSearchParams();
  const nicadParam = searchParams.get("nicad") ?? null;

  const [parcelles, setParcelles] = useState<MapParcelle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNicad, setSelectedNicad] = useState<string | null>(nicadParam);
  const [layerMode] = useState<LayerMode>("risque");
  // Filtre NICAD(s) actif — null = mode normal, [n] = 1 parcelle, [n,m,...] = multi
  const [nicadsFilter, setNicadsFilter] = useState<string[] | null>(
    nicadParam ? [nicadParam] : null,
  );

  // Recherche avancée
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("q") ?? nicadParam ?? "",
  );
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchInfo, setSearchInfo] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filter state (gardé pour le fetch même si l'UI des filtres est masquée)
  const [risque] = useState("");
  const [fiscal] = useState("");
  const [commune] = useState("");
  const [typeActeur] = useState("");
  const [regionCadastre] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      let qs: string;
      if (nicadsFilter && nicadsFilter.length === 1) {
        qs = buildQuery({ nicad: nicadsFilter[0] });
      } else if (nicadsFilter && nicadsFilter.length > 1) {
        qs = buildQuery({ nicads: nicadsFilter.join(",") });
      } else {
        qs = buildQuery({
          risque,
          fiscal,
          commune,
          type_acteur: typeActeur,
          region: regionCadastre,
          limit: 1000,
        });
      }
      try {
        const res = await fetch(`/api/cme/parcelles${qs}`, {
          cache: "no-store",
        });
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setParcelles(data);
            if (nicadsFilter && data.length > 0) {
              setSelectedNicad(data[0].nicad);
            }
          }
        }
      } catch {
        /* network error */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [nicadsFilter, risque, fiscal, commune, typeActeur, regionCadastre]);

  async function handleSearch(q?: string) {
    const query = (q ?? searchQuery).trim();
    if (!query) return;
    setSearchLoading(true);
    setSearchInfo(null);
    try {
      const res = await fetch(
        `/api/cme/parcelles/resolve?q=${encodeURIComponent(query)}`,
      );
      if (res.ok) {
        const data: { nicads: string[]; count: number } = await res.json();
        if (data.nicads.length > 0) {
          setNicadsFilter(data.nicads);
          setSelectedNicad(data.nicads[0]);
          setSearchInfo(
            `${data.count} parcelle${data.count > 1 ? "s" : ""} trouvée${data.count > 1 ? "s" : ""}`,
          );
        } else {
          setSearchInfo("Aucune parcelle trouvée");
        }
      }
    } finally {
      setSearchLoading(false);
    }
  }

  function clearNicadsFilter() {
    setNicadsFilter(null);
    setSelectedNicad(null);
    setSearchInfo(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("nicad");
    url.searchParams.delete("q");
    window.history.replaceState(null, "", url.toString());
  }

  return (
    <div className="overflow-hidden h-full flex flex-col ">
      {/* <div className="flex items-center justify-between flex-wrap gap-2"> */}
      {/* <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Cartographie
          </h1>
          <p className="text-sm text-muted-foreground">
            Parcelles cadastrales des entreprises CME
          </p>
        </div> */}
      {/* <div className="flex gap-1 bg-muted rounded-lg p-0.5">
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
        </div> */}
      {/* </div> */}

      {/* Bannière NICAD(s) ciblé(s) */}
      {nicadsFilter && (
        <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-lg text-sm flex-wrap">
          {nicadsFilter.length === 1 ? (
            <>
              <span className="text-muted-foreground text-xs">
                Parcelle ciblée :
              </span>
              <span className="font-mono font-semibold text-primary text-xs">
                {nicadsFilter[0]}
              </span>
            </>
          ) : (
            <>
              <span className="text-muted-foreground text-xs">
                {nicadsFilter.length} parcelles ciblées :
              </span>
              <div className="flex flex-wrap gap-1">
                {nicadsFilter.slice(0, 5).map((n) => (
                  <span
                    key={n}
                    className="font-mono text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded"
                  >
                    {n}
                  </span>
                ))}
                {nicadsFilter.length > 5 && (
                  <span className="text-[10px] text-muted-foreground">
                    +{nicadsFilter.length - 5}
                  </span>
                )}
              </div>
            </>
          )}
          <button
            onClick={clearNicadsFilter}
            className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
          >
            <X size={13} />
            Voir toutes les parcelles
          </button>
        </div>
      )}

      {/* Barre de recherche avancée */}
      {/* <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-65 max-w-lg -mt-2">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Rechercher par NINEA, NICAD, dénomination, titulaire…"
            className="w-full bg-card border rounded-lg pl-9 pr-9 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                clearNicadsFilter();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <button
          onClick={() => handleSearch()}
          disabled={!searchQuery.trim() || searchLoading}
          className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-lg disabled:opacity-40 transition-colors"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          {searchLoading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Search size={14} />
          )}
          {searchLoading ? "Recherche…" : "Rechercher"}
        </button>
        {searchInfo && (
          <span className="text-xs text-muted-foreground">{searchInfo}</span>
        )}
      </div> */}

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
                return (
                  <button
                    key={p.nicad}
                    onClick={() => setSelectedNicad(p.nicad)}
                    className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${selectedNicad === p.nicad ? "bg-muted" : ""}`}
                  >
                    {/* Row 1: NICAD */}
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold">
                        {p.nicad}
                      </span>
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
                    {/* Row 3: Surface */}
                    <div className="flex gap-2 items-center mt-1">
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
                          {p.locataires.length} locataire
                          {p.locataires.length > 1 ? "s" : ""}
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
          <MapQueryPanel
            loadedNicads={parcelles.map((p) => p.nicad)}
            onNicadsSelect={(nicads) => {
              setNicadsFilter(nicads);
              setSelectedNicad(nicads[0] ?? null);
            }}
          />
        </div>
      </div>
    </div>
  );
}
