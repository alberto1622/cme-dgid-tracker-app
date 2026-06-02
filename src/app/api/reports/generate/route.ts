import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createReport, getEntityFullDetails } from "@/api/db";

export const dynamic = "force-dynamic";

const TYPES = ["fiche_entite", "analyse_fiscale", "inventaire_biens", "rapport_global"] as const;
type ReportType = (typeof TYPES)[number];

const TITRE_PREFIX: Record<ReportType, string> = {
  fiche_entite: "Fiche",
  analyse_fiscale: "Analyse fiscale",
  inventaire_biens: "Inventaire des biens",
  rapport_global: "Rapport global",
};

function buildFicheEntite(entity: NonNullable<Awaited<ReturnType<typeof getEntityFullDetails>>>) {
  return {
    identification: {
      id: entity.id,
      denomination: entity.denomination,
      enseigne: entity.enseigne,
      sigle: entity.sigle,
      ninea: entity.ninea,
      type: entity.type,
      status: entity.status,
      registreCommerce: entity.registreCommerce,
      formeJuridique: entity.formeJuridique,
      capital: entity.capital,
      dateEnregistrement: entity.dateEnregistrement,
    },
    contact: {
      telephone: entity.telephone,
      telephoneMobile: entity.telephoneMobile,
      email: entity.email,
    },
    localisation: {
      adresse: entity.adresse,
      localite: entity.localite,
      region: entity.region,
      departement: entity.departement,
      zone: entity.zone,
      latitude: entity.latitude,
      longitude: entity.longitude,
    },
    activite_fiscalite: {
      activite: entity.activite,
      secteurActivite: entity.secteurActivite,
      centreFiscal: entity.centreFiscal,
      regimeFiscal: entity.regimeFiscal,
    },
    patrimoine: {
      nombreBiens: entity.nombreBiens,
      nombreParcelles: entity.nombreParcelles,
      valeurTotaleBiens: entity.valeurTotaleBiens,
    },
    sources: {
      presentCME: entity.presentCME,
      presentANSD: entity.presentANSD,
      presentSIGTAS: entity.presentSIGTAS,
      presentSVLMOD: entity.presentSVLMOD,
      presentScraper: entity.presentScraper,
    },
    resume_biens: entity.properties.map((p) => ({
      reference: p.reference,
      typeBien: p.typeBien,
      designation: p.designation,
      commune: p.commune,
      etat: p.etat,
    })),
  };
}

function buildInventaireBiens(entity: NonNullable<Awaited<ReturnType<typeof getEntityFullDetails>>>) {
  return {
    entite: {
      id: entity.id,
      denomination: entity.denomination,
      ninea: entity.ninea,
      type: entity.type,
      adresse: entity.adresse,
      region: entity.region,
      departement: entity.departement,
    },
    statistiques: {
      nombreBiens: entity.properties.length,
      nombreParcelles: entity.nombreParcelles,
      valeurTotaleBiens: entity.valeurTotaleBiens,
      superficieTotale: entity.properties.reduce((sum, p) => {
        const v = p.superficie ? Number(p.superficie) : 0;
        return sum + (isNaN(v) ? 0 : v);
      }, 0),
      superficieBatieTotale: entity.properties.reduce((sum, p) => {
        const v = p.superficieBatie ? Number(p.superficieBatie) : 0;
        return sum + (isNaN(v) ? 0 : v);
      }, 0),
      valeurLocativeTotale: entity.properties.reduce((sum, p) => {
        const v = p.valeurLocative ? Number(p.valeurLocative) : 0;
        return sum + (isNaN(v) ? 0 : v);
      }, 0),
      valeurVenaleTotale: entity.properties.reduce((sum, p) => {
        const v = p.valeurVenale ? Number(p.valeurVenale) : 0;
        return sum + (isNaN(v) ? 0 : v);
      }, 0),
    },
    biens: entity.properties.map((p) => ({
      id: p.id,
      reference: p.reference,
      typeBien: p.typeBien,
      designation: p.designation,
      adresse: p.adresse,
      zone: p.zone,
      commune: p.commune,
      section: p.section,
      numeroParcelle: p.numeroParcelle,
      superficie: p.superficie,
      superficieBatie: p.superficieBatie,
      valeurLocative: p.valeurLocative,
      valeurVenale: p.valeurVenale,
      dateAcquisition: p.dateAcquisition,
      modeAcquisition: p.modeAcquisition,
      titreFoncier: p.titreFoncier,
      etat: p.etat,
      usage: p.usage,
      latitude: p.latitude,
      longitude: p.longitude,
      sourceData: p.sourceData,
    })),
  };
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const body = await req.json();
    const entityId = Number(body?.entityId);
    const type = body?.type as ReportType;

    if (!entityId || !TYPES.includes(type)) {
      return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
    }

    const entity = await getEntityFullDetails(entityId);
    if (!entity) return NextResponse.json({ error: "Entité introuvable" }, { status: 404 });

    // Resolve generatedBy: try numeric user id, fallback to null
    const rawId = session?.user?.id;
    const userId = rawId ? parseInt(rawId, 10) : null;
    const generatedById = userId && !isNaN(userId) ? userId : null;

    let contenu: Record<string, unknown>;
    if (type === "fiche_entite") {
      contenu = buildFicheEntite(entity);
    } else if (type === "inventaire_biens") {
      contenu = buildInventaireBiens(entity);
    } else {
      // analyse_fiscale, rapport_global — full entity + properties
      contenu = {
        ...buildFicheEntite(entity),
        inventaire: buildInventaireBiens(entity),
      };
    }

    contenu.generatedAt = new Date().toISOString();
    contenu.generatedBy = session?.user?.email ?? null;

    const titre = `${TITRE_PREFIX[type]} - ${entity.denomination}`;
    const id = await createReport({
      entityId,
      type,
      titre,
      contenu,
      generatedBy: generatedById,
    });

    return NextResponse.json({ id, titre });
  } catch (error) {
    console.error("[api/reports/generate]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
