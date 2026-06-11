"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { FilterChip } from "@/components/cme/FilterChip";
import { EntrepriseDrawer } from "@/components/cme/EntrepriseDrawer";
import { JoinPanel } from "@/components/cme/JoinPanel";
import { JOIN_REGISTRY, type JoinColumnDef } from "@/lib/join-registry";
import { fmtNb, fmtFcfa } from "@/lib/format";
import { buildQuery } from "@/lib/api";
import type { CmeEntreprise, CmeFilters } from "@/types/cme";

function srcDot(ok: boolean): string {
  return ok ? "●" : "○";
}

function formatCell(value: unknown, format?: JoinColumnDef["format"]): string {
  if (value == null) return "—";
  if (format === "fcfa") return fmtFcfa(value as number);
  if (format === "number") return fmtNb(value as number);
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  return String(value) || "—";
}

function cellClassName(format?: JoinColumnDef["format"]): string {
  const base = "text-xs";
  if (format === "mono") return `${base} font-mono`;
  if (format === "fcfa" || format === "number")
    return `${base} whitespace-nowrap`;
  return base;
}

export default function EntreprisesPage() {
  const searchParams = useSearchParams();

  const [entreprises, setEntreprises] = useState<CmeEntreprise[]>([]);
  const [filters, setFilters] = useState<CmeFilters>({
    regions: [],
    secteurs: [],
    communes: [],
    types_acteur: [],
    regions_cadastre: [],
  });
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<CmeEntreprise | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Filter state — initialise depuis l'URL si présente
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [region, setRegion] = useState("");
  const [secteur, setSecteur] = useState("");
  const [hasNicad, setHasNicad] = useState("");
  const [hasNineaProprietaire, setHasNineaProprietaire] = useState("");

  // Join panel state
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [joinKeys, setJoinKeys] = useState<Record<string, string>>({});

  const LIMIT = 50;

  const handleJoinChange = useCallback(
    (tables: string[], keys: Record<string, string>) => {
      setSelectedTables(tables);
      setJoinKeys(keys);
      setPage(0);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const params: Record<
        string,
        string | number | boolean | undefined | null
      > = {
        search,
        region,
        secteur,
        has_nicad: hasNicad || undefined,
        has_ninea_proprietaire: hasNineaProprietaire || undefined,
        limit: LIMIT,
        offset: page * LIMIT,
      };
      if (selectedTables.length > 0) {
        params.tables = selectedTables.join(",");
      }
      if (selectedTables.length > 0 && Object.keys(joinKeys).length > 0) {
        params.joinKeys = JSON.stringify(joinKeys);
      }
      const qs = buildQuery(params);
      try {
        const res = await fetch(`/api/cme/entreprises${qs}`, {
          cache: "no-store",
        });
        if (!cancelled && res.ok) {
          const rows = await res.json();
          setEntreprises(rows);
          setTotalCount(rows[0]?.total_count ?? rows.length);
        }
      } catch {
        /* empty */
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [search, region, secteur, hasNicad, hasNineaProprietaire, page, selectedTables, joinKeys]);

  useEffect(() => {
    fetch("/api/cme/filters")
      .then((r) =>
        r.ok ? r.json() : { regions: [], secteurs: [], communes: [] },
      )
      .then(setFilters)
      .catch(() => {});
  }, []);

  function openDrawer(e: CmeEntreprise) {
    setSelected(e);
    setDrawerOpen(true);
  }

  // Dynamic columns from joined tables — only keep columns that have at least one non-empty value
  const dynamicColumns: JoinColumnDef[] = selectedTables
    .flatMap((t) => JOIN_REGISTRY[t]?.columns ?? [])
    .filter((col) =>
      entreprises.some((e) => {
        const v = (e as unknown as Record<string, unknown>)[col.alias];
        return v != null && v !== "" && v !== 0;
      }),
    );

  // ── Export Excel ──────────────────────────────────────────────────
  const [exporting, setExporting] = useState(false);

  async function exportToExcel() {
    setExporting(true);
    try {
      // Fetch ALL rows matching current filters (no pagination)
      const params: Record<
        string,
        string | number | boolean | undefined | null
      > = {
        search,
        region,
        secteur,
        has_nicad: hasNicad || undefined,
        has_ninea_proprietaire: hasNineaProprietaire || undefined,
        limit: 100_000,
        offset: 0,
      };
      if (selectedTables.length > 0) {
        params.tables = selectedTables.join(",");
      }
      if (selectedTables.length > 0 && Object.keys(joinKeys).length > 0) {
        params.joinKeys = JSON.stringify(joinKeys);
      }
      const qs = buildQuery(params);
      const res = await fetch(`/api/cme/entreprises${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Erreur lors du chargement");
      const allRows: CmeEntreprise[] = await res.json();

      // Build headers: fixed columns + visible dynamic columns
      const fixedHeaders = [
        "NINEA",
        "Raison sociale",
        "Sigle",
        "Région",
        "Localité",
        "Adresse",
        "Secteur",
        "Activité principale",
        "Régime juridique",
        "Capital",
        "Tranche",
        "Centre fiscal",
        "Régime imposition",
        "Dirigeant",
        "Téléphone",
        "Email",
        "Date création",
        "Ancienneté (ans)",
        "Effectif SVL",
        "Masse salariale",
        "Total SVL",
        "Décl. SVL",
        "Enreg. SIGTAS",
        "Biens prématrice",
        "Base imposable",
        "VL totale",
        "Communes parcelles",
      ];

      // Filter dynamic columns with data in the full export set
      const exportDynCols = selectedTables
        .flatMap((t) => JOIN_REGISTRY[t]?.columns ?? [])
        .filter((col) =>
          allRows.some((e) => {
            const v = (e as unknown as Record<string, unknown>)[col.alias];
            return v != null && v !== "" && v !== 0;
          }),
        );

      const headers = [
        ...fixedHeaders,
        ...exportDynCols.map((c) => c.header),
        "SIGTAS",
        "SVL",
        "Prématrice",
        "Scraping",
      ];

      // Build data rows
      const data = allRows.map((e) => {
        const row = e as unknown as Record<string, unknown>;
        return [
          e.numero_ninea,
          e.raison_sociale,
          e.sigle || "",
          e.libelle_region || "",
          e.libelle_localite || "",
          e.adresse_ansd || "",
          e.libelle_macrosecteur || "",
          e.libelle_activite_principale || "",
          e.libelle_regime_juridique || "",
          e.capital ?? "",
          e.tranche_capital || "",
          e.libelle_centre_fiscal || "",
          e.libelle_regime_imposition || "",
          e.prenom || e.nom ? `${e.prenom ?? ""} ${e.nom ?? ""}`.trim() : "",
          e.telephone || "",
          e.email_ansd || "",
          e.date_creation_entreprise || "",
          e.anciennete_entreprise_annees ?? "",
          e.dernier_effectif_svl ?? "",
          e.masse_salariale_svl ?? "",
          e.total_svl_fcfa ?? "",
          e.nb_declarations_svl ?? "",
          e.nb_enregistrements_sigtas ?? "",
          e.nb_biens_prematrice ?? "",
          e.base_imposable_total_fcfa ?? "",
          e.valeur_locative_totale_fcfa ?? "",
          e.communes_parcelles || "",
          ...exportDynCols.map((col) => {
            const v = row[col.alias];
            return v ?? "";
          }),
          e.present_sigtas ? "Oui" : "Non",
          e.present_svl ? "Oui" : "Non",
          e.present_prematrice ? "Oui" : "Non",
          e.trouve_scraping ? "Oui" : "Non",
        ];
      });

      // Generate Excel file
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Entreprises");
      XLSX.writeFile(
        wb,
        `entreprises_cme_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (err) {
      console.error("[Export] Error:", err);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex gap-4">
      {/* Join Panel */}
      <JoinPanel
        open={panelOpen}
        selectedTables={selectedTables}
        joinKeys={joinKeys}
        onChange={handleJoinChange}
        onToggle={() => setPanelOpen(!panelOpen)}
      />

      {/* Main content */}
      <div className="flex-1 min-w-0 space-y-4">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Entreprises CME
          </h1>
          <p className="text-sm text-muted-foreground">
            Registre des moyennes entreprises suivies par la DGID
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              placeholder="Rechercher NINEA, nom…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="bg-card border rounded-full pl-9 pr-3 py-1.5 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <FilterChip
            label="Région"
            value={region}
            options={filters.regions.map((r) => ({ value: r, label: r }))}
            onChange={(v) => { setRegion(v); setPage(0); }}
          />
          <FilterChip
            label="Secteur"
            value={secteur}
            options={filters.secteurs.map((s) => ({ value: s, label: s }))}
            onChange={(v) => { setSecteur(v); setPage(0); }}
          />
          <FilterChip
            label="NICAD"
            value={hasNicad}
            options={[
              { value: "true",  label: "Avec parcelles" },
              { value: "false", label: "Sans parcelles" },
            ]}
            onChange={(v) => { setHasNicad(v); setPage(0); }}
          />
          <FilterChip
            label="NINEA propr."
            value={hasNineaProprietaire}
            options={[
              { value: "true",  label: "NINEA propriétaire" },
              { value: "false", label: "Non propriétaire" },
            ]}
            onChange={(v) => { setHasNineaProprietaire(v); setPage(0); }}
          />

          <span className="ml-auto text-xs text-muted-foreground">
            {fmtNb(totalCount)} résultat(s)
          </span>

          <button
            onClick={exportToExcel}
            disabled={exporting || loading || entreprises.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-md hover:bg-muted transition-colors disabled:opacity-40"
          >
            <Download size={14} />
            {exporting ? "Export…" : "Excel"}
          </button>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-4 space-y-3">
                {[...Array(8)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : entreprises.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>NINEA</th>
                      <th>Raison sociale</th>
                      <th>Sigle</th>
                      <th>Région · Localité</th>
                      <th>Adresse</th>
                      <th>Secteur</th>
                      <th>Activité principale</th>
                      <th>Régime juridique</th>
                      <th>Capital</th>
                      <th>Tranche</th>
                      <th>Centre fiscal</th>
                      <th>Régime imposition</th>
                      <th>Dirigeant</th>
                      <th>Téléphone</th>
                      <th>Email</th>
                      <th>Date création</th>
                      <th>Ancienneté</th>
                      <th>Effectif SVL</th>
                      <th>Masse salariale</th>
                      <th>Total SVL</th>
                      <th>Décl. SVL</th>
                      <th>Enreg. SIGTAS</th>
                      <th>Biens prématrice</th>
                      <th>Base imposable</th>
                      <th>VL totale</th>
                      <th>Communes parcelles</th>
                      {/* Dynamic columns from joined tables */}
                      {dynamicColumns.map((col) => (
                        <th key={col.alias}>{col.header}</th>
                      ))}
                      <th title="SIGTAS · SVL · Prématrice · Scraping">
                        Sources
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entreprises.map((e) => {
                      const row = e as unknown as Record<string, unknown>;
                      return (
                        <tr
                          key={e.numero_ninea}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => openDrawer(e)}
                        >
                          <td className="font-mono text-xs whitespace-nowrap">
                            {e.numero_ninea}
                          </td>
                          <td className="font-medium max-w-55 truncate">
                            {e.raison_sociale}
                          </td>
                          <td className="text-xs text-muted-foreground">
                            {e.sigle || "—"}
                          </td>
                          <td className="text-xs text-muted-foreground whitespace-nowrap">
                            {e.libelle_region}
                            {e.libelle_localite
                              ? ` · ${e.libelle_localite}`
                              : ""}
                          </td>
                          <td className="text-xs text-muted-foreground max-w-40 truncate">
                            {e.adresse_ansd || "—"}
                          </td>
                          <td className="text-xs">
                            {e.libelle_macrosecteur || "—"}
                          </td>
                          <td className="text-xs max-w-40 truncate">
                            {e.libelle_activite_principale || "—"}
                          </td>
                          <td className="text-xs">
                            {e.libelle_regime_juridique || "—"}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {fmtFcfa(e.capital)}
                          </td>
                          <td className="text-xs text-muted-foreground">
                            {e.tranche_capital || "—"}
                          </td>
                          <td className="text-xs">
                            {e.libelle_centre_fiscal || "—"}
                          </td>
                          <td className="text-xs">
                            {e.libelle_regime_imposition || "—"}
                          </td>
                          <td className="text-xs max-w-35 truncate">
                            {e.prenom || e.nom
                              ? `${e.prenom ?? ""} ${e.nom ?? ""}`.trim()
                              : "—"}
                          </td>
                          <td className="text-xs font-mono">
                            {e.telephone || "—"}
                          </td>
                          <td className="text-xs max-w-35 truncate">
                            {e.email_ansd || "—"}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {e.date_creation_entreprise || "—"}
                          </td>
                          <td className="text-xs text-center">
                            {e.anciennete_entreprise_annees != null
                              ? `${e.anciennete_entreprise_annees} ans`
                              : "—"}
                          </td>
                          <td className="text-xs text-center">
                            {e.dernier_effectif_svl != null
                              ? fmtNb(e.dernier_effectif_svl)
                              : "—"}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {fmtFcfa(e.masse_salariale_svl)}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {fmtFcfa(e.total_svl_fcfa)}
                          </td>
                          <td className="text-xs text-center">
                            {e.nb_declarations_svl != null
                              ? fmtNb(e.nb_declarations_svl)
                              : "—"}
                          </td>
                          <td className="text-xs text-center">
                            {e.nb_enregistrements_sigtas != null
                              ? fmtNb(e.nb_enregistrements_sigtas)
                              : "—"}
                          </td>
                          <td className="text-xs text-center">
                            {e.nb_biens_prematrice != null
                              ? fmtNb(e.nb_biens_prematrice)
                              : "—"}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {fmtFcfa(e.base_imposable_total_fcfa)}
                          </td>
                          <td className="text-xs whitespace-nowrap">
                            {fmtFcfa(e.valeur_locative_totale_fcfa)}
                          </td>
                          <td className="text-xs text-muted-foreground max-w-35 truncate">
                            {e.communes_parcelles || "—"}
                          </td>
                          {/* Dynamic columns */}
                          {dynamicColumns.map((col) => (
                            <td
                              key={col.alias}
                              className={cellClassName(col.format)}
                            >
                              {formatCell(row[col.alias], col.format)}
                            </td>
                          ))}
                          <td
                            className="text-xs whitespace-nowrap tracking-wider"
                            title={`SIGTAS: ${e.present_sigtas ? "Oui" : "Non"} · SVL: ${e.present_svl ? "Oui" : "Non"} · Prématrice: ${e.present_prematrice ? "Oui" : "Non"} · Scraping: ${e.trouve_scraping ? "Oui" : "Non"}`}
                          >
                            <span
                              className={
                                e.present_sigtas
                                  ? "text-green-700"
                                  : "text-muted-foreground/40"
                              }
                            >
                              {srcDot(e.present_sigtas)}
                            </span>
                            <span
                              className={
                                e.present_svl
                                  ? "text-green-700"
                                  : "text-muted-foreground/40"
                              }
                            >
                              {srcDot(e.present_svl)}
                            </span>
                            <span
                              className={
                                e.present_prematrice
                                  ? "text-green-700"
                                  : "text-muted-foreground/40"
                              }
                            >
                              {srcDot(e.present_prematrice)}
                            </span>
                            <span
                              className={
                                e.trouve_scraping
                                  ? "text-green-700"
                                  : "text-muted-foreground/40"
                              }
                            >
                              {srcDot(e.trouve_scraping)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                Aucune entreprise trouvée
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
        <EntrepriseDrawer
          entreprise={selected}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
        />
      </div>
    </div>
  );
}
