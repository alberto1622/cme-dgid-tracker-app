# Analyse Fonctionnelle : Visualisation des donnees CME

## 1. Schema relationnel du systeme CME

```
                                    dim_ansd
                                  (registre NINEA)
                                       |
                                       v
                              dim_entreprise_cme
                            (vue 360 entreprise)
                           /         |          \
                          /          |           \
                         v           v            v
            bridge_acteur_parcelle  dim_permis_construire  stg_acteurs_seed
            (lien acteur<->parcelle) (permis TELEDAC)     (registre historique)
                    |                     |                      |
                    v                     |                      |
            dim_acteur_immo               |                      |
            (acteurs scrapes)             |                      |
                    \                     |                      /
                     \                    v                     /
                      +----------> dim_parcelle <-------------+
                                   (cadastre NICAD)
                                       |
                                       v
                              dim_matrice_cadastrale
                             (locataires + biens RNIP)
                                       |
                                       v
                              mart_data_smart_cme
                          (scoring risque + alertes)
```

### Cles de jointure

| Relation                                    | Cle               | Type |
| ------------------------------------------- | ----------------- | ---- |
| dim_ansd -> dim_entreprise_cme              | `numero_ninea`    | 1:1  |
| dim_entreprise_cme -> mart_data_smart_cme   | `numero_ninea`    | 1:1  |
| dim_entreprise_cme -> dim_permis_construire | `numero_ninea`    | 1:N  |
| dim_acteur_immo -> bridge_acteur_parcelle   | `actor_id`        | 1:N  |
| bridge_acteur_parcelle -> dim_parcelle      | `nicad`           | N:1  |
| dim_parcelle -> dim_matrice_cadastrale      | `nicad`           | 1:N  |
| dim_permis_construire -> dim_parcelle       | `nicad`           | N:1  |
| stg_acteurs_seed -> dim_parcelle            | `nicad_principal` | N:1  |

---

## 2. Requete d'extraction du schema PostgreSQL

### 2a. Schema complet des tables CME

```sql
-- Schema complet de toutes les tables CME avec types et commentaires
SELECT
    t.table_name,
    c.column_name,
    c.data_type,
    c.is_nullable,
    c.character_maximum_length,
    c.numeric_precision,
    col_description(
        (quote_ident(t.table_schema) || '.' || quote_ident(t.table_name))::regclass,
        c.ordinal_position
    ) AS column_comment
FROM information_schema.tables t
JOIN information_schema.columns c
    ON c.table_schema = t.table_schema
    AND c.table_name = t.table_name
WHERE t.table_schema = 'public'
    AND t.table_type = 'BASE TABLE'
    AND t.table_name IN (
        'dim_acteur_immo',
        'dim_entreprise_cme',
        'dim_parcelle',
        'dim_matrice_cadastrale',
        'dim_permis_construire',
        'bridge_acteur_parcelle',
        'stg_acteurs_seed',
        'mart_data_smart_cme'
    )
ORDER BY t.table_name, c.ordinal_position;
```

### 2b. Vues geospatiales

```sql
-- Liste des vues avec leurs colonnes
SELECT
    v.table_name AS view_name,
    c.column_name,
    c.data_type
FROM information_schema.views v
JOIN information_schema.columns c
    ON c.table_schema = v.table_schema
    AND c.table_name = v.table_name
WHERE v.table_schema = 'public'
    AND v.table_name LIKE 'v_%'
ORDER BY v.table_name, c.ordinal_position;
```

### 2c. Index et cles

```sql
-- Index sur les tables CME
SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
    AND tablename IN (
        'dim_acteur_immo', 'dim_entreprise_cme', 'dim_parcelle',
        'dim_matrice_cadastrale', 'dim_permis_construire',
        'bridge_acteur_parcelle', 'stg_acteurs_seed', 'mart_data_smart_cme'
    )
ORDER BY tablename, indexname;
```

### 2d. Colonnes geometriques PostGIS

```sql
-- Colonnes geometriques et leurs SRID
SELECT
    f_table_name AS table_name,
    f_geometry_column AS geom_column,
    type AS geometry_type,
    srid
FROM geometry_columns
WHERE f_table_schema = 'public'
ORDER BY f_table_name;
```

### 2e. Statistiques des tables

```sql
-- Nombre de lignes et taille par table
SELECT
    relname AS table_name,
    reltuples::bigint AS row_estimate,
    pg_size_pretty(pg_total_relation_size(oid)) AS total_size
FROM pg_class
WHERE relnamespace = 'public'::regnamespace
    AND relkind IN ('r', 'v')
ORDER BY reltuples DESC;
```

---

## 3. Fonctionnalites de visualisation proposees

### 3.1 Repartition des entreprises

**Objectif** : Comprendre la distribution geographique et sectorielle des entreprises CME.

#### 3.1.1 Carte : Entreprises par region

```sql
-- Nombre d'entreprises par region avec indicateurs cles
SELECT
    libelle_region,
    COUNT(*) AS nb_entreprises,
    SUM(CASE WHEN statut_fiscal = 'a_jour' THEN 1 ELSE 0 END) AS nb_a_jour,
    SUM(CASE WHEN statut_fiscal = 'non_declare' THEN 1 ELSE 0 END) AS nb_non_declare,
    ROUND(AVG(score_risque_fraude::numeric), 2) AS score_risque_moyen,
    SUM(CASE WHEN presence_web THEN 1 ELSE 0 END) AS nb_presence_web,
    SUM(nb_parcelles_total) AS total_parcelles
FROM public.mart_data_smart_cme
GROUP BY libelle_region
ORDER BY nb_entreprises DESC;
```

**Visualisations** :

- Carte choroplethe par region (couleur = nb_entreprises ou score_risque_moyen)
- Diagramme en barres empilees : entreprises par region colore par statut_fiscal
- Tableau de bord avec KPI par region

#### 3.1.2 Repartition par secteur d'activite

```sql
-- Top secteurs avec ventilation risque
SELECT
    libelle_macrosecteur,
    COUNT(*) AS nb_entreprises,
    ROUND(AVG(capital::numeric), 0) AS capital_moyen,
    SUM(CASE WHEN categorie_risque = 'critique' THEN 1 ELSE 0 END) AS nb_critique,
    SUM(CASE WHEN categorie_risque = 'eleve' THEN 1 ELSE 0 END) AS nb_eleve,
    SUM(CASE WHEN a_permis_construire THEN 1 ELSE 0 END) AS nb_avec_permis,
    ROUND(AVG(score_risque_fraude::numeric), 2) AS score_moyen
FROM public.mart_data_smart_cme
WHERE libelle_macrosecteur IS NOT NULL
GROUP BY libelle_macrosecteur
ORDER BY nb_entreprises DESC;
```

**Visualisations** :

- Treemap : surface = nb_entreprises, couleur = score_risque_moyen
- Donut chart : repartition des entreprises par macrosecteur

#### 3.1.3 Repartition par forme juridique et capital

```sql
-- Distribution par regime juridique et tranche de capital
SELECT
    libelle_regime_juridique,
    tranche_capital,
    COUNT(*) AS nb_entreprises,
    SUM(CASE WHEN est_perimetre_cme_capital THEN 1 ELSE 0 END) AS dans_perimetre_cme
FROM public.mart_data_smart_cme
GROUP BY libelle_regime_juridique, tranche_capital
ORDER BY nb_entreprises DESC;
```

**Visualisations** :

- Heatmap : regime juridique x tranche de capital
- Bar chart horizontal : formes juridiques triees par nb

---

### 3.2 Analyse du risque fiscal

**Objectif** : Identifier les entreprises a risque et les zones de non-conformite.

#### 3.2.1 Distribution du score de risque

```sql
-- Histogramme du score de risque
SELECT
    score_risque_fraude,
    categorie_risque,
    COUNT(*) AS nb_entreprises,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS pct
FROM public.mart_data_smart_cme
GROUP BY score_risque_fraude, categorie_risque
ORDER BY score_risque_fraude;
```

**Visualisations** :

- Histogramme avec zones colorees par categorie (faible/moyen/eleve/critique)
- Jauge globale : % d'entreprises a risque eleve ou critique

#### 3.2.2 Matrice risque par region x secteur

```sql
-- Matrice croisee region x secteur avec score moyen
SELECT
    libelle_region,
    libelle_macrosecteur,
    COUNT(*) AS nb_entreprises,
    ROUND(AVG(score_risque_fraude::numeric), 2) AS score_moyen,
    SUM(CASE WHEN categorie_risque IN ('eleve', 'critique') THEN 1 ELSE 0 END) AS nb_haut_risque
FROM public.mart_data_smart_cme
WHERE libelle_macrosecteur IS NOT NULL
GROUP BY libelle_region, libelle_macrosecteur
HAVING COUNT(*) >= 5
ORDER BY score_moyen DESC;
```

**Visualisation** : Heatmap (lignes = regions, colonnes = secteurs, couleur = score_moyen)

#### 3.2.3 Alertes CME actives

```sql
-- Synthese des alertes par type
SELECT
    'Absent du fiscal' AS type_alerte,
    COUNT(*) FILTER (WHERE alerte_absent_fiscal) AS nb_alertes
FROM public.mart_data_smart_cme
UNION ALL
SELECT
    'Incoherence adresse',
    COUNT(*) FILTER (WHERE alerte_incoherence_adresse)
FROM public.mart_data_smart_cme
UNION ALL
SELECT
    'Parcelle sans declaration',
    COUNT(*) FILTER (WHERE alerte_parcelle_sans_declaration)
FROM public.mart_data_smart_cme
UNION ALL
SELECT
    'Permis sans fiscal',
    COUNT(*) FILTER (WHERE a_permis_construire AND statut_fiscal = 'non_declare')
FROM public.mart_data_smart_cme
ORDER BY nb_alertes DESC;
```

**Visualisations** :

- KPI cards : nb alertes par type avec tendance
- Tableau detaille des entreprises avec le plus d'alertes

#### 3.2.4 Top entreprises a risque

```sql
-- Top 50 entreprises les plus risquees
SELECT
    numero_ninea,
    raison_sociale,
    libelle_region,
    libelle_macrosecteur,
    capital,
    tranche_capital,
    score_risque_fraude,
    categorie_risque,
    statut_fiscal,
    nb_parcelles_total,
    nb_permis_construire,
    presence_web,
    alerte_absent_fiscal,
    alerte_parcelle_sans_declaration,
    a_permis_construire
FROM public.mart_data_smart_cme
WHERE categorie_risque IN ('eleve', 'critique')
ORDER BY score_risque_fraude DESC, nb_parcelles_total DESC
LIMIT 50;
```

**Visualisation** : Tableau interactif avec filtres et tri, export CSV

---

### 3.3 Patrimoine immobilier et parcellaire

**Objectif** : Cartographier le patrimoine immobilier lie aux entreprises CME.

#### 3.3.1 Carte des parcelles liees aux entreprises CME

```sql
-- Parcelles avec geometrie liees aux entreprises CME (vue PostGIS)
SELECT
    numero_ninea,
    raison_sociale,
    nicad,
    methode_lien,
    confiance,
    commune,
    surface_parcelle_m2,
    valeur_locative_fcfa,
    categorie_risque,
    score_risque_fraude,
    statut_fiscal,
    ST_AsGeoJSON(geom) AS geojson
FROM public.v_entreprises_cme_parcelles
WHERE geom IS NOT NULL;
```

**Visualisations** :

- Carte interactive (Leaflet/Mapbox) : polygones parcellaires colores par categorie_risque
- Popup au clic : details entreprise + parcelle
- Filtre par commune, statut_fiscal, categorie_risque

#### 3.3.2 Concentration parcellaire par commune

```sql
-- Nombre de parcelles CME par commune
SELECT
    commune,
    COUNT(DISTINCT nicad) AS nb_parcelles,
    COUNT(DISTINCT numero_ninea) AS nb_entreprises,
    ROUND(SUM(surface_parcelle_m2::numeric), 0) AS surface_totale_m2,
    ROUND(SUM(valeur_locative_fcfa::numeric), 0) AS valeur_locative_totale
FROM public.v_entreprises_cme_parcelles
GROUP BY commune
ORDER BY nb_parcelles DESC;
```

**Visualisations** :

- Bar chart : communes triees par nb_parcelles
- Carte a bulles : taille = nb_parcelles, couleur = valeur_locative_totale

#### 3.3.3 Analyse des valeurs locatives

```sql
-- Distribution des valeurs locatives par type de parcelle
SELECT
    type_parcelle,
    COUNT(*) AS nb_parcelles,
    ROUND(AVG(valeur_locative_fcfa::numeric), 0) AS vlf_moyenne,
    ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY valeur_locative_fcfa::numeric), 0) AS vlf_mediane,
    ROUND(SUM(valeur_locative_fcfa::numeric), 0) AS vlf_totale
FROM public.dim_parcelle
WHERE valeur_locative_fcfa IS NOT NULL AND valeur_locative_fcfa > 0
GROUP BY type_parcelle
ORDER BY vlf_totale DESC;
```

**Visualisation** : Box plots par type_parcelle

#### 3.3.4 Methodes de liaison acteur-parcelle

```sql
-- Qualite des liens acteur-parcelle
SELECT
    methode_lien,
    confiance,
    COUNT(*) AS nb_liens,
    COUNT(DISTINCT actor_id) AS nb_acteurs,
    COUNT(DISTINCT nicad) AS nb_parcelles,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS pct_liens
FROM public.bridge_acteur_parcelle
GROUP BY methode_lien, confiance
ORDER BY nb_liens DESC;
```

**Visualisations** :

- Donut chart : repartition des methodes de lien
- Sankey : acteurs -> methode -> parcelles

---

### 3.4 Permis de construire (TELEDAC)

**Objectif** : Suivre l'activite de construction et detecter les anomalies fiscales.

#### 3.4.1 Evolution temporelle des permis

```sql
-- Permis par annee et par etat
SELECT
    annee_dossier,
    etat_simplifie,
    COUNT(*) AS nb_permis,
    SUM(superficie_batie_m2) AS surface_totale_m2,
    COUNT(DISTINCT nicad) AS nb_parcelles
FROM public.dim_permis_construire
WHERE annee_dossier IS NOT NULL
GROUP BY annee_dossier, etat_simplifie
ORDER BY annee_dossier, etat_simplifie;
```

**Visualisations** :

- Ligne temporelle empilee par etat
- Area chart : evolution de la surface batie totale

#### 3.4.2 Carte des permis de construire

```sql
-- Permis geolocalises sur les parcelles
SELECT
    numero_dossier,
    etat_simplifie,
    date_dossier,
    type_travaux_simplifie,
    nombre_niveaux,
    superficie_batie_m2,
    usage_simplifie,
    ninea,
    raison_sociale,
    prenom_nom,
    commune,
    flag_risque_fiscal,
    ST_AsGeoJSON(geom) AS geojson
FROM public.v_permis_sur_parcelles
WHERE geom IS NOT NULL;
```

**Visualisations** :

- Carte : polygones colores par type_travaux_simplifie
- Points rouges pour flag_risque_fiscal = true
- Cluster par commune

#### 3.4.3 Repartition par type de travaux et usage

```sql
-- Matrice type travaux x usage
SELECT
    type_travaux_simplifie,
    usage_simplifie,
    COUNT(*) AS nb_permis,
    AVG(nombre_niveaux) AS niveaux_moyen,
    ROUND(AVG(superficie_batie_m2::numeric), 0) AS surface_moyenne_m2
FROM public.dim_permis_construire
GROUP BY type_travaux_simplifie, usage_simplifie
ORDER BY nb_permis DESC;
```

**Visualisation** : Heatmap (travaux x usage)

#### 3.4.4 Permis avec risque fiscal

```sql
-- Entreprises avec permis mais invisibles fiscalement
SELECT
    numero_dossier,
    ninea,
    raison_sociale,
    commune,
    date_dossier,
    type_travaux_simplifie,
    superficie_batie_m2,
    nombre_niveaux,
    etat_simplifie,
    nb_dossiers_meme_ninea,
    total_superficie_meme_ninea_m2
FROM public.dim_permis_construire
WHERE flag_risque_fiscal = true
ORDER BY total_superficie_meme_ninea_m2 DESC;
```

**Visualisation** : Tableau + indicateur KPI (nb entreprises a risque / total avec permis)

---

### 3.5 Acteurs immobiliers (scraping)

**Objectif** : Analyser la presence web des acteurs immobiliers et leur lien avec le cadastre.

#### 3.5.1 Repartition par type d'acteur

```sql
-- Distribution par type d'acteur et source
SELECT
    type_acteur,
    source_scraper,
    COUNT(*) AS nb_acteurs,
    SUM(CASE WHEN a_ninea THEN 1 ELSE 0 END) AS nb_avec_ninea,
    SUM(CASE WHEN a_geolocalisation THEN 1 ELSE 0 END) AS nb_geolocalises,
    ROUND(AVG(score_completude::numeric), 2) AS completude_moyenne
FROM public.dim_acteur_immo
GROUP BY type_acteur, source_scraper
ORDER BY nb_acteurs DESC;
```

**Visualisations** :

- Stacked bar chart : types d'acteurs par source scraper
- Radar chart : score de completude moyen par type

#### 3.5.2 Carte des acteurs immobiliers

```sql
-- Acteurs geolocalises avec leur point GPS
SELECT
    actor_id,
    denomination,
    type_acteur,
    source_scraper,
    telephone1_norm,
    ville,
    latitude,
    longitude,
    score_completude,
    a_ninea
FROM public.dim_acteur_immo
WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
```

**Visualisation** : Carte a points colores par type_acteur (marker cluster)

#### 3.5.3 Acteurs lies a des parcelles

```sql
-- Acteurs avec leurs parcelles (vue geospatiale)
SELECT
    denomination,
    type_acteur,
    source_scraper,
    nicad,
    methode_lien,
    confiance,
    commune,
    surface_parcelle_m2,
    valeur_locative_fcfa,
    ST_AsGeoJSON(geom) AS geojson_parcelle
FROM public.v_acteurs_sur_parcelles;
```

**Visualisation** : Carte double couche (points acteurs + polygones parcelles liees)

---

### 3.6 Matrice cadastrale (RNIP)

**Objectif** : Analyser le patrimoine foncier et les revenus locatifs.

#### 3.6.1 Synthese des biens et locataires

```sql
-- Vue globale de la matrice cadastrale
SELECT
    COUNT(DISTINCT nicad) AS nb_parcelles,
    COUNT(DISTINCT id_bien) AS nb_biens,
    COUNT(DISTINCT id_locataire) AS nb_locataires,
    ROUND(SUM(valeur_locative_retenue_fcfa::numeric), 0) AS vlf_totale,
    ROUND(AVG(valeur_locative_retenue_fcfa::numeric), 0) AS vlf_moyenne,
    SUM(CASE WHEN est_raccorde_eau THEN 1 ELSE 0 END) AS nb_raccorde_eau,
    SUM(CASE WHEN est_raccorde_electricite THEN 1 ELSE 0 END) AS nb_raccorde_elec,
    ROUND(AVG(nombre_total_locataires_bien::numeric), 1) AS nb_moyen_locataires_par_bien
FROM public.dim_matrice_cadastrale;
```

**Visualisation** : KPI cards avec chiffres cles

#### 3.6.2 Revenus locatifs par quartier

```sql
-- Top quartiers par revenus locatifs
SELECT
    quartier,
    COUNT(DISTINCT nicad) AS nb_parcelles,
    COUNT(DISTINCT id_locataire) AS nb_locataires,
    ROUND(SUM(loyer_annuel_locataire_fcfa::numeric), 0) AS total_loyers_fcfa,
    ROUND(AVG(loyer_annuel_locataire_fcfa::numeric), 0) AS loyer_moyen_fcfa,
    ROUND(AVG(nombre_pieces_locataire::numeric), 1) AS nb_pieces_moyen
FROM public.dim_matrice_cadastrale
WHERE loyer_annuel_locataire_fcfa > 0
GROUP BY quartier
HAVING COUNT(DISTINCT id_locataire) >= 5
ORDER BY total_loyers_fcfa DESC
LIMIT 30;
```

**Visualisation** : Bar chart horizontal tri par total_loyers_fcfa

#### 3.6.3 Matrice cadastrale sur carte

```sql
-- Biens avec locataires sur les parcelles (vue geospatiale)
SELECT
    nicad,
    type_bien,
    usage,
    nom_complet_contribuable,
    nombre_total_locataires_bien,
    total_loyers_bien_fcfa,
    valeur_locative_retenue_fcfa,
    score_completude,
    commune,
    ST_AsGeoJSON(geom) AS geojson
FROM public.v_matrice_cme_parcelles
WHERE geom IS NOT NULL;
```

**Visualisation** : Carte choroplethe parcellaire (couleur = valeur_locative ou nb_locataires)

---

### 3.7 Presence multi-sources (registre seed CME)

**Objectif** : Mesurer la couverture et la coherence entre les differentes sources de donnees.

#### 3.7.1 Matrice de presence croisee

```sql
-- Croisement des sources de donnees
SELECT
    est_present_cme::int || est_present_ansd::int || est_present_sigtas::int ||
    est_present_svl::int || est_present_scraper::int AS profil_presence,
    CASE WHEN est_present_cme THEN 'CME' ELSE '' END ||
    CASE WHEN est_present_ansd THEN '+ANSD' ELSE '' END ||
    CASE WHEN est_present_sigtas THEN '+SIGTAS' ELSE '' END ||
    CASE WHEN est_present_svl THEN '+SVL' ELSE '' END ||
    CASE WHEN est_present_scraper THEN '+WEB' ELSE '' END AS sources,
    COUNT(*) AS nb_acteurs,
    ROUND(AVG(score_presence::numeric), 2) AS score_moyen
FROM public.stg_acteurs_seed
GROUP BY
    est_present_cme, est_present_ansd, est_present_sigtas,
    est_present_svl, est_present_scraper
ORDER BY nb_acteurs DESC;
```

**Visualisations** :

- Diagramme UpSet : intersections entre sources
- Venn diagram simplifie pour les 3 sources principales (ANSD, SIGTAS, SVL)

#### 3.7.2 Taux de couverture par source

```sql
-- Couverture globale par source
SELECT
    'CME' AS source,
    SUM(CASE WHEN est_present_cme THEN 1 ELSE 0 END) AS nb_present,
    COUNT(*) AS total,
    ROUND(100.0 * SUM(CASE WHEN est_present_cme THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct
FROM public.stg_acteurs_seed
UNION ALL
SELECT 'ANSD', SUM(est_present_ansd::int), COUNT(*),
    ROUND(100.0 * SUM(est_present_ansd::int) / COUNT(*), 1)
FROM public.stg_acteurs_seed
UNION ALL
SELECT 'SIGTAS', SUM(est_present_sigtas::int), COUNT(*),
    ROUND(100.0 * SUM(est_present_sigtas::int) / COUNT(*), 1)
FROM public.stg_acteurs_seed
UNION ALL
SELECT 'SVL', SUM(est_present_svl::int), COUNT(*),
    ROUND(100.0 * SUM(est_present_svl::int) / COUNT(*), 1)
FROM public.stg_acteurs_seed
UNION ALL
SELECT 'Scraping', SUM(est_present_scraper::int), COUNT(*),
    ROUND(100.0 * SUM(est_present_scraper::int) / COUNT(*), 1)
FROM public.stg_acteurs_seed
ORDER BY pct DESC;
```

**Visualisation** : Bar chart horizontal avec % de couverture

---

### 3.8 Tableau de bord synthetique (KPIs)

**Objectif** : Vue d'ensemble de l'ecosysteme CME en un coup d'oeil.

```sql
-- KPIs globaux pour le dashboard principal
SELECT
    -- Entreprises
    COUNT(*) AS total_entreprises,
    SUM(CASE WHEN est_perimetre_cme_elargi THEN 1 ELSE 0 END) AS perimetre_cme,

    -- Statut fiscal
    SUM(CASE WHEN statut_fiscal = 'a_jour' THEN 1 ELSE 0 END) AS fiscal_a_jour,
    SUM(CASE WHEN statut_fiscal = 'partiel' THEN 1 ELSE 0 END) AS fiscal_partiel,
    SUM(CASE WHEN statut_fiscal = 'non_declare' THEN 1 ELSE 0 END) AS fiscal_non_declare,
    ROUND(100.0 * SUM(CASE WHEN statut_fiscal = 'a_jour' THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_conformes,

    -- Risque
    SUM(CASE WHEN categorie_risque = 'critique' THEN 1 ELSE 0 END) AS nb_critique,
    SUM(CASE WHEN categorie_risque = 'eleve' THEN 1 ELSE 0 END) AS nb_eleve,
    ROUND(AVG(score_risque_fraude::numeric), 2) AS score_moyen,

    -- Patrimoine
    SUM(nb_parcelles_total) AS total_parcelles_liees,
    SUM(CASE WHEN a_parcelles THEN 1 ELSE 0 END) AS nb_avec_parcelles,

    -- Presence web
    SUM(CASE WHEN presence_web THEN 1 ELSE 0 END) AS nb_presence_web,
    ROUND(100.0 * SUM(CASE WHEN presence_web THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_presence_web,

    -- Permis
    SUM(CASE WHEN a_permis_construire THEN 1 ELSE 0 END) AS nb_avec_permis,
    SUM(nb_permis_construire) AS total_permis,

    -- Alertes
    SUM(CASE WHEN alerte_absent_fiscal THEN 1 ELSE 0 END) AS alertes_absent_fiscal,
    SUM(CASE WHEN alerte_parcelle_sans_declaration THEN 1 ELSE 0 END) AS alertes_parcelle_sans_decl

FROM public.mart_data_smart_cme;
```

**Visualisation** : Dashboard avec :

- Ligne 1 : 4 KPI cards (total entreprises, % conformes, score risque moyen, total parcelles)
- Ligne 2 : Donut statut fiscal + Donut categorie risque
- Ligne 3 : Barre alertes actives + compteur permis de construire

---

## 4. Recapitulatif des visualisations

| #   | Fonctionnalite                  | Table/Vue source            | Type de visualisation         |
| --- | ------------------------------- | --------------------------- | ----------------------------- |
| 1   | Entreprises par region          | mart_data_smart_cme         | Carte choroplethe + bar chart |
| 2   | Entreprises par secteur         | mart_data_smart_cme         | Treemap + donut               |
| 3   | Regime juridique x capital      | mart_data_smart_cme         | Heatmap                       |
| 4   | Distribution score de risque    | mart_data_smart_cme         | Histogramme                   |
| 5   | Matrice risque region x secteur | mart_data_smart_cme         | Heatmap                       |
| 6   | Alertes CME                     | mart_data_smart_cme         | KPI cards + tableau           |
| 7   | Top entreprises a risque        | mart_data_smart_cme         | Tableau interactif            |
| 8   | Parcelles CME sur carte         | v_entreprises_cme_parcelles | Carte PostGIS polygones       |
| 9   | Concentration parcellaire       | v_entreprises_cme_parcelles | Bar chart + carte bulles      |
| 10  | Valeurs locatives               | dim_parcelle                | Box plots                     |
| 11  | Methodes de liaison             | bridge_acteur_parcelle      | Donut + Sankey                |
| 12  | Evolution permis de construire  | dim_permis_construire       | Ligne temporelle              |
| 13  | Carte des permis                | v_permis_sur_parcelles      | Carte PostGIS polygones       |
| 14  | Type travaux x usage            | dim_permis_construire       | Heatmap                       |
| 15  | Permis avec risque fiscal       | dim_permis_construire       | Tableau + KPI                 |
| 16  | Acteurs par type et source      | dim_acteur_immo             | Stacked bar + radar           |
| 17  | Carte des acteurs               | dim_acteur_immo             | Carte a points cluster        |
| 18  | Acteurs lies aux parcelles      | v_acteurs_sur_parcelles     | Carte double couche           |
| 19  | Synthese matrice cadastrale     | dim_matrice_cadastrale      | KPI cards                     |
| 20  | Revenus locatifs par quartier   | dim_matrice_cadastrale      | Bar chart horizontal          |
| 21  | Matrice cadastrale sur carte    | v_matrice_cme_parcelles     | Carte choroplethe             |
| 22  | Presence multi-sources          | stg_acteurs_seed            | UpSet diagram + bar chart     |
| 23  | Dashboard KPIs                  | mart_data_smart_cme         | Dashboard synthetique         |

---

## 5. Technologies recommandees

| Composant                   | Options                                                                |
| --------------------------- | ---------------------------------------------------------------------- |
| **Cartes geospatiales**     | Leaflet.js / Mapbox GL / deck.gl (via v\_\*\_parcelles + ST_AsGeoJSON) |
| **Graphiques statistiques** | Apache ECharts / Plotly / Chart.js                                     |
| **Tableaux interactifs**    | AG Grid / DataTables                                                   |
| **Dashboarding**            | Apache Superset (connexion directe PostgreSQL) / Metabase / Grafana    |
| **Backend API**             | FastAPI + psycopg2 (requetes SQL ci-dessus)                            |
| **Export**                  | CSV / Excel via pg_dump ou API                                         |

## 6. Schema relationnel du systeme CME

```
                                    dim_ansd
                                  (registre NINEA)
                                       |
                                       v
                              dim_entreprise_cme
                            (vue 360 entreprise)
                           /         |          \
                          /          |           \
                         v           v            v
            bridge_acteur_parcelle  dim_permis_construire  stg_acteurs_seed
            (lien acteur<->parcelle) (permis TELEDAC)     (registre historique)
                    |                     |                      |
                    v                     |                      |
            dim_acteur_immo               |                      |
            (acteurs scrapes)             |                      |
                    \                     |                      /
                     \                    v                     /
                      +----------> dim_parcelle <-------------+
                                   (cadastre NICAD)
                                       |
                                       v
                              dim_matrice_cadastrale
                             (locataires + biens RNIP)
                                       |
                                       v
                              mart_data_smart_cme
                          (scoring risque + alertes)
```
