"use client";

import { X, FileText, Building2, Ruler, MapPin, CalendarDays, AlertTriangle, ExternalLink } from "lucide-react";
import Link from "next/link";
import { fmtNb } from "@/lib/format";

export type PermisRow = {
  numero_dossier: string;
  ninea: string;
  raison_sociale: string;
  nom_commercial: string | null;
  prenom_nom: string | null;
  pour_compte_de: string | null;
  type_demandeur: string | null;
  commune: string | null;
  nicad: string | null;
  type_travaux: string | null;
  type_travaux_simplifie: string | null;
  usage_simplifie: string | null;
  type_batiment: string | null;
  type_foncier: string | null;
  nombre_niveaux: number | null;
  superficie_batie_m2: number | null;
  etat_simplifie: string | null;
  annee_dossier: number | null;
  date_dossier: string | null;
  flag_risque_fiscal: boolean;
  total_count?: number;
};

interface PermisDrawerProps {
  permis: PermisRow | null;
  open: boolean;
  onClose: () => void;
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value ?? "—"}</p>
    </div>
  );
}

function EtatBadge({ etat }: { etat: string | null }) {
  if (!etat) return <span className="text-muted-foreground text-sm">—</span>;
  const lc = etat.toLowerCase();
  const cls = lc.includes("accord")
    ? "bg-green-100 text-green-800"
    : lc.includes("refus")
      ? "bg-red-100 text-red-800"
      : "bg-yellow-100 text-yellow-800";
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cls}`}>
      {etat}
    </span>
  );
}

export function PermisDrawer({ permis, open, onClose }: PermisDrawerProps) {
  if (!permis) return null;

  const dateLabel = permis.date_dossier
    ? new Date(permis.date_dossier).toLocaleDateString("fr-FR")
    : permis.annee_dossier
      ? String(permis.annee_dossier)
      : "—";

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}
      <div className={`drawer ${open ? "open" : ""}`}>
        {/* Header */}
        <div className="sticky top-0 bg-card border-b p-4 flex items-start justify-between z-10">
          <div className="min-w-0 flex-1 pr-3">
            <p className="text-xs text-muted-foreground font-mono truncate">
              {permis.numero_dossier}
            </p>
            <h2 className="text-lg font-bold mt-0.5 leading-tight">
              {permis.raison_sociale || "—"}
            </h2>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <EtatBadge etat={permis.etat_simplifie} />
              {permis.flag_risque_fiscal && (
                <span className="flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2.5 py-1 rounded-full">
                  <AlertTriangle size={11} /> Risque fiscal
                </span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-md shrink-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-5">

          {/* Entreprise link */}
          {permis.ninea && (
            <Link
              href={`/entreprises?search=${permis.ninea}`}
              className="flex items-center justify-between w-full rounded-lg border border-border bg-muted/40 px-3 py-2.5 hover:bg-muted transition-colors"
            >
              <div className="flex items-center gap-2">
                <Building2 size={15} className="text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Entreprise associée</p>
                  <p className="text-sm font-semibold truncate">{permis.raison_sociale}</p>
                  {permis.nom_commercial && (
                    <p className="text-xs text-muted-foreground truncate">{permis.nom_commercial}</p>
                  )}
                  <p className="text-xs font-mono text-muted-foreground">{permis.ninea}</p>
                </div>
              </div>
              <ExternalLink size={14} className="text-muted-foreground shrink-0" />
            </Link>
          )}

          {/* Localisation */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <MapPin size={14} /> Localisation
            </h3>
            <div className="grid grid-cols-2 gap-y-2.5">
              <InfoRow label="Commune" value={permis.commune} />
              <InfoRow label="Type foncier" value={permis.type_foncier} />
              {permis.nicad && (
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground">NICAD</p>
                  <p className="text-sm font-medium font-mono">{permis.nicad}</p>
                </div>
              )}
            </div>
          </div>

          {/* Demandeur */}
          {(permis.prenom_nom || permis.pour_compte_de || permis.type_demandeur) && (
            <div>
              <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <Building2 size={14} /> Demandeur
              </h3>
              <div className="grid grid-cols-2 gap-y-2.5">
                <InfoRow label="Nom / Prénom" value={permis.prenom_nom} />
                <InfoRow label="Type demandeur" value={permis.type_demandeur} />
                {permis.pour_compte_de && (
                  <div className="col-span-2">
                    <InfoRow label="Pour le compte de" value={permis.pour_compte_de} />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Caractéristiques des travaux */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <Ruler size={14} /> Travaux
            </h3>
            <div className="grid grid-cols-2 gap-y-2.5">
              <InfoRow label="Type de travaux" value={permis.type_travaux ?? permis.type_travaux_simplifie} />
              <InfoRow label="Usage" value={permis.usage_simplifie} />
              <InfoRow label="Type de bâtiment" value={permis.type_batiment} />
              <InfoRow label="Nombre de niveaux" value={permis.nombre_niveaux} />
              <InfoRow
                label="Surface bâtie"
                value={permis.superficie_batie_m2 != null ? `${fmtNb(permis.superficie_batie_m2)} m²` : null}
              />
            </div>
          </div>

          {/* Dossier */}
          <div>
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <FileText size={14} /> Dossier
            </h3>
            <div className="grid grid-cols-2 gap-y-2.5">
              <InfoRow label="N° TELEDAC" value={permis.numero_dossier} />
              <InfoRow label="Date dépôt" value={dateLabel} />
              <InfoRow label="Année" value={permis.annee_dossier} />
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground mb-1">État</p>
                <EtatBadge etat={permis.etat_simplifie} />
              </div>
            </div>
          </div>

          {/* Risque fiscal */}
          {permis.flag_risque_fiscal && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle size={15} />
                <p className="text-sm font-semibold">Alerte risque fiscal</p>
              </div>
              <p className="text-xs text-red-600 mt-1">
                Ce permis présente une incohérence entre l&apos;activité déclarée et le registre fiscal SIGTAS.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
