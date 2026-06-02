"use client";

import { useEffect, useState } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  Globe,
  Phone,
  Mail,
  MapPin,
  Building2,
  FileText,
  ExternalLink,
  Briefcase,
} from "lucide-react";
import { fmtPct, fmtNb, fmtFcfa } from "@/lib/format";
import type { CmeActeur } from "@/types/cme";

const TYPE_COLORS: Record<string, string> = {
  Promoteur: "var(--source-sigtas)",
  SCI: "var(--source-svl)",
  Agence: "var(--source-prematrice)",
  Constructeur: "var(--source-parcelle)",
  Lotisseur: "var(--source-scraping)",
};

const SOURCE_LABELS: [string, keyof CmeActeur][] = [
  ["ANSD", "est_present_ansd"],
  ["SIGTAS", "est_present_sigtas"],
  ["SVL", "est_present_svl"],
];

interface ParcelleRow {
  nicad: string;
  commune: string;
  region: string;
  surface_parcelle_m2: number | null;
  valeur_locative_fcfa: number | null;
  type_parcelle: string | null;
  methode_lien: string | null;
  confiance: string | null;
}

interface ActeurDrawerProps {
  acteur: CmeActeur | null;
  open: boolean;
  onClose: () => void;
}

function BoolChip({ value, label }: { value: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${value ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"}`}
    >
      {value ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
      {label}
    </span>
  );
}

export function ActeurDrawer({ acteur, open, onClose }: ActeurDrawerProps) {
  const [parcelles, setParcelles] = useState<ParcelleRow[]>([]);
  const [loadingParcelles, setLoadingParcelles] = useState(false);

  useEffect(() => {
    if (!acteur) return;
    let cancelled = false;
    (async () => {
      setLoadingParcelles(true);
      try {
        const r = await fetch(`/api/cme/acteurs/${encodeURIComponent(acteur.actor_id)}/parcelles`);
        const data = r.ok ? await r.json() : [];
        if (!cancelled) setParcelles(data);
      } catch {
        if (!cancelled) setParcelles([]);
      } finally {
        if (!cancelled) setLoadingParcelles(false);
      }
    })();
    return () => { cancelled = true; };
  }, [acteur]);

  if (!acteur) return null;

  // const completude = Number(acteur.score_completude) || 0;
  // const completudeWidth = Math.min(100, Math.max(0, completude));
  const typeColor = TYPE_COLORS[acteur.type_acteur ?? ""] ?? "#6b7280";

  // Build roles list
  const roles: string[] = [];
  if (acteur.est_promoteur) roles.push("Promoteur");
  if (acteur.est_agence) roles.push("Agence");
  if (acteur.est_constructeur) roles.push("Constructeur");
  if (acteur.est_sci) roles.push("SCI");
  if (acteur.est_programme) roles.push("Programme");

  // Location string
  const locParts = [
    acteur.localite,
    acteur.ville,
    acteur.departement,
    acteur.region,
  ].filter(Boolean);
  const locationStr = locParts.join(", ");

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}
      <div className={`drawer ${open ? "open" : ""}`}>
        {/* Header */}
        <div className="sticky top-0 bg-card border-b p-4 flex items-start justify-between z-10">
          <div className="min-w-0 flex-1">
            {acteur.ninea && (
              <p className="text-xs text-muted-foreground font-mono">
                {acteur.ninea}
              </p>
            )}
            <h2 className="text-lg font-bold mt-0.5 truncate">
              {acteur.denomination || acteur.enseigne || "Sans nom"}
            </h2>
            {acteur.enseigne &&
              acteur.denomination &&
              acteur.enseigne !== acteur.denomination && (
                <p className="text-xs text-muted-foreground">
                  Enseigne : {acteur.enseigne}
                </p>
              )}
            {acteur.sigle && (
              <p className="text-xs text-muted-foreground">
                Sigle : {acteur.sigle}
              </p>
            )}
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {acteur.type_acteur && (
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: typeColor + "20",
                    color: typeColor,
                  }}
                >
                  {acteur.type_acteur}
                </span>
              )}
              {roles.length > 0 &&
                roles.map((r) => (
                  <span
                    key={r}
                    className="text-xs bg-muted px-2 py-0.5 rounded-full"
                  >
                    {r}
                  </span>
                ))}
              {acteur.source_scraper && (
                <span className="text-xs bg-muted px-2 py-0.5 rounded-full">
                  {acteur.source_scraper}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded-md shrink-0 ml-2"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto">
          {/* Score complétude + Présence sources */}
          <div className="gap-3">
            {/* <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Complétude</p>
              <p
                className="text-xl font-bold"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {fmtPct(completude)}
              </p>
              <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${completudeWidth}%`,
                    backgroundColor:
                      completudeWidth >= 75
                        ? "var(--risk-low)"
                        : completudeWidth >= 50
                          ? "var(--risk-medium)"
                          : completudeWidth >= 25
                            ? "var(--risk-high)"
                            : "var(--risk-critical)",
                  }}
                />
              </div>
            </div> */}
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Présence sources</p>
              <p
                className="text-xl font-bold"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {acteur.score_presence ?? 0}
                <span className="text-sm font-normal">/5</span>
              </p>
              <div className="mt-2 flex gap-1.5 flex-wrap">
                {SOURCE_LABELS.map(([label, key]) => (
                  <span
                    key={label}
                    className={`inline-block w-2 h-2 rounded-full`}
                    style={{ background: acteur[key] ? "#166534" : "#dc2626" }}
                    title={`${label}: ${acteur[key] ? "Présent" : "Absent"}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Données de complétude */}
          <div className="flex flex-wrap gap-1.5">
            <BoolChip value={acteur.a_ninea} label="NINEA" />
            <BoolChip value={acteur.a_telephone} label="Téléphone" />
            <BoolChip value={acteur.a_email} label="Email" />
            <BoolChip value={acteur.a_adresse} label="Adresse" />
            <BoolChip value={acteur.a_geolocalisation} label="Géoloc" />
            <BoolChip value={acteur.a_nicad} label="NICAD" />
          </div>

          {/* Présence multi-sources détaillée */}
          <div>
            <h3 className="text-sm font-semibold mb-2">
              Présence multi-sources
            </h3>
            <div className="grid grid-cols-5 gap-1.5">
              {SOURCE_LABELS.map(([label, key]) => (
                <div
                  key={label}
                  className={`text-center rounded-md py-1.5 text-xs font-medium ${acteur[key] ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-muted text-muted-foreground"}`}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Phone size={14} /> Contact
            </h3>
            <div className="space-y-1.5 text-sm">
              {acteur.telephone1 && (
                <div className="flex items-center gap-2">
                  <Phone size={13} className="text-muted-foreground shrink-0" />
                  <span>{acteur.telephone1}</span>
                  {acteur.telephone2 && (
                    <span className="text-muted-foreground">
                      · {acteur.telephone2}
                    </span>
                  )}
                  {acteur.telephone3 && (
                    <span className="text-muted-foreground">
                      · {acteur.telephone3}
                    </span>
                  )}
                </div>
              )}
              {acteur.email && (
                <div className="flex items-center gap-2">
                  <Mail size={13} className="text-muted-foreground shrink-0" />
                  <span>{acteur.email}</span>
                </div>
              )}
              {acteur.url_profil && (
                <div className="flex items-center gap-2">
                  <Globe size={13} className="text-muted-foreground shrink-0" />
                  <a
                    href={acteur.url_profil}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline truncate"
                  >
                    {acteur.url_profil}{" "}
                    <ExternalLink size={11} className="inline" />
                  </a>
                </div>
              )}
              {!acteur.telephone1 && !acteur.email && !acteur.url_profil && (
                <p className="text-xs text-muted-foreground">
                  Aucun contact renseigné
                </p>
              )}
            </div>
          </div>

          {/* Localisation */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <MapPin size={14} /> Localisation
            </h3>
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              {[
                ["Adresse", acteur.adresse],
                ["Localité", acteur.localite],
                ["Ville", acteur.ville],
                ["Département", acteur.departement],
                ["Région", acteur.region],
                [
                  "Coordonnées",
                  acteur.latitude && acteur.longitude
                    ? `${acteur.latitude.toFixed(4)}, ${acteur.longitude.toFixed(4)}`
                    : null,
                ],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <p className="text-xs text-muted-foreground">{k}</p>
                  <p className="font-medium">{(v as string) || "—"}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Activité & Fiscal */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Briefcase size={14} /> Activité & Fiscal
            </h3>
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              {[
                ["Activité", acteur.activite],
                ["Secteur", acteur.secteur_activite],
                ["Forme juridique", acteur.forme_juridique],
                ["Capital", fmtFcfa(acteur.capital)],
                ["Centre fiscal", acteur.centre_fiscal],
                ["Régime fiscal", acteur.regime_fiscal],
                ["NICAD principal", acteur.nicad_principal],
                ["Origine", acteur.origine],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <p className="text-xs text-muted-foreground">{k}</p>
                  <p className="font-medium">{(v as string) || "—"}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Patrimoine */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <Building2 size={14} /> Patrimoine
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-xs text-muted-foreground">Parcelles</p>
                <p
                  className="text-xl font-bold"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {fmtNb(acteur.nombre_parcelles)}
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-xs text-muted-foreground">Biens</p>
                <p
                  className="text-xl font-bold"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {fmtNb(acteur.nombre_biens)}
                </p>
              </div>
            </div>
          </div>

          {/* Description */}
          {acteur.description && (
            <div>
              <h3 className="text-sm font-semibold mb-1">Description</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {acteur.description}
              </p>
            </div>
          )}

          {/* Parcelles NICAD */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1">
              <FileText size={14} /> Parcelles cadastrales
            </h3>
            {loadingParcelles ? (
              <p className="text-xs text-muted-foreground">Chargement...</p>
            ) : parcelles.length > 0 ? (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {parcelles.map((p) => (
                  <div
                    key={p.nicad}
                    className="text-xs bg-muted/50 rounded px-2 py-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium">{p.nicad}</span>
                      <span className="font-mono">
                        {fmtFcfa(p.valeur_locative_fcfa)}
                      </span>
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      {[p.commune, p.region].filter(Boolean).join(" · ")}
                      {p.surface_parcelle_m2
                        ? ` · ${fmtNb(p.surface_parcelle_m2)} m²`
                        : ""}
                      {p.type_parcelle ? ` · ${p.type_parcelle}` : ""}
                    </p>
                    {p.confiance && (
                      <p className="text-muted-foreground">
                        Lien : {p.methode_lien} · Confiance : {p.confiance}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucune parcelle associée
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t">
            {acteur.url_profil && (
              <a
                href={acteur.url_profil}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 bg-primary text-primary-foreground rounded-lg px-3 py-2 text-sm font-medium hover:opacity-90 text-center"
              >
                Voir profil web
              </a>
            )}
            {/* <button className="flex-1 border rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted">
              Voir sur carte
            </button> */}
          </div>
        </div>
      </div>
    </>
  );
}
