"use client";

import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import { useMemo, useEffect } from "react";
import type { FeatureCollection, Feature, Geometry } from "geojson";
import type { PathOptions, Layer } from "leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { worstRisk, worstFiscal, firstActeurType } from "./parcelle-helpers";
import type { ActeurInfo, PermisInfo, MapParcelle } from "./parcelle-types";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type UnifiedLayerMode =
  | "risque"
  | "fiscal"
  | "valeur"
  | "acteur"
  | "etat_permis"
  | "risque_fiscal_permis"
  | "densite_permis";

interface UnifiedLeafletMapProps {
  parcelles: MapParcelle[];
  layerMode: UnifiedLayerMode;
  selectedNicad: string | null;
}

// ── Style constants ─────────────────────────────────────────────────
const RISK_FILL: Record<string, string> = {
  critique: "#991b1b",
  eleve: "#c2410c",
  moyen: "#a16207",
  faible: "#166534",
};
const FISCAL_FILL: Record<string, string> = {
  a_jour: "#166534",
  partiel: "#a16207",
  non_declare: "#991b1b",
};
const ACTEUR_FILL: Record<string, string> = {
  Promoteur: "#c6a531",
  SCI: "#166534",
  Agence: "#2563eb",
  Constructeur: "#9333ea",
  Lotisseur: "#c2410c",
};
const ETAT_FILL: Record<string, string> = {
  accordé: "#166534",
  refusé: "#991b1b",
  en_instruction: "#a16207",
};

function vlColor(v: number | null): string {
  if (!v) return "#6b7280";
  if (v > 10_000_000) return "#b91c1c";
  if (v > 1_000_000) return "#c6a531";
  return "#166534";
}

function mainEtat(permis: PermisInfo[]): string {
  if (!permis.length) return "inconnu";
  if (permis.some((p) => p.etat_simplifie === "refusé")) return "refusé";
  if (permis.some((p) => p.etat_simplifie === "en_instruction"))
    return "en_instruction";
  if (permis.some((p) => p.etat_simplifie === "accordé")) return "accordé";
  return permis[0].etat_simplifie ?? "inconnu";
}

function hasRisqueFiscalPermis(permis: PermisInfo[]): boolean {
  return permis.some((p) => p.flag_risque_fiscal);
}

function densiteColor(count: number): string {
  if (count >= 5) return "#991b1b";
  if (count >= 3) return "#c2410c";
  if (count >= 2) return "#a16207";
  return "#166534";
}

// ── Popup helpers ───────────────────────────────────────────────────
const D = "\u2014";
function s(v: any): string {
  return v != null && v !== "" ? String(v) : D;
}
function n(v: any): string {
  return v != null ? Number(v).toLocaleString("fr-FR") : D;
}
function nf(v: any): string {
  return v != null ? Number(v).toLocaleString("fr-FR") + " F" : D;
}
function boolDot(v: boolean): string {
  return `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${v ? "#166534" : "#dc2626"}"></span>`;
}
function chip(label: string, ok: boolean): string {
  return `<span style="display:inline-flex;align-items:center;gap:2px;font-size:10px;padding:1px 6px;border-radius:99px;${ok ? "background:#dcfce7;color:#166534" : "background:#fee2e2;color:#991b1b"}">${ok ? "&#10003;" : "&#10007;"} ${label}</span>`;
}
function srcBox(label: string, ok: boolean): string {
  return `<div style="text-align:center;padding:3px 0;border-radius:4px;font-size:10px;font-weight:500;${ok ? "background:#dcfce7;color:#166534" : "background:#f3f0e8;color:#6b5e50"}">${label}</div>`;
}
function sec(title: string, body: string): string {
  return `<div style="border-top:1px solid #e5e2dc;padding-top:6px;margin-bottom:6px"><div style="font-weight:600;margin-bottom:4px;font-size:12px">${title}</div>${body}</div>`;
}
function g2(label: string, value: string): string {
  return `<div><span style="color:#6b5e50">${label}</span><br><b>${value}</b></div>`;
}
function kpiBox(label: string, value: string): string {
  return `<div style="background:#f9f7f3;border-radius:6px;padding:6px;text-align:center"><div style="font-size:10px;color:#6b5e50">${label}</div><div style="font-size:14px;font-weight:700">${value}</div></div>`;
}

const TYPE_COLORS: Record<string, string> = {
  Promoteur: "#c6a531",
  SCI: "#166534",
  Agence: "#2563eb",
  Constructeur: "#9333ea",
  Lotisseur: "#c2410c",
};

// ── Build acteur card HTML ──────────────────────────────────────────
function buildActeurHtml(a: Record<string, any>): string {
  const denom = s(a.denomination || a.raison_sociale);
  const typeA = a.type_acteur || "";
  const borderColor = TYPE_COLORS[typeA] || "#6b5e50";
  const ninea = s(a.ninea || a.numero_ninea);
  const completude = Number(a.score_completude) || 0;
  const presence = Number(a.score_presence) || 0;
  const compColor =
    completude >= 75
      ? "#166534"
      : completude >= 50
        ? "#a16207"
        : completude >= 25
          ? "#c2410c"
          : "#991b1b";
  const phones = [a.telephone1, a.telephone2, a.telephone3].filter(Boolean);
  const roles: string[] = [];
  if (a.est_promoteur) roles.push("Promoteur");
  if (a.est_agence) roles.push("Agence");
  if (a.est_constructeur) roles.push("Constructeur");
  if (a.est_sci) roles.push("SCI");
  if (a.est_programme) roles.push("Programme");

  return `
    <div style="border-left:3px solid ${borderColor};padding-left:8px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
        <span style="font-size:13px;font-weight:700">${denom}</span>
        ${typeA ? `<span style="font-size:9px;padding:1px 6px;border-radius:99px;background:${borderColor}22;color:${borderColor};font-weight:600">${typeA}</span>` : ""}
      </div>
      <div style="font-size:10px;color:#6b5e50;font-family:monospace;margin-bottom:4px">${ninea !== D ? "NINEA " + ninea : ""}</div>
      ${roles.length > 0 ? `<div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:4px">${roles.map((r) => `<span style="font-size:9px;padding:1px 5px;border-radius:99px;background:#f3f0e8;color:#6b5e50">${r}</span>`).join("")}</div>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:4px">
        
        <div style="background:#f9f7f3;border-radius:4px;padding:4px 6px">
          <div style="font-size:9px;color:#6b5e50">Sources</div>
          <div style="font-size:13px;font-weight:700">${presence}<span style="font-size:10px;font-weight:400">/3</span></div>
          <div style="display:flex;gap:2px;margin-top:2px">
            ${boolDot(!!a.est_present_ansd)}${boolDot(!!a.est_present_sigtas)}${boolDot(!!a.est_present_svl)}
          </div>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:2px;margin-bottom:4px">
        ${chip("NINEA", !!a.a_ninea)}${chip("Tél", !!a.a_telephone)}${chip("Email", !!a.a_email)}${chip("Adr", !!a.a_adresse)}${chip("Géo", !!a.a_geolocalisation)}${chip("NICAD", !!a.a_nicad)}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin-bottom:4px">
        ${srcBox("ANSD", !!a.est_present_ansd)}${srcBox("SIGTAS", !!a.est_present_sigtas)}${srcBox("SVL", !!a.est_present_svl)}
      </div>
      <div style="font-size:11px;margin-bottom:4px">
        ${phones.length > 0 ? `<div><span style="color:#6b5e50">Tél:</span> ${phones.join(" · ")}</div>` : ""}
        ${a.email ? `<div><span style="color:#6b5e50">Email:</span> ${a.email}</div>` : ""}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:11px;margin-bottom:4px">
        ${g2("Secteur", s(a.secteur_activite))}
        ${g2("Forme jur.", s(a.forme_juridique))}
        ${g2("Risque", s(a.categorie_risque))}
        ${g2("Fiscal", s(a.statut_fiscal))}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:4px">
        ${kpiBox("Parcelles", n(a.nombre_parcelles))}
        ${kpiBox("Biens", n(a.nombre_biens))}
      </div>
    </div>
  `;
}

// ── Build permis card HTML ──────────────────────────────────────────
function buildPermisHtml(pc: Record<string, any>): string {
  const etat = pc.etat_simplifie || pc.etat_dossier || "inconnu";
  const etatColor =
    etat === "accordé" ? "#166534" : etat === "refusé" ? "#991b1b" : "#a16207";
  const risque = pc.flag_risque_fiscal;

  return `
    <div style="border-left:3px solid ${etatColor};padding-left:8px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
        <span style="font-size:12px;font-weight:700;font-family:monospace">${s(pc.numero_dossier)}</span>
        <span style="font-size:9px;padding:1px 6px;border-radius:99px;background:${etatColor}22;color:${etatColor};font-weight:600">${etat}</span>
        ${risque ? '<span style="font-size:9px;padding:1px 6px;border-radius:99px;background:#fee2e2;color:#991b1b;font-weight:600">Risque fiscal</span>' : ""}
      </div>
      <div style="font-size:10px;color:#6b5e50;margin-bottom:3px">
        ${pc.annee_dossier ? pc.annee_dossier : ""} ${pc.date_dossier ? "· " + pc.date_dossier : ""}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:11px;margin-bottom:3px">
        ${g2("Type travaux", s(pc.type_travaux_simplifie || pc.type_travaux))}
        ${g2("Usage", s(pc.usage_simplifie))}
        ${g2("Type bâtiment", s(pc.type_batiment))}
        ${g2("Niveaux", pc.nombre_niveaux != null ? String(pc.nombre_niveaux) : D)}
        ${g2("Superficie bâtie", pc.superficie_batie_m2 ? n(pc.superficie_batie_m2) + " m²" : D)}
        ${g2("Assise au sol", pc.assise_au_sol_m2 ? n(pc.assise_au_sol_m2) + " m²" : D)}
      </div>
      <details style="margin-bottom:2px">
        <summary style="cursor:pointer;font-size:10px;font-weight:600;color:#634f36">Demandeur & détails</summary>
        <div style="padding-top:3px;display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:11px">
          ${g2("Demandeur", s(pc.demandeur_nom))}
          ${g2("Type", s(pc.type_demandeur))}
          ${g2("Pour compte de", s(pc.pour_compte_de))}
          ${g2("Tél", s(pc.demandeur_tel))}
          ${g2("Email", s(pc.demandeur_email))}
          ${g2("NINEA", s(pc.permis_ninea))}
          ${g2("Raison sociale", s(pc.permis_raison_sociale))}
        </div>
      </details>
    </div>
  `;
}

// ── Build locataire card HTML ────────────────────────────────────────
function buildLocataireHtml(loc: Record<string, any>): string {
  const nom = s(loc.nom_complet_locataire);
  const typeOcc = loc.type_occupant || "";
  const loyer = loc.loyer_annuel_locataire_fcfa;
  const pieces = loc.nombre_pieces_locataire;
  const activite = loc.activite_economique_locataire;
  const typeBien = loc.type_bien;

  return `
    <div style="border-left:3px solid #2563eb;padding-left:8px;margin-bottom:6px">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
        <span style="font-size:12px;font-weight:600">${nom}</span>
        ${typeOcc ? `<span style="font-size:9px;padding:1px 6px;border-radius:99px;background:#dbeafe;color:#1d4ed8;font-weight:600">${typeOcc}</span>` : ""}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:11px">
        ${loyer != null ? g2("Loyer/an", nf(loyer)) : ""}
        ${pieces != null ? g2("Pièces", String(pieces)) : ""}
        ${activite ? g2("Activité", activite) : ""}
        ${typeBien ? g2("Type bien", typeBien) : ""}
      </div>
    </div>
  `;
}

// ── Build main popup HTML ───────────────────────────────────────────
function buildPopupHtml(p: Record<string, any>): string {
  const acteurs: Record<string, any>[] = Array.isArray(p.acteurs)
    ? p.acteurs
    : [];
  const permis: Record<string, any>[] = Array.isArray(p.permis) ? p.permis : [];
  const locataires: Record<string, any>[] = Array.isArray(p.locataires)
    ? p.locataires
    : [];
  const parcLoc =
    [p.quartier, p.arrondissement, p.commune, p.cadastre_departement, p.region]
      .filter(Boolean)
      .join(", ") || D;
  const risk = worstRisk(acteurs as any);
  const fiscal = worstFiscal(acteurs as any);
  const nbPermisRisque = permis.filter((pc) => pc.flag_risque_fiscal).length;

  return `
    <div style="min-width:360px;max-width:440px;font-family:system-ui,sans-serif;font-size:12px;line-height:1.5">

      <!-- Parcelle header -->
      <div style="border-bottom:1px solid #e5e2dc;padding-bottom:6px;margin-bottom:6px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-family:monospace;font-size:13px;font-weight:700">${p.nicad}</span>
          <div style="display:flex;gap:4px">
            ${acteurs.length > 0 ? `<span style="font-size:10px;padding:1px 8px;border-radius:99px;background:${RISK_FILL[risk] ?? "#6b7280"}22;color:${RISK_FILL[risk] ?? "#6b7280"};font-weight:600">${risk}</span>` : ""}
            ${nbPermisRisque > 0 ? '<span style="font-size:10px;padding:1px 8px;border-radius:99px;background:#fee2e2;color:#991b1b;font-weight:600">Risque fiscal</span>' : ""}
          </div>
        </div>
        <div style="font-size:11px;color:#6b5e50;margin-top:2px">${parcLoc}</div>
        <div style="display:flex;gap:6px;margin-top:3px">
          ${acteurs.length > 0 ? `<span style="font-size:10px;padding:1px 6px;border-radius:99px;background:#f3f0e8;color:#6b5e50">&#127970; ${acteurs.length} acteur${acteurs.length > 1 ? "s" : ""}</span>` : ""}
          ${permis.length > 0 ? `<span style="font-size:10px;padding:1px 6px;border-radius:99px;background:#f3f0e8;color:#6b5e50">&#128196; ${permis.length} permis</span>` : ""}
          ${locataires.length > 0 ? `<span style="font-size:10px;padding:1px 6px;border-radius:99px;background:#f3f0e8;color:#6b5e50">&#128100; ${locataires.length} locataire${locataires.length > 1 ? "s" : ""}</span>` : ""}
        </div>
      </div>

      <!-- Parcelle KPIs -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">
        ${kpiBox("Surface", p.surface_parcelle_m2 ? n(p.surface_parcelle_m2) + " m²" : D)}
        ${kpiBox("VL", p.valeur_locative_fcfa ? nf(p.valeur_locative_fcfa) : D)}
      </div>

      <!-- Parcelle cadastrale -->
      ${sec(
        "Parcelle cadastrale",
        `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:11px">
          ${g2("Type", s(p.type_parcelle))}
          ${g2("Fiscal", fiscal)}
          ${g2("VL retenue", p.valeur_locative_retenue_fcfa ? nf(p.valeur_locative_retenue_fcfa) : D)}
          ${g2("Biens", n(p.nb_biens))}
        </div>
        ${p.est_copropriete ? `<div style="margin-top:3px;font-size:11px"><span style="font-size:10px;padding:1px 6px;border-radius:99px;background:#dbeafe;color:#1d4ed8">Copropriété</span> ${p.nombre_lots_copropriete ? n(p.nombre_lots_copropriete) + " lots" : ""}</div>` : ""}
      `,
      )}

      <!-- Propriétaire -->
      ${sec(
        "Propriétaire",
        `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:11px">
          ${g2("Titulaire", s(p.titulaire))}
          ${g2("CNI", s(p.cni_proprietaire))}
          ${g2("NINEA prop.", s(p.ninea_proprietaire))}
          ${g2("Raison sociale", s(p.raison_sociale_proprietaire))}
        </div>
      `,
      )}

      <!-- Locataires & Occupation -->
      ${sec(
        "Locataires & Occupation",
        `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px">
          ${kpiBox("Locataires", n(p.nb_locataires))}
          ${kpiBox("Biens", n(p.nb_biens))}
          ${kpiBox("Loyers", p.total_loyers_fcfa ? nf(p.total_loyers_fcfa) : D)}
        </div>
      `,
      )}

      <!-- Locataires détaillés -->
      ${locataires.length > 0 ? sec(`Locataires (${locataires.length})`, locataires.map((loc) => buildLocataireHtml(loc)).join("")) : ""}

      <!-- Acteurs -->
      ${acteurs.length > 0 ? sec(`Acteurs (${acteurs.length})`, acteurs.map((a) => buildActeurHtml(a)).join("")) : ""}

      <!-- Permis de construire -->
      ${permis.length > 0 ? sec(`Permis de construire (${permis.length})`, permis.map((pc) => buildPermisHtml(pc)).join("")) : ""}
    </div>
  `;
}

// ── FlyToSelected ───────────────────────────────────────────────────
function FlyToSelected({
  geojson,
  selectedNicad,
}: {
  geojson: FeatureCollection;
  selectedNicad: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!selectedNicad) return;
    const feature = geojson.features.find(
      (f) => f.properties?.nicad === selectedNicad,
    );
    if (!feature) return;

    const tempLayer = L.geoJSON(feature);
    const bounds = tempLayer.getBounds();
    if (bounds.isValid()) {
      map.flyToBounds(bounds, {
        maxZoom: 18,
        padding: [40, 40],
        duration: 0.8,
      });
    }

    const timer = setTimeout(() => {
      map.eachLayer((layer) => {
        if (layer instanceof L.GeoJSON) {
          layer.eachLayer((sub: L.Layer) => {
            const geoLayer = sub as L.Layer & {
              feature?: Feature;
              openPopup: () => void;
            };
            if (geoLayer.feature?.properties?.nicad === selectedNicad) {
              geoLayer.openPopup();
            }
          });
        }
      });
    }, 900);

    return () => clearTimeout(timer);
  }, [selectedNicad, geojson, map]);

  return null;
}

// ── Main component ──────────────────────────────────────────────────
export default function UnifiedLeafletMap({
  parcelles,
  layerMode,
  selectedNicad,
}: UnifiedLeafletMapProps) {
  const geojson = useMemo<FeatureCollection>(() => {
    const features: Feature<Geometry>[] = [];
    for (const p of parcelles) {
      if (!p.geometry_geojson) continue;
      try {
        const geometry = JSON.parse(p.geometry_geojson);
        features.push({ type: "Feature", geometry, properties: { ...p } });
      } catch {
        /* skip invalid geojson */
      }
    }
    return { type: "FeatureCollection", features };
  }, [parcelles]);

  function getStyle(feature: Feature | undefined): PathOptions {
    const props = feature?.properties ?? {};
    const acteurs: ActeurInfo[] = props.acteurs ?? [];
    const permis: PermisInfo[] = props.permis ?? [];
    let fillColor = "#6b7280";

    switch (layerMode) {
      // case "risque":
      //   fillColor = RISK_FILL[worstRisk(acteurs)] ?? "#6b7280";
      //   break;
      case "fiscal":
        fillColor = FISCAL_FILL[worstFiscal(acteurs)] ?? "#6b7280";
        break;
      case "acteur":
        fillColor = ACTEUR_FILL[firstActeurType(acteurs)] ?? "#6b7280";
        break;
      case "valeur":
        fillColor = vlColor(props.valeur_locative_fcfa);
        break;
      case "etat_permis":
        fillColor = ETAT_FILL[mainEtat(permis)] ?? "#6b7280";
        break;
      case "risque_fiscal_permis":
        fillColor = hasRisqueFiscalPermis(permis) ? "#991b1b" : "#166534";
        break;
      case "densite_permis":
        fillColor = densiteColor(permis.length);
        break;
    }

    const isSelected = props.nicad === selectedNicad;
    return {
      fillColor,
      fillOpacity: isSelected ? 0.9 : 0.6,
      color: isSelected ? "#c6a531" : "#634f36",
      weight: isSelected ? 3 : 1,
    };
  }

  function onEachFeature(feature: Feature, layer: Layer) {
    const p = feature.properties ?? {};
    layer.bindPopup(buildPopupHtml(p), { maxWidth: 440, maxHeight: 550 });
  }

  const key = `${layerMode}-${parcelles.length}`;

  return (
    <MapContainer
      center={[14.6937, -17.4441]}
      zoom={12}
      style={{ height: "100%", width: "100%" }}
      scrollWheelZoom
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      />
      {geojson.features.length > 0 && (
        <GeoJSON
          key={key}
          data={geojson}
          style={getStyle}
          onEachFeature={onEachFeature}
        />
      )}
      <FlyToSelected geojson={geojson} selectedNicad={selectedNicad} />
    </MapContainer>
  );
}
