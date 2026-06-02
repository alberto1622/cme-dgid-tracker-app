"use client";

import { useEffect, useState } from "react";
import { X, MapPin, FileText, Building2, Users, Landmark, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { RiskBadge } from "./RiskBadge";
import { FiscalBadge } from "./FiscalBadge";
import { fmtFcfa, fmtNb } from "@/lib/format";
import type {
  CmeEntreprise,
  CmeParcelle,
  CmePermis,
  SigtasDetails,
  SvlDeclaration,
  PrematriceItem,
} from "@/types/cme";

interface EntrepriseDrawerProps {
  entreprise: CmeEntreprise | null;
  open: boolean;
  onClose: () => void;
}

export function EntrepriseDrawer({
  entreprise,
  open,
  onClose,
}: EntrepriseDrawerProps) {
  const [parcelles, setParcelles] = useState<CmeParcelle[]>([]);
  const [permis, setPermis] = useState<CmePermis[]>([]);
  const [sigtasDetails, setSigtasDetails] = useState<SigtasDetails | null>(
    null,
  );
  const [svlDetails, setSvlDetails] = useState<SvlDeclaration[]>([]);
  const [prematriceDetails, setPrematriceDetails] = useState<PrematriceItem[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!entreprise) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [p, pm, sig, svl, prem] = await Promise.all([
          fetch(`/api/cme/entreprises/${entreprise.numero_ninea}/parcelles`).then((r) => (r.ok ? r.json() : [])),
          fetch(`/api/cme/entreprises/${entreprise.numero_ninea}/permis`).then((r) => (r.ok ? r.json() : [])),
          fetch(`/api/cme/entreprises/${entreprise.numero_ninea}/sigtas`).then((r) => (r.ok ? r.json() : null)),
          fetch(`/api/cme/entreprises/${entreprise.numero_ninea}/svl`).then((r) => (r.ok ? r.json() : [])),
          fetch(`/api/cme/entreprises/${entreprise.numero_ninea}/prematrice`).then((r) => (r.ok ? r.json() : [])),
        ]);
        if (!cancelled) {
          setParcelles(p);
          setPermis(pm);
          setSigtasDetails(sig);
          setSvlDetails(Array.isArray(svl) ? svl : []);
          setPrematriceDetails(Array.isArray(prem) ? prem : []);
        }
      } catch {
        if (!cancelled) {
          setParcelles([]);
          setPermis([]);
          setSigtasDetails(null);
          setSvlDetails([]);
          setPrematriceDetails([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [entreprise]);

  const handleGeneratePdf = async () => {
    if (!entreprise) return;
    setGenerating(true);
    try {
      const { generateEntrepriseReportPdf } = await import("@/lib/report-pdf");
      await generateEntrepriseReportPdf(
        entreprise,
        parcelles,
        permis,
        sigtasDetails,
        svlDetails,
        prematriceDetails,
      );
    } catch {
      toast.error("Erreur lors de la génération du rapport PDF");
    } finally {
      setGenerating(false);
    }
  };

  if (!entreprise) return null;

  const score = entreprise.score_risque_fraude ?? 0;
  const scoreWidth = Math.min(100, Math.max(0, score));

  const alertes: string[] = [];
  if (entreprise.alerte_absent_fiscal)
    alertes.push("Absente du registre fiscal");
  if (entreprise.alerte_incoherence_adresse)
    alertes.push("Incohérence adresse déclarée / cadastre");
  if (entreprise.alerte_parcelle_sans_declaration)
    alertes.push("Parcelle détenue sans déclaration");
  if (
    entreprise.a_permis_construire &&
    entreprise.statut_fiscal === "non_declare"
  ) {
    alertes.push("Permis actif mais absente du fiscal");
  }

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}
      <div className={`drawer ${open ? "open" : ""}`}>
        {/* Header */}
        <div className="sticky top-0 bg-card border-b p-4 flex items-start justify-between z-10">
          <div>
            <p className="text-xs text-muted-foreground font-mono">
              {entreprise.numero_ninea}
            </p>
            <h2 className="text-lg font-bold mt-0.5">
              {entreprise.raison_sociale}
            </h2>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {/* <FiscalBadge status={entreprise.statut_fiscal} />
              <RiskBadge level={entreprise.categorie_risque} /> */}
              {entreprise.libelle_regime_juridique && (
                <span className="text-xs bg-muted px-2 py-0.5 rounded-full">
                  {entreprise.libelle_regime_juridique}
                </span>
              )}
              {entreprise.presence_web && (
                <span className="text-xs bg-muted px-2 py-0.5 rounded-full">
                  Presence web
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-md">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-5">
          {/* Score + Capital */}
          <div className="gap-3">
            {/* <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">
                Score risque fraude
              </p>
              <p
                className="text-xl font-bold"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {entreprise.score_risque_fraude ?? "—"}
                <span className="text-sm font-normal">/100</span>
              </p>
              <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${scoreWidth}%`,
                    backgroundColor:
                      scoreWidth >= 75
                        ? "var(--risk-critical)"
                        : scoreWidth >= 50
                          ? "var(--risk-high)"
                          : scoreWidth >= 25
                            ? "var(--risk-medium)"
                            : "var(--risk-low)",
                  }}
                />
              </div>
            </div> */}
            <div className="bg-muted/50 rounded-lg p-3 w-full">
              <p className="text-xs text-muted-foreground">Capital social</p>
              <p
                className="text-xl font-bold"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {fmtFcfa(entreprise.capital)}
              </p>
              {entreprise.tranche_capital && (
                <p className="text-xs text-muted-foreground mt-1">
                  Tranche {entreprise.tranche_capital}
                </p>
              )}
            </div>
          </div>

          {/* Alertes */}
          {alertes.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold">
                {alertes.length} alerte(s)
              </h3>
              {alertes.map((a) => (
                <div key={a} className="alert-card critical">
                  <p className="text-sm">{a}</p>
                </div>
              ))}
            </div>
          )}

          {/* Identite */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Identite</h3>
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              {[
                ["Region", entreprise.libelle_region],
                ["Commune", entreprise.libelle_commune],
                ["Macrosecteur", entreprise.libelle_macrosecteur],
                ["Regime juridique", entreprise.libelle_regime_juridique],
                ["Parcelles", fmtNb(entreprise.nb_parcelles_total)],
                ["Permis", fmtNb(entreprise.nb_permis_construire)],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <p className="text-xs text-muted-foreground">{k}</p>
                  <p className="font-medium">{v || "—"}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Parcelles NICAD */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <MapPin size={14} /> Parcelles NICAD
            </h3>
            {loading ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : parcelles.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {parcelles.map((p) => (
                  <div
                    key={p.nicad}
                    className="flex items-center justify-between text-xs bg-muted/50 rounded px-2 py-1.5"
                  >
                    <div>
                      <span className="font-mono font-medium">{p.nicad}</span>
                      <span className="text-muted-foreground ml-2">
                        {p.commune} ·{" "}
                        {p.surface_parcelle_m2
                          ? `${fmtNb(p.surface_parcelle_m2)} m²`
                          : "—"}
                      </span>
                    </div>
                    <span className="font-mono">
                      {fmtFcfa(p.valeur_locative_fcfa)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucune parcelle associee
              </p>
            )}
          </div>

          {/* Permis */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <FileText size={14} /> Permis de construire
            </h3>
            {loading ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : permis.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {permis.map((pm) => (
                  <div
                    key={pm.numero_dossier}
                    className="text-xs bg-muted/50 rounded px-2 py-1.5"
                  >
                    <div className="flex justify-between">
                      <span className="font-mono font-medium">
                        {pm.numero_dossier}
                      </span>
                      <span
                        className={
                          pm.flag_risque_fiscal
                            ? "text-red-600 font-semibold"
                            : "text-muted-foreground"
                        }
                      >
                        {pm.flag_risque_fiscal
                          ? "Risque fiscal"
                          : pm.etat_simplifie}
                      </span>
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      {pm.type_travaux_simplifie} · {pm.usage_simplifie}
                      {pm.superficie_batie_m2
                        ? ` · ${fmtNb(pm.superficie_batie_m2)} m²`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucun permis associe
              </p>
            )}
          </div>

          {/* SIGTAS Details */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Building2 size={14} /> Registre fiscal SIGTAS
            </h3>
            {loading ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : sigtasDetails ? (
              <div className="grid grid-cols-2 gap-y-2 text-sm">
                {[
                  ["Centre fiscal", sigtasDetails.libelle_centre],
                  ["Denomination", sigtasDetails.denomination],
                  ["Activite", sigtasDetails.activite],
                  ["Categorie activite", sigtasDetails.categorie_activite],
                  ["Forme juridique", sigtasDetails.forme_juridique],
                  [
                    "Forme jur. simplifiee",
                    sigtasDetails.forme_juridique_simplifiee,
                  ],
                  ["Telephone", sigtasDetails.telephone_principal],
                  ["Email", sigtasDetails.email],
                  ["Adresse", sigtasDetails.adresse],
                ].map(([k, v]) => (
                  <div key={k as string}>
                    <p className="text-xs text-muted-foreground">{k}</p>
                    <p className="font-medium">{(v as string) || "—"}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucune donnee SIGTAS
              </p>
            )}
          </div>

          {/* SVL Declarations */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Users size={14} /> Declarations SVL ({svlDetails.length})
            </h3>
            {loading ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : svlDetails.length > 0 ? (
              <div className="max-h-56 overflow-auto border rounded">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="text-left px-2 py-1 font-medium">Annee</th>
                      <th className="text-left px-2 py-1 font-medium">Trim.</th>
                      <th className="text-right px-2 py-1 font-medium">
                        Effectif
                      </th>
                      <th className="text-right px-2 py-1 font-medium">
                        Salaires SN
                      </th>
                      <th className="text-right px-2 py-1 font-medium">
                        Salaires ETR
                      </th>
                      <th className="text-right px-2 py-1 font-medium">
                        Montant annuel
                      </th>
                      <th className="text-left px-2 py-1 font-medium">
                        NICAD immeuble
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {svlDetails.map((sv, i) => (
                      <tr key={i} className="border-t hover:bg-muted/30">
                        <td className="px-2 py-1">{sv.annee ?? "—"}</td>
                        <td className="px-2 py-1">{sv.trimestre ?? "—"}</td>
                        <td className="px-2 py-1 text-right">
                          {sv.effectif_total != null
                            ? fmtNb(sv.effectif_total)
                            : "—"}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(sv.salaire_total_senegalais_fcfa)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(sv.salaire_total_etrangers_fcfa)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(sv.montant_annuel_fcfa)}
                        </td>
                        <td className="px-2 py-1 font-mono">
                          {sv.nicad_immeuble || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucune declaration SVL
              </p>
            )}
          </div>

          {/* Prematrice Details */}
          <div className="pb-10">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Landmark size={14} /> Biens prematrice (
              {prematriceDetails.length})
            </h3>
            {loading ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : prematriceDetails.length > 0 ? (
              <div className="max-h-56 overflow-auto border rounded">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="text-left px-2 py-1 font-medium">NICAD</th>
                      <th className="text-left px-2 py-1 font-medium">Annee</th>
                      <th className="text-right px-2 py-1 font-medium">VL</th>
                      <th className="text-right px-2 py-1 font-medium">
                        Base impot
                      </th>
                      <th className="text-right px-2 py-1 font-medium">
                        Montant impot
                      </th>
                      <th className="text-left px-2 py-1 font-medium">
                        Rubrique
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {prematriceDetails.map((pm, i) => (
                      <tr key={i} className="border-t hover:bg-muted/30">
                        <td className="px-2 py-1 font-mono">
                          {pm.nicad || "—"}
                        </td>
                        <td className="px-2 py-1">
                          {pm.annee_imposition ?? "—"}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(pm.valeur_locative_fcfa)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(pm.base_impot_fcfa)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono">
                          {fmtFcfa(pm.montant_impot_fcfa)}
                        </td>
                        <td className="px-2 py-1 max-w-30 truncate">
                          {pm.libelle_rubrique || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucun bien prematrice
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t">
            <button
              onClick={handleGeneratePdf}
              disabled={generating || loading}
              className="flex items-center justify-center gap-2 flex-1 bg-primary text-primary-foreground rounded-lg px-3 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              {generating ? "Génération..." : "Télécharger rapport PDF"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
