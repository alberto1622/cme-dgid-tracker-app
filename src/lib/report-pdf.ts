"use client";

import type { jsPDF as JsPDFType } from "jspdf";
import type {
  CmeEntreprise,
  CmeParcelle,
  CmePermis,
  SigtasDetails,
  SvlDeclaration,
  PrematriceItem,
} from "@/types/cme";

// ── Helpers ──────────────────────────────────────────────────────────────────

const COLORS = {
  // Palette CME Insights — matches globals.css
  sidebar: [42, 33, 24] as [number, number, number],      // #2a2118 sidebar bg
  primary: [99, 79, 54] as [number, number, number],      // #634f36 --primary
  gold: [198, 165, 49] as [number, number, number],       // #c6a531 --secondary/gold
  headerBg: [237, 232, 224] as [number, number, number],  // #ede8e0 --muted
  rowAlt: [244, 244, 244] as [number, number, number],    // #f4f4f4 --background
  border: [217, 200, 159] as [number, number, number],    // #d9c89f --border
  text: [26, 21, 16] as [number, number, number],         // #1a1510 --foreground
  muted: [107, 94, 80] as [number, number, number],       // #6b5e50 --muted-foreground
  green: [22, 101, 52] as [number, number, number],       // #166534 --risk-low
  red: [153, 27, 27] as [number, number, number],         // #991b1b --risk-critical
};

// jsPDF helvetica doesn't support the narrow no-break space (U+202F) used by
// fr-FR as thousands separator — replace with regular ASCII space.
function fmtNum(n: number): string {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function fmt(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "boolean") return v ? "Oui" : "Non";
  if (typeof v === "number") return fmtNum(v);
  const s = String(v).trim();
  return s || "—";
}

function fmtDate(s: unknown): string {
  if (!s) return "—";
  try { return new Date(String(s)).toLocaleDateString("fr-FR"); } catch { return String(s); }
}

function fmtCurrency(v: unknown): string {
  if (v == null) return "—";
  const n = Number(v);
  if (isNaN(n)) return String(v);
  return fmtNum(n) + " FCFA";
}

// ── PDF builder ──────────────────────────────────────────────────────────────

export async function generateReportPdf(report: {
  titre: string;
  type: string;
  createdAt: string;
  contenu: Record<string, unknown>;
}): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" }) as JsPDFType;

  const W = 210;
  const MARGIN = 14;
  const CONTENT_W = W - MARGIN * 2;
  let y = 0;

  // ── Page header — CME Insights palette ──────────────────────────────────
  // Dark sidebar band
  doc.setFillColor(...COLORS.sidebar);
  doc.rect(0, 0, W, 22, "F");
  // Gold accent strip
  doc.setFillColor(...COLORS.gold);
  doc.rect(0, 22, W, 2, "F");

  // "C" logo box
  doc.setFillColor(...COLORS.gold);
  doc.roundedRect(MARGIN, 4, 13, 13, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.sidebar);
  doc.text("C", MARGIN + 4.2, 13.5);

  // App name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("CME Insights", MARGIN + 16, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(235, 233, 214); // sidebar-foreground at 50%
  doc.text("DGID · RNIP · NICAD", MARGIN + 16, 17);

  // Report type label — right side
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.gold);
  doc.text("Rapport de gestion", W - MARGIN, 11, { align: "right" });
  doc.setFontSize(7);
  doc.setTextColor(235, 233, 214);
  doc.text(`Généré le ${fmtDate(report.createdAt)}`, W - MARGIN, 17, { align: "right" });

  // Title bar below the gold strip
  doc.setFillColor(...COLORS.headerBg);
  doc.rect(0, 24, W, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.primary);
  doc.text(report.titre, MARGIN, 31);

  y = 40;

  // ── Section helper ───────────────────────────────────────────────────────
  function checkPage(needed = 10) {
    if (y + needed > 280) {
      doc.addPage();
      y = 14;
    }
  }

  function sectionTitle(title: string) {
    checkPage(14);
    doc.setFillColor(...COLORS.headerBg);
    doc.rect(MARGIN, y, CONTENT_W, 7, "F");
    // Gold left accent strip (mirrors sidebar active nav item)
    doc.setFillColor(...COLORS.gold);
    doc.rect(MARGIN, y, 2.5, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.primary);
    doc.text(title.toUpperCase(), MARGIN + 6, y + 4.8);
    y += 9;
  }

  function kvRow(label: string, value: string, alt = false) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(value, CONTENT_W - 57) as string[];
    const lineH = 4.5;
    const rowH = Math.max(6.5, lines.length * lineH + 2);
    checkPage(rowH);
    if (alt) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, rowH, "F"); }
    doc.setTextColor(...COLORS.muted);
    doc.text(label, MARGIN + 2, y + 4.2);
    doc.setTextColor(...COLORS.text);
    lines.forEach((line, li) => {
      doc.text(line, MARGIN + 55, y + 4.2 + li * lineH);
    });
    y += rowH;
  }

  function kv2Grid(pairs: [string, string][]) {
    const colW = CONTENT_W / 2;
    for (let i = 0; i < pairs.length; i += 2) {
      checkPage(7);
      const alt = Math.floor(i / 2) % 2 === 1;
      if (alt) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
      for (let c = 0; c < 2 && i + c < pairs.length; c++) {
        const [lbl, val] = pairs[i + c];
        const x = MARGIN + c * colW;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.muted);
        doc.text(lbl, x + 2, y + 4.2);
        doc.setTextColor(...COLORS.text);
        doc.text(val, x + colW / 2, y + 4.2, { maxWidth: colW / 2 - 2 });
      }
      y += 6.5;
    }
  }

  const c = report.contenu;

  // ── FICHE ENTITE ─────────────────────────────────────────────────────────
  if (report.type === "fiche_entite" || report.type === "analyse_fiscale" || report.type === "rapport_global") {
    const id = (c.identification ?? {}) as Record<string, unknown>;
    const contact = (c.contact ?? {}) as Record<string, unknown>;
    const loc = (c.localisation ?? {}) as Record<string, unknown>;
    const act = (c.activite_fiscalite ?? {}) as Record<string, unknown>;
    const pat = (c.patrimoine ?? {}) as Record<string, unknown>;
    const src = (c.sources ?? {}) as Record<string, unknown>;
    const biens = Array.isArray(c.resume_biens) ? c.resume_biens as Record<string, unknown>[] : [];

    sectionTitle("Identification");
    kvRow("Dénomination", fmt(id.denomination), false);
    kvRow("NINEA", fmt(id.ninea), true);
    kvRow("Type", fmt(id.type), false);
    kvRow("Statut", fmt(id.status), true);
    kvRow("Forme juridique", fmt(id.formeJuridique), false);
    kvRow("Capital", fmt(id.capital), true);
    kvRow("Registre Commerce", fmt(id.registreCommerce), false);
    kvRow("Date enregistrement", fmtDate(id.dateEnregistrement), true);
    y += 3;

    sectionTitle("Contact");
    kvRow("Téléphone", fmt(contact.telephone), false);
    kvRow("Mobile", fmt(contact.telephoneMobile), true);
    kvRow("Email", fmt(contact.email), false);
    y += 3;

    sectionTitle("Localisation");
    kvRow("Adresse", fmt(loc.adresse), false);
    kvRow("Localité", fmt(loc.localite), true);
    kvRow("Région", fmt(loc.region), false);
    kvRow("Département", fmt(loc.departement), true);
    kvRow("Zone", fmt(loc.zone), false);
    y += 3;

    sectionTitle("Activité & Fiscalité");
    kvRow("Activité", fmt(act.activite), false);
    kvRow("Secteur", fmt(act.secteurActivite), true);
    kvRow("Centre fiscal", fmt(act.centreFiscal), false);
    kvRow("Régime fiscal", fmt(act.regimeFiscal), true);
    y += 3;

    sectionTitle("Patrimoine");
    kv2Grid([
      ["Nb biens", fmt(pat.nombreBiens)],
      ["Nb parcelles", fmt(pat.nombreParcelles)],
      ["Valeur totale", fmtCurrency(pat.valeurTotaleBiens)],
      ["", ""],
    ]);
    y += 3;

    sectionTitle("Présence dans les sources");
    const srcPairs: [string, string][] = [
      ["ANSD", fmt(src.presentANSD)],
      ["SIGTAS", fmt(src.presentSIGTAS)],
      ["SVLMOD", fmt(src.presentSVLMOD)],
    ];
    kv2Grid(srcPairs);
    y += 3;

    if (biens.length > 0) {
      sectionTitle(`Biens immobiliers (${biens.length})`);
      // Table headers
      checkPage(8);
      const cols = [
        { label: "Référence", x: MARGIN, w: 32 },
        { label: "Type", x: MARGIN + 32, w: 28 },
        { label: "Désignation", x: MARGIN + 60, w: 60 },
        { label: "Commune", x: MARGIN + 120, w: 38 },
        { label: "État", x: MARGIN + 158, w: 24 },
      ];
      doc.setFillColor(...COLORS.sidebar);
      doc.rect(MARGIN, y, CONTENT_W, 6.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.gold);
      cols.forEach((col) => doc.text(col.label, col.x + 1.5, y + 4.4));
      y += 6.5;

      biens.forEach((b, i) => {
        checkPage(7);
        if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(...COLORS.text);
        doc.text(fmt(b.reference), cols[0].x + 1.5, y + 4.2, { maxWidth: cols[0].w - 2 });
        doc.text(fmt(b.typeBien), cols[1].x + 1.5, y + 4.2, { maxWidth: cols[1].w - 2 });
        doc.text(fmt(b.designation), cols[2].x + 1.5, y + 4.2, { maxWidth: cols[2].w - 2 });
        doc.text(fmt(b.commune), cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
        doc.text(fmt(b.etat), cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
        y += 6.5;
      });
    }
  }

  // ── INVENTAIRE BIENS ─────────────────────────────────────────────────────
  if (report.type === "inventaire_biens" || report.type === "rapport_global") {
    const inv = report.type === "rapport_global"
      ? (c.inventaire ?? {}) as Record<string, unknown>
      : c;
    const stats = (inv.statistiques ?? {}) as Record<string, unknown>;
    const biens = Array.isArray(inv.biens) ? inv.biens as Record<string, unknown>[] : [];

    sectionTitle("Statistiques patrimoniales");
    kv2Grid([
      ["Nb biens", fmt(stats.nombreBiens)],
      ["Nb parcelles", fmt(stats.nombreParcelles)],
      ["Surface totale (m²)", fmt(stats.superficieTotale)],
      ["Surface bâtie (m²)", fmt(stats.superficieBatieTotale)],
      ["VL totale", fmtCurrency(stats.valeurLocativeTotale)],
      ["VV totale", fmtCurrency(stats.valeurVenaleTotale)],
    ]);
    y += 3;

    if (biens.length > 0) {
      sectionTitle(`Détail des biens (${biens.length})`);
      const cols = [
        { label: "Référence", x: MARGIN, w: 28 },
        { label: "Type", x: MARGIN + 28, w: 24 },
        { label: "Adresse", x: MARGIN + 52, w: 50 },
        { label: "Superficie", x: MARGIN + 102, w: 22 },
        { label: "VL (FCFA)", x: MARGIN + 124, w: 30 },
        { label: "État", x: MARGIN + 154, w: 28 },
      ];
      checkPage(8);
      doc.setFillColor(...COLORS.sidebar);
      doc.rect(MARGIN, y, CONTENT_W, 6.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.gold);
      cols.forEach((col) => doc.text(col.label, col.x + 1.5, y + 4.4));
      y += 6.5;

      biens.forEach((b, i) => {
        checkPage(7);
        if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...COLORS.text);
        doc.text(fmt(b.reference), cols[0].x + 1.5, y + 4.2, { maxWidth: cols[0].w - 2 });
        doc.text(fmt(b.typeBien), cols[1].x + 1.5, y + 4.2, { maxWidth: cols[1].w - 2 });
        doc.text(fmt(b.adresse), cols[2].x + 1.5, y + 4.2, { maxWidth: cols[2].w - 2 });
        doc.text(b.superficie ? String(b.superficie) : "—", cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
        doc.text(b.valeurLocative ? fmtNum(Number(b.valeurLocative)) : "—", cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
        doc.text(fmt(b.etat), cols[5].x + 1.5, y + 4.2, { maxWidth: cols[5].w - 2 });
        y += 6.5;
      });
    }
  }

  // ── Footer on each page ──────────────────────────────────────────────────
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Page ${p} / ${totalPages}`, W / 2, 292, { align: "center" });
    doc.text("DGID — Document confidentiel", MARGIN, 292);
  }

  const filename = `${report.titre.replace(/[^a-zA-Z0-9À-ɏ _-]/g, "").trim()}.pdf`;
  doc.save(filename);
}

// ── CME Enterprise PDF ────────────────────────────────────────────────────────

export async function generateEntrepriseReportPdf(
  entreprise: CmeEntreprise,
  parcelles: CmeParcelle[],
  permis: CmePermis[],
  sigtasDetails: SigtasDetails | null,
  svlDetails: SvlDeclaration[],
  prematriceDetails: PrematriceItem[],
): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" }) as JsPDFType;

  const W = 210;
  const MARGIN = 14;
  const CONTENT_W = W - MARGIN * 2;
  let y = 0;

  // ── Page header — CME Insights palette ──────────────────────────────────
  doc.setFillColor(...COLORS.sidebar);
  doc.rect(0, 0, W, 22, "F");
  doc.setFillColor(...COLORS.gold);
  doc.rect(0, 22, W, 2, "F");

  // "C" logo box
  doc.setFillColor(...COLORS.gold);
  doc.roundedRect(MARGIN, 4, 13, 13, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.sidebar);
  doc.text("C", MARGIN + 4.2, 13.5);

  // App name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("CME Insights", MARGIN + 16, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(235, 233, 214);
  doc.text("DGID · RNIP · NICAD", MARGIN + 16, 17);

  // Report label — right
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.gold);
  doc.text("Fiche Entreprise CME", W - MARGIN, 11, { align: "right" });
  doc.setFontSize(7);
  doc.setTextColor(235, 233, 214);
  doc.text(`Généré le ${new Date().toLocaleDateString("fr-FR")}`, W - MARGIN, 17, { align: "right" });

  // Title bar
  doc.setFillColor(...COLORS.headerBg);
  doc.rect(0, 24, W, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.primary);
  doc.text(entreprise.raison_sociale, MARGIN, 31);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text(entreprise.numero_ninea, W - MARGIN, 31, { align: "right" });

  y = 40;

  // ── Helpers (local copies since we're in a new function scope) ───────────
  function checkPage(needed = 10) {
    if (y + needed > 280) { doc.addPage(); y = 14; }
  }

  function sectionTitle(title: string) {
    checkPage(14);
    doc.setFillColor(...COLORS.headerBg);
    doc.rect(MARGIN, y, CONTENT_W, 7, "F");
    // Gold left accent strip
    doc.setFillColor(...COLORS.gold);
    doc.rect(MARGIN, y, 2.5, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.primary);
    doc.text(title.toUpperCase(), MARGIN + 6, y + 4.8);
    y += 9;
  }

  function kvRow(label: string, value: string, alt = false) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(value, CONTENT_W - 57) as string[];
    const lineH = 4.5;
    const rowH = Math.max(6.5, lines.length * lineH + 2);
    checkPage(rowH);
    if (alt) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, rowH, "F"); }
    doc.setTextColor(...COLORS.muted);
    doc.text(label, MARGIN + 2, y + 4.2);
    doc.setTextColor(...COLORS.text);
    lines.forEach((line, li) => {
      doc.text(line, MARGIN + 55, y + 4.2 + li * lineH);
    });
    y += rowH;
  }

  function tableHeader(cols: { label: string; x: number; w: number }[]) {
    checkPage(8);
    // Dark sidebar color with gold text — matches app table headers
    doc.setFillColor(...COLORS.sidebar);
    doc.rect(MARGIN, y, CONTENT_W, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.gold);
    cols.forEach((col) => doc.text(col.label, col.x + 1.5, y + 4.4));
    y += 6.5;
  }

  // ── Identification ───────────────────────────────────────────────────────
  sectionTitle("Identification");
  kvRow("Raison sociale", fmt(entreprise.raison_sociale), false);
  kvRow("NINEA", fmt(entreprise.numero_ninea), true);
  kvRow("Régime juridique", fmt(entreprise.libelle_regime_juridique), false);
  kvRow("Capital social", fmtCurrency(entreprise.capital), true);
  kvRow("Tranche capital", fmt(entreprise.tranche_capital), false);
  kvRow("Date création", fmtDate(entreprise.date_creation_entreprise), true);
  kvRow("Ancienneté", entreprise.anciennete_entreprise_annees != null ? `${entreprise.anciennete_entreprise_annees} ans` : "—", false);
  y += 3;

  // ── Localisation ────────────────────────────────────────────────────────
  sectionTitle("Localisation");
  kvRow("Région", fmt(entreprise.libelle_region), false);
  kvRow("Commune", fmt(entreprise.libelle_commune), true);
  kvRow("Localité", fmt(entreprise.libelle_localite), false);
  kvRow("Adresse ANSD", fmt(entreprise.adresse_ansd), true);
  y += 3;

  // ── Contact dirigeant ───────────────────────────────────────────────────
  if (entreprise.nom || entreprise.telephone || entreprise.email_ansd) {
    sectionTitle("Contact dirigeant");
    kvRow("Nom / Prénom", [entreprise.nom, entreprise.prenom].filter(Boolean).join(" ") || "—", false);
    kvRow("Téléphone", fmt(entreprise.telephone), true);
    kvRow("Email", fmt(entreprise.email_ansd), false);
    y += 3;
  }

  // ── Activité & Fiscalité ─────────────────────────────────────────────────
  sectionTitle("Activité & Fiscalité");
  kvRow("Activité principale", fmt(entreprise.libelle_activite_principale), false);
  kvRow("Macrosecteur", fmt(entreprise.libelle_macrosecteur), true);
  kvRow("Centre fiscal", fmt(entreprise.libelle_centre_fiscal), false);
  kvRow("Régime imposition", fmt(entreprise.libelle_regime_imposition), true);
  kvRow("Statut fiscal", fmt(entreprise.statut_fiscal), false);
  y += 3;

  // ── Présence sources ─────────────────────────────────────────────────────
  sectionTitle("Présence dans les sources");
  kvRow("SIGTAS", entreprise.present_sigtas ? "Oui" : "Non", false);
  kvRow("SVL", entreprise.present_svl ? "Oui" : "Non", true);
  kvRow("Prématrice", entreprise.present_prematrice ? "Oui" : "Non", false);
  kvRow("Parcelles cadastrales", entreprise.a_parcelles ? "Oui" : "Non", true);
  y += 3;

  // ── Alertes ──────────────────────────────────────────────────────────────
  const alertes: string[] = [];
  if (entreprise.alerte_absent_fiscal) alertes.push("Absente du registre fiscal");
  if (entreprise.alerte_incoherence_adresse) alertes.push("Incohérence adresse déclarée / cadastre");
  if (entreprise.alerte_parcelle_sans_declaration) alertes.push("Parcelle détenue sans déclaration");
  if (alertes.length > 0) {
    sectionTitle(`Alertes (${alertes.length})`);
    alertes.forEach((a, i) => kvRow("⚠", a, i % 2 === 1));
    y += 3;
  }

  // ── Parcelles NICAD ───────────────────────────────────────────────────────
  if (parcelles.length > 0) {
    sectionTitle(`Parcelles NICAD (${parcelles.length})`);
    const cols = [
      { label: "NICAD",       x: MARGIN,       w: 42 },
      { label: "Commune",     x: MARGIN + 42,  w: 30 },
      { label: "Type",        x: MARGIN + 72,  w: 22 },
      { label: "Surface m²",  x: MARGIN + 94,  w: 26 },
      { label: "VL retenue",  x: MARGIN + 120, w: 35 },
      { label: "Loc.",        x: MARGIN + 155, w: 15 },
      { label: "Compl.",      x: MARGIN + 170, w: 12 },
    ];
    tableHeader(cols);

    parcelles.forEach((p, i) => {
      const locataires = Array.isArray(p.locataires) ? p.locataires : [];
      // ── main row ──
      checkPage(14);
      if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.text);
      doc.text(fmt(p.nicad), cols[0].x + 1.5, y + 4.2, { maxWidth: cols[0].w - 2 });
      doc.text(fmt(p.commune), cols[1].x + 1.5, y + 4.2, { maxWidth: cols[1].w - 2 });
      doc.text(fmt(p.type_parcelle), cols[2].x + 1.5, y + 4.2, { maxWidth: cols[2].w - 2 });
      doc.text(p.surface_parcelle_m2 != null ? fmtNum(p.surface_parcelle_m2) : "—", cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
      doc.text(p.valeur_locative_retenue_fcfa != null ? fmtNum(p.valeur_locative_retenue_fcfa) : p.valeur_locative_fcfa != null ? fmtNum(p.valeur_locative_fcfa) : "—", cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
      doc.text(p.nb_locataires != null ? String(p.nb_locataires) : "—", cols[5].x + 1.5, y + 4.2);
      doc.text(p.score_completude_parcelle != null ? String(p.score_completude_parcelle) : "—", cols[6].x + 1.5, y + 4.2);
      y += 6.5;

      // ── propriétaire sub-row ──
      const propDetails: string[] = [];
      if (p.titulaire) propDetails.push(`Titulaire: ${p.titulaire}`);
      if (p.occupant) propDetails.push(`Occupant: ${p.occupant}`);
      if (p.raison_sociale_proprietaire) propDetails.push(`Propr: ${p.raison_sociale_proprietaire}`);
      if (p.ninea_proprietaire) propDetails.push(`NINEA: ${p.ninea_proprietaire}`);
      if (p.cni_proprietaire) propDetails.push(`CNI: ${p.cni_proprietaire}`);
      if (p.activite_proprietaire) propDetails.push(`Activité: ${p.activite_proprietaire}`);
      if (p.est_copropriete) propDetails.push(`Copropriété (${p.nombre_lots_copropriete ?? "?"} lots)`);
      if (p.total_loyers_fcfa != null) propDetails.push(`Loyers tot: ${fmtNum(p.total_loyers_fcfa)} F`);
      if (p.region) propDetails.push(`Région: ${p.region}`);
      if (p.quartier) propDetails.push(`Quartier: ${p.quartier}`);
      if (propDetails.length > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        const lines = doc.splitTextToSize(propDetails.join("   ·   "), CONTENT_W - 4) as string[];
        const lineH = 3.2;
        const subH = lines.length * lineH + 2;
        checkPage(subH);
        doc.setFillColor(...COLORS.headerBg);
        doc.rect(MARGIN, y, CONTENT_W, subH, "F");
        doc.setTextColor(...COLORS.muted);
        lines.forEach((line, li) => doc.text(line, MARGIN + 2, y + 2.5 + li * lineH));
        y += subH;
      }

      // ── locataires sub-rows ──
      if (locataires.length > 0) {
        const locCols = [
          { label: "Locataire",  x: MARGIN + 4,  w: 55 },
          { label: "Type",       x: MARGIN + 59, w: 28 },
          { label: "Activité",   x: MARGIN + 87, w: 48 },
          { label: "Loyer ann.", x: MARGIN + 135, w: 30 },
          { label: "Pièces",    x: MARGIN + 165, w: 17 },
        ];
        checkPage(8);
        doc.setFillColor(...COLORS.primary);
        doc.rect(MARGIN + 2, y, CONTENT_W - 2, 5.5, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...COLORS.gold);
        locCols.forEach((c) => doc.text(c.label, c.x + 1, y + 3.8));
        y += 5.5;

        locataires.forEach((loc, li) => {
          checkPage(6);
          if (li % 2 === 0) { doc.setFillColor(250, 248, 244); doc.rect(MARGIN + 2, y, CONTENT_W - 2, 5.5, "F"); }
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.5);
          doc.setTextColor(...COLORS.text);
          doc.text(fmt(loc.nom_complet_locataire), locCols[0].x + 1, y + 3.8, { maxWidth: locCols[0].w - 2 });
          doc.text(fmt(loc.type_occupant), locCols[1].x + 1, y + 3.8, { maxWidth: locCols[1].w - 2 });
          doc.text(fmt(loc.activite_economique_locataire), locCols[2].x + 1, y + 3.8, { maxWidth: locCols[2].w - 2 });
          doc.text(loc.loyer_annuel_locataire_fcfa != null ? fmtNum(loc.loyer_annuel_locataire_fcfa) + " F" : "—", locCols[3].x + 1, y + 3.8, { maxWidth: locCols[3].w - 2 });
          doc.text(loc.nombre_pieces_locataire != null ? String(loc.nombre_pieces_locataire) : "—", locCols[4].x + 1, y + 3.8);
          y += 5.5;
        });
        y += 2;
      }
    });
    y += 3;
  }

  // ── Permis de construire ─────────────────────────────────────────────────
  if (permis.length > 0) {
    sectionTitle(`Permis de construire (${permis.length})`);
    const cols = [
      { label: "N° dossier", x: MARGIN, w: 40 },
      { label: "Commune", x: MARGIN + 40, w: 36 },
      { label: "Type travaux", x: MARGIN + 76, w: 36 },
      { label: "Usage", x: MARGIN + 112, w: 30 },
      { label: "Surface (m²)", x: MARGIN + 142, w: 26 },
      { label: "État", x: MARGIN + 168, w: 24 },
    ];
    tableHeader(cols);
    permis.forEach((pm, i) => {
      checkPage(7);
      if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(pm.flag_risque_fiscal ? COLORS.red[0] : COLORS.text[0], pm.flag_risque_fiscal ? COLORS.red[1] : COLORS.text[1], pm.flag_risque_fiscal ? COLORS.red[2] : COLORS.text[2]);
      doc.text(fmt(pm.numero_dossier), cols[0].x + 1.5, y + 4.2, { maxWidth: cols[0].w - 2 });
      doc.setTextColor(...COLORS.text);
      doc.text(fmt(pm.commune), cols[1].x + 1.5, y + 4.2, { maxWidth: cols[1].w - 2 });
      doc.text(fmt(pm.type_travaux_simplifie), cols[2].x + 1.5, y + 4.2, { maxWidth: cols[2].w - 2 });
      doc.text(fmt(pm.usage_simplifie), cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
      doc.text(pm.superficie_batie_m2 != null ? fmtNum(pm.superficie_batie_m2) : "—", cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
      doc.text(pm.flag_risque_fiscal ? "⚠ Risque" : fmt(pm.etat_simplifie), cols[5].x + 1.5, y + 4.2, { maxWidth: cols[5].w - 2 });
      y += 6.5;
    });
    y += 3;
  }

  // ── SIGTAS ────────────────────────────────────────────────────────────────
  if (sigtasDetails) {
    sectionTitle("Données SIGTAS");
    kvRow("Centre fiscal", fmt(sigtasDetails.libelle_centre), false);
    kvRow("Dénomination", fmt(sigtasDetails.denomination), true);
    kvRow("Activité", fmt(sigtasDetails.activite), false);
    kvRow("Catégorie activité", fmt(sigtasDetails.categorie_activite), true);
    kvRow("Forme juridique", fmt(sigtasDetails.forme_juridique), false);
    kvRow("Téléphone", fmt(sigtasDetails.telephone_principal), true);
    kvRow("Email", fmt(sigtasDetails.email), false);
    kvRow("Adresse", fmt(sigtasDetails.adresse), true);
    y += 3;
  }

  // ── SVL Déclarations ─────────────────────────────────────────────────────
  if (svlDetails.length > 0) {
    sectionTitle(`Déclarations SVL (${svlDetails.length})`);
    const cols = [
      { label: "Année", x: MARGIN, w: 20 },
      { label: "Trim.", x: MARGIN + 20, w: 16 },
      { label: "Effectif", x: MARGIN + 36, w: 22 },
      { label: "Salaires SN (FCFA)", x: MARGIN + 58, w: 42 },
      { label: "Salaires ETR (FCFA)", x: MARGIN + 100, w: 42 },
      { label: "Montant annuel", x: MARGIN + 142, w: 40 },
    ];
    tableHeader(cols);
    svlDetails.forEach((sv, i) => {
      // ── main row ──
      checkPage(14);
      if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.text);
      doc.text(sv.annee != null ? String(sv.annee) : "—", cols[0].x + 1.5, y + 4.2);
      doc.text(sv.trimestre_desc ?? (sv.trimestre != null ? String(sv.trimestre) : "—"), cols[1].x + 1.5, y + 4.2, { maxWidth: cols[1].w - 2 });
      doc.text(sv.effectif_total != null ? fmtNum(sv.effectif_total) : "—", cols[2].x + 1.5, y + 4.2, { maxWidth: cols[2].w - 2 });
      doc.text(sv.salaire_total_senegalais_fcfa != null ? fmtNum(sv.salaire_total_senegalais_fcfa) : "—", cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
      doc.text(sv.salaire_total_etrangers_fcfa != null ? fmtNum(sv.salaire_total_etrangers_fcfa) : "—", cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
      doc.text(sv.montant_annuel_fcfa != null ? fmtNum(sv.montant_annuel_fcfa) : "—", cols[5].x + 1.5, y + 4.2, { maxWidth: cols[5].w - 2 });
      y += 6.5;
      // ── detail sub-row ──
      const details: string[] = [];
      if (sv.nom_complet) details.push(`Nom: ${sv.nom_complet}`);
      if (sv.centre_desc) details.push(`Centre: ${sv.centre_desc}`);
      if (sv.adresse) details.push(`Adr: ${sv.adresse}`);
      if (sv.nicad_immeuble) details.push(`NICAD: ${sv.nicad_immeuble}`);
      if (sv.adresse_immeuble) details.push(`Adr. imm: ${sv.adresse_immeuble}`);
      if (sv.usage_desc) details.push(`Usage: ${sv.usage_desc}`);
      if (sv.montant_habitation_fcfa != null) details.push(`Mont. hab: ${fmtNum(sv.montant_habitation_fcfa)} FCFA`);
      if (sv.ninea_proprietaire) details.push(`NINEA propr: ${sv.ninea_proprietaire}`);
      if (sv.denomination_proprietaire) details.push(`Propr: ${sv.denomination_proprietaire}`);
      if (sv.quartier_proprietaire) details.push(`Quartier propr: ${sv.quartier_proprietaire}`);
      if (sv.adresse_proprietaire) details.push(`Adr. propr: ${sv.adresse_proprietaire}`);
      if (sv.date_enregistrement) details.push(`Enreg: ${sv.date_enregistrement}${sv.heure_enregistrement ? ` ${sv.heure_enregistrement}` : ""}`);
      if (details.length > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        const detailText = details.join("   ·   ");
        const lines = doc.splitTextToSize(detailText, CONTENT_W - 4) as string[];
        const lineH = 3.2;
        const subH = lines.length * lineH + 2;
        checkPage(subH);
        doc.setFillColor(...COLORS.headerBg);
        doc.rect(MARGIN, y, CONTENT_W, subH, "F");
        doc.setTextColor(...COLORS.muted);
        lines.forEach((line, li) => {
          doc.text(line, MARGIN + 2, y + 2.5 + li * lineH);
        });
        y += subH;
      }
    });
    y += 3;
  }

  // ── Prématrice ────────────────────────────────────────────────────────────
  if (prematriceDetails.length > 0) {
    sectionTitle(`Biens prématrice (${prematriceDetails.length})`);
    const cols = [
      { label: "NICAD",       x: MARGIN,       w: 42 },
      { label: "Imp.",        x: MARGIN + 42,  w: 14 },
      { label: "Émis.",       x: MARGIN + 56,  w: 14 },
      { label: "VL (FCFA)",   x: MARGIN + 70,  w: 36 },
      { label: "Base impôt",  x: MARGIN + 106, w: 36 },
      { label: "Montant impôt", x: MARGIN + 142, w: 40 },
    ];
    tableHeader(cols);
    prematriceDetails.forEach((pm, i) => {
      checkPage(14);
      if (i % 2 === 1) { doc.setFillColor(...COLORS.rowAlt); doc.rect(MARGIN, y, CONTENT_W, 6.5, "F"); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.text);
      doc.text(fmt(pm.nicad), cols[0].x + 1.5, y + 4.2, { maxWidth: cols[0].w - 2 });
      doc.text(pm.annee_imposition != null ? String(pm.annee_imposition) : "—", cols[1].x + 1.5, y + 4.2);
      doc.text(pm.annee_emission != null ? String(pm.annee_emission) : "—", cols[2].x + 1.5, y + 4.2);
      doc.text(pm.valeur_locative_fcfa != null ? fmtNum(pm.valeur_locative_fcfa) : "—", cols[3].x + 1.5, y + 4.2, { maxWidth: cols[3].w - 2 });
      doc.text(pm.base_impot_fcfa != null ? fmtNum(pm.base_impot_fcfa) : "—", cols[4].x + 1.5, y + 4.2, { maxWidth: cols[4].w - 2 });
      doc.text(pm.montant_impot_fcfa != null ? fmtNum(pm.montant_impot_fcfa) : "—", cols[5].x + 1.5, y + 4.2, { maxWidth: cols[5].w - 2 });
      y += 6.5;
      // ── detail sub-row ──
      const details: string[] = [];
      if (pm.libelle_centre) details.push(`Centre: ${pm.libelle_centre}`);
      if (pm.libelle_localite) details.push(`Localité: ${pm.libelle_localite}`);
      if (pm.nom_complet_contribuable) details.push(`Contribuable: ${pm.nom_complet_contribuable}`);
      if (pm.profession) details.push(`Profession: ${pm.profession}`);
      if (pm.adresse_contribuable) details.push(`Adr: ${pm.adresse_contribuable}`);
      if (pm.libelle_rubrique) details.push(`Rubrique: ${pm.libelle_rubrique}`);
      if (details.length > 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        const detailText = details.join("   ·   ");
        const lines = doc.splitTextToSize(detailText, CONTENT_W - 4) as string[];
        const lineH = 3.2;
        const subH = lines.length * lineH + 2;
        checkPage(subH);
        doc.setFillColor(...COLORS.headerBg);
        doc.rect(MARGIN, y, CONTENT_W, subH, "F");
        doc.setTextColor(...COLORS.muted);
        lines.forEach((line, li) => {
          doc.text(line, MARGIN + 2, y + 2.5 + li * lineH);
        });
        y += subH;
      }
    });
    y += 3;
  }

  // ── Footer on each page ──────────────────────────────────────────────────
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Page ${p} / ${totalPages}`, W / 2, 292, { align: "center" });
    doc.text("DGID — Document confidentiel", MARGIN, 292);
  }

  const filename = `CME_${entreprise.numero_ninea}_${entreprise.raison_sociale.replace(/[^a-zA-Z0-9À-ɏ _-]/g, "").trim().slice(0, 40)}.pdf`;
  doc.save(filename);
}
