"use client";

import { MapContainer, TileLayer, GeoJSON, useMap } from "react-leaflet";
import { useMemo, useEffect } from "react";
import type { FeatureCollection, Feature, Geometry } from "geojson";
import type { PathOptions, Layer } from "leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PermisMapParcelle, TeledacInfo } from "./parcelle-types";

/* eslint-disable @typescript-eslint/no-explicit-any */

type LayerMode = "etat" | "risque" | "densite";

interface PermisLeafletMapProps {
  parcelles: PermisMapParcelle[];
  layerMode: LayerMode;
  selectedNicad: string | null;
}

// ── Colors ──────────────────────────────────────────────────────────
const ETAT_FILL: Record<string, string> = {
  "accordé": "#166534",
  "refusé": "#991b1b",
  "en_instruction": "#a16207",
};

function densiteColor(count: number): string {
  if (count >= 5) return "#991b1b";
  if (count >= 3) return "#c2410c";
  if (count >= 2) return "#a16207";
  return "#166534";
}

function mainEtat(teledac: TeledacInfo[]): string {
  if (!teledac.length) return "inconnu";
  // Priority: if any refused → red, if any en_instruction → yellow, else accordé
  if (teledac.some((t) => t.etat_simplifie === "refusé")) return "refusé";
  if (teledac.some((t) => t.etat_simplifie === "en_instruction")) return "en_instruction";
  if (teledac.some((t) => t.etat_simplifie === "accordé")) return "accordé";
  return teledac[0].etat_simplifie ?? "inconnu";
}

function hasRisqueFiscal(teledac: TeledacInfo[]): boolean {
  return teledac.some((t) => t.flag_risque_fiscal);
}

// ── Popup helpers ───────────────────────────────────────────────────
const D = "\u2014";
function s(v: any): string { return v != null && v !== "" ? String(v) : D; }
function n(v: any): string { return v != null ? Number(v).toLocaleString("fr-FR") : D; }

function buildTeledacCardHtml(t: Record<string, any>): string {
  const etat = t.etat_simplifie || "inconnu";
  const etatColor = etat === "accordé" ? "#166534" : etat === "refusé" ? "#991b1b" : "#a16207";
  const risque = t.flag_risque_fiscal;

  return `
    <div style="border-left:3px solid ${etatColor};padding-left:8px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
        <span style="font-size:12px;font-weight:700;font-family:monospace">${s(t.numero_dossier)}</span>
        <span style="font-size:9px;padding:1px 6px;border-radius:99px;background:${etatColor}22;color:${etatColor};font-weight:600">${etat}</span>
        ${risque ? '<span style="font-size:9px;padding:1px 6px;border-radius:99px;background:#fee2e2;color:#991b1b;font-weight:600">Risque fiscal</span>' : ""}
      </div>
      <div style="font-size:10px;color:#6b5e50;margin-bottom:3px">
        ${t.annee_dossier ?? ""} ${t.date_dossier ? "· " + t.date_dossier : ""}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:11px;margin-bottom:3px">
        <div><span style="color:#6b5e50">Type travaux</span><br><b>${s(t.type_travaux_simplifie)}</b></div>
        <div><span style="color:#6b5e50">Usage</span><br><b>${s(t.usage_simplifie)}</b></div>
        <div><span style="color:#6b5e50">Type bâtiment</span><br><b>${s(t.type_batiment)}</b></div>
        <div><span style="color:#6b5e50">Niveaux</span><br><b>${t.nombre_niveaux != null ? String(t.nombre_niveaux) : D}</b></div>
        <div><span style="color:#6b5e50">Superficie bâtie</span><br><b>${t.superficie_batie_m2 ? n(t.superficie_batie_m2) + " m²" : D}</b></div>
        <div><span style="color:#6b5e50">Demandeur</span><br><b>${s(t.prenom_nom)}</b></div>
      </div>
      ${t.raison_sociale ? `<div style="font-size:11px"><span style="color:#6b5e50">Raison sociale:</span> <b>${t.raison_sociale}</b></div>` : ""}
      ${t.ninea ? `<div style="font-size:10px;font-family:monospace;color:#6b5e50">NINEA: ${t.ninea}</div>` : ""}
      <div style="margin-top:3px;display:flex;gap:3px;flex-wrap:wrap">
        ${t.parcelle_trouvee_cadastre ? '<span style="font-size:9px;padding:1px 5px;border-radius:99px;background:#dcfce7;color:#166534">Cadastre trouvé</span>' : ""}
        ${t.entreprise_trouvee_cme ? '<span style="font-size:9px;padding:1px 5px;border-radius:99px;background:#dcfce7;color:#166534">Entreprise CME</span>' : ""}
      </div>
    </div>
  `;
}

function buildPopupHtml(p: Record<string, any>): string {
  const teledac: Record<string, any>[] = Array.isArray(p.teledac) ? p.teledac : [];
  const parcLoc = [p.commune, p.departement, p.region].filter(Boolean).join(", ") || D;
  const nbRisque = teledac.filter((t) => t.flag_risque_fiscal).length;

  return `
    <div style="min-width:340px;max-width:420px;font-family:system-ui,sans-serif;font-size:12px;line-height:1.5">
      <!-- Header -->
      <div style="border-bottom:1px solid #e5e2dc;padding-bottom:6px;margin-bottom:6px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-family:monospace;font-size:13px;font-weight:700">${p.nicad}</span>
          <span style="font-size:11px;font-weight:600">${teledac.length} permis</span>
        </div>
        <div style="font-size:11px;color:#6b5e50;margin-top:2px">${parcLoc}</div>
      </div>

      <!-- KPIs -->
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-bottom:6px">
        <div style="background:#f9f7f3;border-radius:6px;padding:6px;text-align:center">
          <div style="font-size:10px;color:#6b5e50">Surface</div>
          <div style="font-size:14px;font-weight:700">${p.surface_parcelle_m2 ? n(p.surface_parcelle_m2) + " m²" : D}</div>
        </div>
        <div style="background:#f9f7f3;border-radius:6px;padding:6px;text-align:center">
          <div style="font-size:10px;color:#6b5e50">Permis</div>
          <div style="font-size:14px;font-weight:700">${teledac.length}</div>
        </div>
        <div style="background:#f9f7f3;border-radius:6px;padding:6px;text-align:center">
          <div style="font-size:10px;color:#6b5e50">Risque fiscal</div>
          <div style="font-size:14px;font-weight:700;${nbRisque > 0 ? "color:#991b1b" : ""}">${nbRisque}</div>
        </div>
      </div>

      ${p.titulaire ? `<div style="font-size:11px;margin-bottom:6px"><span style="color:#6b5e50">Titulaire:</span> <b>${p.titulaire}</b></div>` : ""}

      <!-- Permis TELEDAC -->
      <div style="border-top:1px solid #e5e2dc;padding-top:6px">
        <div style="font-weight:600;margin-bottom:4px;font-size:12px">Permis TELEDAC (${teledac.length})</div>
        ${teledac.length > 0
          ? teledac.map((t) => buildTeledacCardHtml(t)).join("")
          : '<div style="font-size:11px;color:#6b5e50">Aucun permis</div>'
        }
      </div>
    </div>
  `;
}

// ── FlyToSelected ───────────────────────────────────────────────────
function FlyToSelected({ geojson, selectedNicad }: { geojson: FeatureCollection; selectedNicad: string | null }) {
  const map = useMap();

  useEffect(() => {
    if (!selectedNicad) return;
    const feature = geojson.features.find((f) => f.properties?.nicad === selectedNicad);
    if (!feature) return;

    const tempLayer = L.geoJSON(feature);
    const bounds = tempLayer.getBounds();
    if (bounds.isValid()) {
      map.flyToBounds(bounds, { maxZoom: 18, padding: [40, 40], duration: 0.8 });
    }

    const timer = setTimeout(() => {
      map.eachLayer((layer) => {
        if (layer instanceof L.GeoJSON) {
          layer.eachLayer((sub: L.Layer) => {
            const geoLayer = sub as L.Layer & { feature?: Feature; openPopup: () => void };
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
export default function PermisLeafletMap({ parcelles, layerMode, selectedNicad }: PermisLeafletMapProps) {
  const geojson = useMemo<FeatureCollection>(() => {
    const features: Feature<Geometry>[] = [];
    for (const p of parcelles) {
      if (!p.geometry_geojson) continue;
      try {
        const geometry = JSON.parse(p.geometry_geojson);
        features.push({ type: "Feature", geometry, properties: { ...p } });
      } catch { /* skip invalid geojson */ }
    }
    return { type: "FeatureCollection", features };
  }, [parcelles]);

  function getStyle(feature: Feature | undefined): PathOptions {
    const props = feature?.properties ?? {};
    const teledac: TeledacInfo[] = props.teledac ?? [];
    let fillColor = "#6b7280";

    if (layerMode === "etat") {
      const etat = mainEtat(teledac);
      fillColor = ETAT_FILL[etat] ?? "#6b7280";
    } else if (layerMode === "risque") {
      fillColor = hasRisqueFiscal(teledac) ? "#991b1b" : "#166534";
    } else {
      fillColor = densiteColor(teledac.length);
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
    <MapContainer center={[14.6937, -17.4441]} zoom={12} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      />
      {geojson.features.length > 0 && (
        <GeoJSON key={key} data={geojson} style={getStyle} onEachFeature={onEachFeature} />
      )}
      <FlyToSelected geojson={geojson} selectedNicad={selectedNicad} />
    </MapContainer>
  );
}
