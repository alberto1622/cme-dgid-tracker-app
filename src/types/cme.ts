export interface CmeKpis {
  totalEntreprises: number;
  nbSigtas: number;
  nbSvl: number;
  nbPrematrice: number;
  nbScraping: number;
  nbAvecParcelles: number;
  totalParcelles: number;
  totalBiensPrematrice: number;
  scoreMoyenPresence: number;
}

export interface CmeEntreprise {
  // Identité
  numero_ninea: string;
  raison_sociale: string;
  sigle: string | null;
  libelle_regime_juridique: string | null;
  libelle_activite_principale: string | null;
  libelle_macrosecteur: string | null;
  capital: number | null;
  tranche_capital: string | null;

  // Localisation
  libelle_region: string | null;
  libelle_localite: string | null;
  libelle_commune: string | null;
  adresse_ansd: string | null;

  // Contact dirigeant
  nom: string | null;
  prenom: string | null;
  numero_cni: string | null;
  telephone: string | null;
  email_ansd: string | null;

  // Fiscal
  libelle_centre_fiscal: string | null;
  libelle_regime_imposition: string | null;
  statut_fiscal: string;
  categorie_risque: string;
  score_risque_fraude: number | null;

  // Historique
  date_creation_entreprise: string | null;
  anciennete_entreprise_annees: number | null;

  // SVL (Système de Versement Libératoire)
  nb_declarations_svl: number | null;
  nb_annees_svl: number | null;
  derniere_annee_svl: number | null;
  total_svl_fcfa: number | null;
  masse_salariale_svl: number | null;
  dernier_effectif_svl: number | null;

  // SIGTAS
  nb_enregistrements_sigtas: number | null;
  centre_fiscal_sigtas: string | null;
  type_contribuable_sigtas: string | null;
  forme_juridique_sigtas: string | null;
  categorie_activite_sigtas: string | null;

  // Patrimoine / Prématrice
  nb_biens_prematrice: number | null;
  base_imposable_total_fcfa: number | null;
  nb_parcelles_total: number;
  nb_parcelles: number | null;
  valeur_locative_totale_fcfa: number | null;
  communes_parcelles: string | null;

  // Scraping
  denomination_scrapee: string | null;
  type_acteur_scrape: string | null;
  source_scraper: string | null;
  url_profil: string | null;

  // Présence sources
  present_sigtas: boolean;
  present_svl: boolean;
  present_prematrice: boolean;
  trouve_scraping: boolean;
  a_parcelles: boolean;
  score_presence_sources: number | null;

  // Permis & alertes
  nb_permis_construire: number;
  a_permis_construire: boolean;
  presence_web: boolean;
  alerte_absent_fiscal: boolean;
  alerte_incoherence_adresse: boolean;
  alerte_parcelle_sans_declaration: boolean;

  // SIGTAS (détail source)
  sigtas_centre: string | null;
  sigtas_denomination: string | null;
  sigtas_activite: string | null;
  sigtas_categorie_activite: string | null;
  sigtas_forme_juridique: string | null;
  sigtas_forme_juridique_simplifiee: string | null;
  sigtas_telephone: string | null;
  sigtas_email: string | null;
  sigtas_adresse: string | null;

  // SVL (agrégé source)
  svl_nb_declarations: number | null;
  svl_nb_annees: number | null;
  svl_derniere_annee: number | null;
  svl_effectif_total: number | null;
  svl_masse_salariale: number | null;
  svl_total_fcfa: number | null;
  svl_nb_immeubles: number | null;

  // Prématrice (agrégé source)
  prem_nb_nicad: number | null;
  prem_nb_annees: number | null;
  prem_derniere_annee: number | null;
  prem_valeur_locative_totale: number | null;
  prem_base_imposable_totale: number | null;
  prem_montant_impot_total: number | null;

  // ANSD
  ansd_activite: string | null;
  ansd_macrosecteur: string | null;
  ansd_capital: number | null;
  ansd_adresse: string | null;
  ansd_telephone: string | null;
  ansd_email: string | null;

  // TELEDAC (agrégé)
  td_nb_permis: number | null;
  td_nb_accordes: number | null;
  td_nb_risque_fiscal: number | null;
  td_derniere_annee: number | null;
  td_total_surface_batie: number | null;

  // Acteur CME (agrégé via bridge)
  act_nb_acteurs: number | null;
  act_types: string | null;
  act_has_promoteur: boolean | null;
  act_has_sci: boolean | null;
  act_avg_completude: number | null;

  // Pagination
  total_count?: number;
}

export interface SigtasDetails {
  ninea: string;
  libelle_centre: string | null;
  denomination: string | null;
  activite: string | null;
  categorie_activite: string | null;
  forme_juridique: string | null;
  forme_juridique_simplifiee: string | null;
  telephone_principal: string | null;
  email: string | null;
  adresse: string | null;
}

export interface SvlDeclaration {
  ninea: string;
  annee: number | null;
  trimestre: number | null;
  trimestre_desc: string | null;
  effectif_total: number | null;
  salaire_total_senegalais_fcfa: number | null;
  salaire_total_etrangers_fcfa: number | null;
  montant_annuel_fcfa: number | null;
  montant_habitation_fcfa: number | null;
  nicad_immeuble: string | null;
  nom_complet: string | null;
  centre_desc: string | null;
  adresse: string | null;
  adresse_immeuble: string | null;
  usage_desc: string | null;
  ninea_proprietaire: string | null;
  denomination_proprietaire: string | null;
  quartier_proprietaire: string | null;
  adresse_proprietaire: string | null;
  date_enregistrement: string | null;
  heure_enregistrement: string | null;
}

export interface PrematriceItem {
  ninea: string;
  nicad: string | null;
  libelle_centre: string | null;
  libelle_localite: string | null;
  annee_imposition: number | null;
  annee_emission: number | null;
  nom_complet_contribuable: string | null;
  profession: string | null;
  adresse_contribuable: string | null;
  valeur_locative_fcfa: number | null;
  base_impot_fcfa: number | null;
  montant_impot_fcfa: number | null;
  libelle_rubrique: string | null;
}

export interface Locataire {
  id_locataire: string | null;
  nom_complet_locataire: string | null;
  type_occupant: string | null;
  loyer_annuel_locataire_fcfa: number | null;
  nombre_pieces_locataire: number | null;
  activite_economique_locataire: string | null;
  type_bien: string | null;
  usage: string | null;
  date_signature_contrat: string | null;
  type_contrat: string | null;
}

export interface CmeParcelle {
  nicad: string;
  commune: string;
  region: string | null;
  quartier: string | null;
  surface_parcelle_m2: number | null;
  valeur_locative_fcfa: number | null;
  valeur_locative_retenue_fcfa: number | null;
  type_parcelle: string | null;
  statut_fiscal: string;
  categorie_risque: string;
  score_risque_fraude: number | null;
  titulaire: string | null;
  occupant: string | null;
  cni_proprietaire: string | null;
  ninea_proprietaire: string | null;
  raison_sociale_proprietaire: string | null;
  activite_proprietaire: string | null;
  nb_biens: number | null;
  nb_locataires: number | null;
  total_loyers_fcfa: number | null;
  est_copropriete: boolean | null;
  nombre_lots_copropriete: number | null;
  a_matrice: boolean | null;
  a_ninea_proprietaire: boolean | null;
  score_completude_parcelle: number | null;
  geometry_geojson: string | null;
  locataires: Locataire[];
}

export interface CmePermis {
  numero_dossier: string;
  date_dossier: string;
  annee_dossier: number | null;
  ninea: string;
  raison_sociale: string;
  commune: string;
  type_travaux_simplifie: string;
  usage_simplifie: string;
  nombre_niveaux: number | null;
  superficie_batie_m2: number | null;
  etat_simplifie: string;
  flag_risque_fiscal: boolean;
}

export interface CmeRegionData {
  region: string;
  total: number;
  sigtas: number;
  svl: number;
  prematrice: number;
  parcelles: number;
}

export interface SourceCoverage {
  source: string;
  total: number;
  present: number;
}

export interface ScoreDistribution {
  bucket: string;
  count: number;
}

export interface HeatmapCell {
  region: string;
  secteur: string;
  count: number;
  avgScore: number;
}

export interface HistogramBin {
  bin: string;
  count: number;
}

export interface SecteurRisque {
  secteur: string;
  total: number;
  critique: number;
  eleve: number;
  moyen: number;
  faible: number;
  avgScore: number;
}

export interface PresenceMultisource {
  source: string;
  present: number;
  absent: number;
}

export interface AlerteCount {
  type: string;
  count: number;
  severity: string;
}

export interface CmeFilters {
  regions: string[];
  secteurs: string[];
  communes: string[];
  types_acteur: string[];
  regions_cadastre: string[];
}

export interface PermisEvolutionRaw {
  annee: number;
  categorie: string;
  count: number;
}

export interface MatriceTravauxUsage {
  type_travaux: string;
  usage: string;
  count: number;
}

export interface CmeActeur {
  // Identité
  dim_acteur_cme_key: string;
  actor_id: string;
  origine: string | null;
  ninea: string | null;
  denomination: string | null;
  type_acteur: string | null;
  enseigne: string | null;
  sigle: string | null;

  // Rôles
  est_agence: boolean;
  est_promoteur: boolean;
  est_constructeur: boolean;
  est_sci: boolean;
  est_programme: boolean;

  // Contact
  telephone1: string | null;
  telephone2: string | null;
  telephone3: string | null;
  email: string | null;

  // Localisation
  adresse: string | null;
  localite: string | null;
  ville: string | null;
  region: string | null;
  departement: string | null;
  latitude: number | null;
  longitude: number | null;

  // Activité / Fiscal
  url_profil: string | null;
  description: string | null;
  source_scraper: string | null;
  nicad_principal: string | null;
  forme_juridique: string | null;
  activite: string | null;
  secteur_activite: string | null;
  centre_fiscal: string | null;
  regime_fiscal: string | null;
  capital: number | null;

  // Patrimoine
  nombre_biens: number | null;
  nombre_parcelles: number | null;

  // Présence multi-sources
  est_present_cme: boolean;
  est_present_ansd: boolean;
  est_present_sigtas: boolean;
  est_present_svl: boolean;
  est_present_scraper: boolean;
  score_presence: number | null;

  // Complétude
  status: string | null;
  a_ninea: boolean;
  a_telephone: boolean;
  a_email: boolean;
  a_geolocalisation: boolean;
  a_adresse: boolean;
  a_nicad: boolean;
  score_completude: number | null;

  // TELEDAC (permis de construire liés par téléphone)
  nb_permis_teledac: number;
  nb_permis_accordes: number;
  nb_risque_fiscal: number;
  derniere_annee_permis: number | null;

  // Pagination
  total_count?: number;
}

export interface ActeurFilters {
  types: string[];
  sources: string[];
  regions: string[];
  villes: string[];
  secteurs: string[];
}
