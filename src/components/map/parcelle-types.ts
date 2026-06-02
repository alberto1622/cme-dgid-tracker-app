// ── Acteur info (one entry per acteur in the JSON array) ────────────
export type ActeurInfo = {
  actor_id: string;
  denomination: string | null;
  type_acteur: string | null;
  ninea: string | null;
  source_scraper: string | null;
  enseigne: string | null;
  sigle: string | null;
  origine: string | null;
  telephone1: string | null;
  telephone2: string | null;
  telephone3: string | null;
  email: string | null;
  url_profil: string | null;
  adresse: string | null;
  localite: string | null;
  ville: string | null;
  departement: string | null;
  acteur_region: string | null;
  latitude: number | null;
  longitude: number | null;
  activite: string | null;
  secteur_activite: string | null;
  forme_juridique: string | null;
  acteur_capital: number | null;
  centre_fiscal: string | null;
  regime_fiscal: string | null;
  nicad_principal: string | null;
  nombre_biens: number | null;
  nombre_parcelles: number | null;
  score_completude: number | null;
  score_presence: number | null;
  a_ninea: boolean;
  a_telephone: boolean;
  a_email: boolean;
  a_adresse: boolean;
  a_geolocalisation: boolean;
  a_nicad: boolean;
  est_present_cme: boolean;
  est_present_ansd: boolean;
  est_present_sigtas: boolean;
  est_present_svl: boolean;
  est_present_scraper: boolean;
  est_promoteur: boolean;
  est_agence: boolean;
  est_constructeur: boolean;
  est_sci: boolean;
  est_programme: boolean;
  description: string | null;
  methode_lien: string | null;
  confiance: number | null;
  // Mart
  statut_fiscal: string | null;
  categorie_risque: string | null;
  score_risque_fraude: number | null;
  raison_sociale: string | null;
  numero_ninea: string | null;
  present_sigtas: boolean;
  present_svl: boolean;
  present_prematrice: boolean;
  trouve_scraping: boolean;
  a_parcelles: boolean;
  score_presence_sources: number | null;
  nb_parcelles_total: number | null;
  nb_biens_prematrice: number | null;
  mart_capital: number | null;
  tranche_capital: string | null;
  libelle_region: string | null;
  libelle_localite: string | null;
  libelle_macrosecteur: string | null;
};

// ── Permis de construire info ───────────────────────────────────────
export type PermisInfo = {
  numero_dossier: string | null;
  etat_dossier: string | null;
  etat_simplifie: string | null;
  date_dossier: string | null;
  annee_dossier: number | null;
  type_foncier: string | null;
  titre_foncier: string | null;
  permis_superficie_m2: number | null;
  assise_au_sol_m2: number | null;
  superficie_batie_m2: number | null;
  nombre_niveaux: number | null;
  usage_simplifie: string | null;
  type_travaux: string | null;
  type_travaux_simplifie: string | null;
  type_batiment: string | null;
  demandeur_nom: string | null;
  demandeur_tel: string | null;
  demandeur_email: string | null;
  pour_compte_de: string | null;
  type_demandeur: string | null;
  demandeur_cni: string | null;
  permis_ninea: string | null;
  permis_raison_sociale: string | null;
  nom_commercial: string | null;
  numero_rccm: string | null;
  est_personne_morale: boolean;
  flag_risque_fiscal: boolean;
  parcelle_trouvee_cadastre: boolean;
  entreprise_trouvee_cme: boolean;
};

// ── Locataire info (from dim_matrice_cadastrale) ────────────────────
export type LocataireInfo = {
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
};

// ── TELEDAC info (for permis map) ───────────────────────────────────
export type TeledacInfo = {
  numero_dossier: string | null;
  etat_simplifie: string | null;
  date_dossier: string | null;
  annee_dossier: number | null;
  type_travaux_simplifie: string | null;
  usage_simplifie: string | null;
  superficie_batie_m2: number | null;
  nombre_niveaux: number | null;
  type_batiment: string | null;
  prenom_nom: string | null;
  ninea: string | null;
  raison_sociale: string | null;
  flag_risque_fiscal: boolean;
  parcelle_trouvee_cadastre: boolean;
  entreprise_trouvee_cme: boolean;
  permis_commune: string | null;
};

// ── Parcelle with TELEDAC permis (for permis map) ──────────────────
export type PermisMapParcelle = {
  nicad: string;
  commune: string | null;
  region: string | null;
  departement: string | null;
  surface_parcelle_m2: number | null;
  titulaire: string | null;
  geometry_geojson: string | null;
  teledac: TeledacInfo[];
};

// ── Parcelle (one row = one parcelle + acteurs + permis) ────────────
export type MapParcelle = {
  nicad: string;
  commune: string;
  region: string | null;
  cadastre_departement: string | null;
  arrondissement: string | null;
  quartier: string | null;
  surface_parcelle_m2: number | null;
  valeur_locative_fcfa: number | null;
  type_parcelle: string | null;
  titulaire: string | null;
  occupant: string | null;
  cni_proprietaire: string | null;
  ninea_proprietaire: string | null;
  raison_sociale_proprietaire: string | null;
  activite_proprietaire: string | null;
  nb_biens: number | null;
  nb_locataires: number | null;
  total_loyers_fcfa: number | null;
  valeur_locative_retenue_fcfa: number | null;
  est_copropriete: boolean;
  nombre_lots_copropriete: number | null;
  a_matrice: boolean;
  a_lien_ansd: boolean;
  a_ninea_proprietaire: boolean;
  score_completude_parcelle: number | null;
  geometry_geojson: string | null;
  acteurs: ActeurInfo[];
  permis: PermisInfo[];
  locataires: LocataireInfo[];
};
