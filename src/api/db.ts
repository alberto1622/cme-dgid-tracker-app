import { and, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { alerts, auditLogs, dataSources, entities, parcelles, properties, reports } from "@/db/schema";

export async function getStatistics() {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      sci: sql<number>`count(*) filter (where ${entities.type} = 'SCI')::int`,
      promoteurs: sql<number>`count(*) filter (where ${entities.type} = 'Promoteur')::int`,
      agences: sql<number>`count(*) filter (where ${entities.type} = 'Agence')::int`,
      cmeOnly: sql<number>`count(*) filter (where ${entities.presentCME} = true and ${entities.presentANSD} = false)::int`,
      ansdOnly: sql<number>`count(*) filter (where ${entities.presentANSD} = true and ${entities.presentCME} = false)::int`,
      scraperNotCME: sql<number>`count(*) filter (where ${entities.presentScraper} = true and ${entities.presentCME} = false)::int`,
    })
    .from(entities);

  const [{ unresolvedAlerts }] = await db
    .select({ unresolvedAlerts: sql<number>`count(*)::int` })
    .from(alerts)
    .where(eq(alerts.resolved, false));

  return { ...row, unresolvedAlerts };
}

export async function getTypeDistribution() {
  return await db
    .select({
      type: entities.type,
      count: sql<number>`count(*)::int`,
    })
    .from(entities)
    .groupBy(entities.type)
    .orderBy(sql`count(*) desc`);
}

export async function getCentreFiscalDistribution() {
  return await db
    .select({
      centreFiscal: entities.centreFiscal,
      count: sql<number>`count(*)::int`,
    })
    .from(entities)
    .groupBy(entities.centreFiscal)
    .orderBy(sql`count(*) desc`);
}

export async function getDataSources() {
  return await db
    .select({
      id: dataSources.id,
      name: dataSources.name,
      status: dataSources.status,
      recordCount: dataSources.recordCount,
      lastImport: dataSources.lastImport,
    })
    .from(dataSources)
    .orderBy(dataSources.name);
}

export async function getAlerts(resolved: boolean, limit = 50) {
  return await db
    .select()
    .from(alerts)
    .where(eq(alerts.resolved, resolved))
    .orderBy(desc(alerts.createdAt))
    .limit(limit);
}

export async function resolveAlert(id: number, userId: number | null) {
  await db
    .update(alerts)
    .set({ resolved: true, resolvedBy: userId, resolvedAt: new Date() })
    .where(eq(alerts.id, id));
}

async function paginatedEntities(where: ReturnType<typeof eq> | ReturnType<typeof and>, limit: number, offset: number) {
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: entities.id,
        ninea: entities.ninea,
        type: entities.type,
        denomination: entities.denomination,
        centreFiscal: entities.centreFiscal,
        presentCME: entities.presentCME,
        presentANSD: entities.presentANSD,
        presentSIGTAS: entities.presentSIGTAS,
        presentSVLMOD: entities.presentSVLMOD,
        presentScraper: entities.presentScraper,
      })
      .from(entities)
      .where(where)
      .orderBy(entities.denomination)
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(entities)
      .where(where),
  ]);
  return { data: rows, total };
}

export function getCMENotANSD(limit: number, offset: number) {
  return paginatedEntities(
    and(eq(entities.presentCME, true), eq(entities.presentANSD, false))!,
    limit,
    offset,
  );
}

export function getANSDNotCME(limit: number, offset: number) {
  return paginatedEntities(
    and(eq(entities.presentANSD, true), eq(entities.presentCME, false))!,
    limit,
    offset,
  );
}

export function getScraperNotCME(limit: number, offset: number) {
  return paginatedEntities(
    and(eq(entities.presentScraper, true), eq(entities.presentCME, false))!,
    limit,
    offset,
  );
}

export type EntitiesFilters = {
  type?: string;
  search?: string;
  presentCME?: boolean;
  presentANSD?: boolean;
  presentScraper?: boolean;
  zone?: string;
  status?: string;
  centreFiscal?: string;
  limit?: number;
  offset?: number;
};

export async function getEntities(filters: EntitiesFilters) {
  const c: ReturnType<typeof eq>[] = [];

  if (filters.type) c.push(eq(entities.type, filters.type as never));
  if (filters.status) c.push(eq(entities.status, filters.status as never));
  if (filters.zone) c.push(eq(entities.zone, filters.zone));
  if (filters.centreFiscal) c.push(eq(entities.centreFiscal, filters.centreFiscal));
  if (filters.presentCME !== undefined) c.push(eq(entities.presentCME, filters.presentCME));
  if (filters.presentANSD !== undefined) c.push(eq(entities.presentANSD, filters.presentANSD));
  if (filters.presentScraper !== undefined) c.push(eq(entities.presentScraper, filters.presentScraper));
  if (filters.search) {
    const term = `%${filters.search}%`;
    c.push(
      sql`(${entities.denomination} ILIKE ${term} OR ${entities.ninea} ILIKE ${term} OR ${entities.adresse} ILIKE ${term})` as never,
    );
  }

  const where = c.length > 0 ? and(...c) : undefined;
  const limit = filters.limit ?? 20;
  const offset = filters.offset ?? 0;

  const [data, [{ total }]] = await Promise.all([
    db.select().from(entities).where(where).orderBy(entities.denomination).limit(limit).offset(offset),
    db.select({ total: sql<number>`count(*)::int` }).from(entities).where(where),
  ]);

  return { data, total };
}

export async function getEntityById(id: number) {
  const [row] = await db.select().from(entities).where(eq(entities.id, id)).limit(1);
  return row ?? null;
}

export async function getEntityFullDetails(id: number) {
  const entity = await getEntityById(id);
  if (!entity) return null;

  const [props, reps, logs] = await Promise.all([
    db.select().from(properties).where(eq(properties.entityId, id)).orderBy(desc(properties.createdAt)),
    db
      .select({ id: reports.id, type: reports.type, titre: reports.titre, createdAt: reports.createdAt })
      .from(reports)
      .where(eq(reports.entityId, id))
      .orderBy(desc(reports.createdAt)),
    db
      .select({ id: auditLogs.id, action: auditLogs.action, createdAt: auditLogs.createdAt })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(50),
  ]);

  return { ...entity, properties: props, reports: reps, auditLogs: logs };
}

export async function createReport(data: {
  entityId: number;
  type: "fiche_entite" | "analyse_fiscale" | "inventaire_biens" | "rapport_global";
  titre: string;
  contenu: unknown;
  generatedBy?: number | null;
}) {
  const [row] = await db
    .insert(reports)
    .values({
      entityId: data.entityId,
      type: data.type,
      titre: data.titre,
      contenu: data.contenu as never,
      generatedBy: data.generatedBy ?? null,
    })
    .returning({ id: reports.id });
  return row.id;
}

export async function getReports() {
  return await db
    .select({
      id: reports.id,
      entityId: reports.entityId,
      type: reports.type,
      titre: reports.titre,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .orderBy(desc(reports.createdAt))
    .limit(100);
}

export async function getReportById(id: number) {
  const [row] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
  return row ?? null;
}

export async function deleteReport(id: number) {
  await db.delete(reports).where(eq(reports.id, id));
}

export async function searchDoublons(query: string, searchBy: "denomination" | "ninea") {
  const term = `%${query}%`;
  const where = searchBy === "ninea"
    ? sql`${entities.ninea} ILIKE ${term}`
    : sql`${entities.denomination} ILIKE ${term}`;
  return await db
    .select({
      id: entities.id,
      denomination: entities.denomination,
      ninea: entities.ninea,
      type: entities.type,
      enseigne: entities.enseigne,
      sigle: entities.sigle,
      adresse: entities.adresse,
      localite: entities.localite,
      region: entities.region,
      departement: entities.departement,
      telephone: entities.telephone,
      telephoneMobile: entities.telephoneMobile,
      email: entities.email,
      formeJuridique: entities.formeJuridique,
      activite: entities.activite,
      secteurActivite: entities.secteurActivite,
      centreFiscal: entities.centreFiscal,
      regimeFiscal: entities.regimeFiscal,
      dateEnregistrement: entities.dateEnregistrement,
      capital: entities.capital,
      registreCommerce: entities.registreCommerce,
      presentCME: entities.presentCME,
      presentANSD: entities.presentANSD,
      presentSIGTAS: entities.presentSIGTAS,
      presentSVLMOD: entities.presentSVLMOD,
      presentScraper: entities.presentScraper,
      status: entities.status,
      zone: entities.zone,
      nombreBiens: entities.nombreBiens,
      nombreParcelles: entities.nombreParcelles,
      valeurTotaleBiens: entities.valeurTotaleBiens,
    })
    .from(entities)
    .where(where)
    .limit(50);
}

export type MapBounds = { north: number; south: number; east: number; west: number };

export type MapFilters = {
  entityType?: string;
  commune?: string;
  search?: string;
  ninea?: string;
  linked?: "all" | "linked" | "unlinked";
};

export async function getParcellesForMap(bounds?: MapBounds, limit = 5000, filters?: MapFilters) {
  const conditions: ReturnType<typeof sql>[] = [
    sql`${parcelles.centroidLat} IS NOT NULL AND ${parcelles.centroidLng} IS NOT NULL`,
  ];

  if (bounds) {
    conditions.push(
      sql`${parcelles.centroidLat}::numeric BETWEEN ${bounds.south} AND ${bounds.north}
          AND ${parcelles.centroidLng}::numeric BETWEEN ${bounds.west} AND ${bounds.east}`,
    );
  }

  if (filters?.entityType) {
    conditions.push(sql`${entities.type} = ${filters.entityType}`);
  }
  if (filters?.commune) {
    conditions.push(sql`${parcelles.commune} ILIKE ${filters.commune}`);
  }
  if (filters?.search) {
    const term = `%${filters.search}%`;
    conditions.push(
      sql`(${parcelles.nicad} ILIKE ${term} OR ${parcelles.proprietaire} ILIKE ${term} OR ${entities.denomination} ILIKE ${term})`,
    );
  }
  if (filters?.ninea) {
    const nineaTerm = `%${filters.ninea}%`;
    conditions.push(
      sql`(${parcelles.ninea} ILIKE ${nineaTerm} OR ${entities.ninea} ILIKE ${nineaTerm})`,
    );
  }
  if (filters?.linked === "linked") {
    conditions.push(sql`${parcelles.entityId} IS NOT NULL`);
  } else if (filters?.linked === "unlinked") {
    conditions.push(sql`${parcelles.entityId} IS NULL`);
  }

  const where = sql.join(conditions, sql` AND `);

  return await db
    .select({
      id: parcelles.id,
      nicad: parcelles.nicad,
      centroidLat: parcelles.centroidLat,
      centroidLng: parcelles.centroidLng,
      commune: parcelles.commune,
      quartier: parcelles.quartier,
      surface: parcelles.surface,
      proprietaire: parcelles.proprietaire,
      matchScore: parcelles.matchScore,
      geometry: parcelles.geometry,
      entityId: parcelles.entityId,
      entityType: entities.type,
      entityDenomination: entities.denomination,
      entityNinea: entities.ninea,
    })
    .from(parcelles)
    .leftJoin(entities, eq(parcelles.entityId, entities.id))
    .where(where)
    .limit(limit);
}

export async function getMapFilterOptions() {
  const [communes, types] = await Promise.all([
    db
      .selectDistinct({ commune: parcelles.commune })
      .from(parcelles)
      .where(sql`${parcelles.commune} IS NOT NULL AND ${parcelles.commune} != ''`)
      .orderBy(parcelles.commune),
    db
      .selectDistinct({ type: entities.type })
      .from(entities)
      .orderBy(entities.type),
  ]);
  return {
    communes: communes.map((r) => r.commune!),
    types: types.map((r) => r.type),
  };
}

export async function getMatchingStats() {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      linked: sql<number>`count(*) filter (where ${parcelles.entityId} is not null)::int`,
      unlinked: sql<number>`count(*) filter (where ${parcelles.entityId} is null)::int`,
    })
    .from(parcelles);
  return row;
}
