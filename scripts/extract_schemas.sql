-- ============================================================
-- Extraction des schémas des tables utilisées par l'app CME
-- Exécution :
--   docker exec cme_postgis psql -U dgid -d cme_dgid_tracker -f /tmp/extract_schemas.sql
-- ============================================================

\pset format wrapped
\pset columns 120

\echo ''
\echo '============================================'
\echo '  1. TABLES ET VUES EXISTANTES'
\echo '============================================'

SELECT
    schemaname AS schema,
    tablename AS name,
    'TABLE' AS type
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename NOT IN ('spatial_ref_sys')
UNION ALL
SELECT
    schemaname,
    viewname,
    'VIEW'
FROM pg_views
WHERE schemaname = 'public'
  AND viewname NOT IN ('geometry_columns', 'geography_columns')
ORDER BY type, name;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  2. mart_data_smart_cme (table principale)'
\echo '============================================'

\d mart_data_smart_cme

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM mart_data_smart_cme;

\echo 'statut_fiscal :'
SELECT statut_fiscal, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY statut_fiscal ORDER BY nb DESC;

\echo 'categorie_risque :'
SELECT categorie_risque, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY categorie_risque ORDER BY nb DESC;

\echo 'libelle_region (top 15) :'
SELECT libelle_region, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY libelle_region ORDER BY nb DESC LIMIT 15;

\echo 'libelle_macrosecteur (top 15) :'
SELECT libelle_macrosecteur, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY libelle_macrosecteur ORDER BY nb DESC LIMIT 15;

\echo 'libelle_localite (top 10) :'
SELECT libelle_localite, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY libelle_localite ORDER BY nb DESC LIMIT 10;

\echo 'tranche_capital :'
SELECT tranche_capital, COUNT(*)::int AS nb FROM mart_data_smart_cme GROUP BY tranche_capital ORDER BY nb DESC;

\echo 'Alertes (booleans) :'
SELECT
    SUM(CASE WHEN alerte_absent_fiscal THEN 1 ELSE 0 END)::int AS absent_fiscal,
    SUM(CASE WHEN alerte_incoherence_adresse THEN 1 ELSE 0 END)::int AS incoherence_adresse,
    SUM(CASE WHEN alerte_ninea_manquant THEN 1 ELSE 0 END)::int AS ninea_manquant,
    SUM(CASE WHEN alerte_parcelle_sans_declaration THEN 1 ELSE 0 END)::int AS parcelle_sans_decl,
    SUM(CASE WHEN presence_web THEN 1 ELSE 0 END)::int AS presence_web,
    SUM(CASE WHEN a_parcelles THEN 1 ELSE 0 END)::int AS a_parcelles
FROM mart_data_smart_cme;

\echo 'Score risque fraude (stats) :'
SELECT
    MIN(score_risque_fraude) AS min_score,
    MAX(score_risque_fraude) AS max_score,
    ROUND(AVG(score_risque_fraude)::numeric, 1) AS avg_score,
    COUNT(*) FILTER (WHERE score_risque_fraude IS NOT NULL)::int AS nb_non_null
FROM mart_data_smart_cme;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  3. dim_parcelle'
\echo '============================================'

\d dim_parcelle

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM dim_parcelle;

\echo 'Colonnes géométrie :'
SELECT f_table_name, f_geometry_column, srid, type
FROM geometry_columns WHERE f_table_name = 'dim_parcelle';

\echo 'Nb avec geometrie :'
SELECT
    SUM(CASE WHEN geom IS NOT NULL THEN 1 ELSE 0 END)::int AS avec_geom,
    SUM(CASE WHEN geom IS NULL THEN 1 ELSE 0 END)::int AS sans_geom
FROM dim_parcelle;

\echo 'Commune (top 10) :'
SELECT commune, COUNT(*)::int AS nb FROM dim_parcelle GROUP BY commune ORDER BY nb DESC LIMIT 10;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  4. bridge_acteur_parcelle'
\echo '============================================'

\d bridge_acteur_parcelle

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM bridge_acteur_parcelle;

\echo 'methode_lien :'
SELECT methode_lien, COUNT(*)::int AS nb FROM bridge_acteur_parcelle GROUP BY methode_lien ORDER BY nb DESC;

\echo 'confiance :'
SELECT confiance, COUNT(*)::int AS nb FROM bridge_acteur_parcelle GROUP BY confiance ORDER BY nb DESC;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  5. stg_acteurs_seed'
\echo '============================================'

\d stg_acteurs_seed

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM stg_acteurs_seed;

\echo 'Présence multi-sources :'
SELECT
    SUM(CASE WHEN est_present_cme THEN 1 ELSE 0 END)::int AS cme,
    SUM(CASE WHEN est_present_ansd THEN 1 ELSE 0 END)::int AS ansd,
    SUM(CASE WHEN est_present_sigtas THEN 1 ELSE 0 END)::int AS sigtas,
    SUM(CASE WHEN est_present_svl THEN 1 ELSE 0 END)::int AS svl,
    SUM(CASE WHEN est_present_scraper THEN 1 ELSE 0 END)::int AS scraper
FROM stg_acteurs_seed;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  6. dim_entreprise_cme'
\echo '============================================'

\d dim_entreprise_cme

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM dim_entreprise_cme;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  7. dim_acteur_immo'
\echo '============================================'

\d dim_acteur_immo

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM dim_acteur_immo;

\echo 'type_acteur :'
SELECT type_acteur, COUNT(*)::int AS nb FROM dim_acteur_immo GROUP BY type_acteur ORDER BY nb DESC;

\echo 'source_scraper :'
SELECT source_scraper, COUNT(*)::int AS nb FROM dim_acteur_immo GROUP BY source_scraper ORDER BY nb DESC;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  8. dim_matrice_cadastrale'
\echo '============================================'

\d dim_matrice_cadastrale

\echo 'Nb lignes :'
SELECT COUNT(*)::int AS total_rows FROM dim_matrice_cadastrale;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  9. v_synthese_cme (vue)'
\echo '============================================'

\echo 'Définition :'
SELECT pg_get_viewdef('v_synthese_cme'::regclass, true);

-- ============================================================
\echo ''
\echo '============================================'
\echo '  10. TABLES / VUES MANQUANTES (référencées dans le code)'
\echo '============================================'

\echo 'Vérification existence :'
SELECT
    name,
    CASE
        WHEN EXISTS (SELECT 1 FROM pg_class WHERE relname = name AND relnamespace = 'public'::regnamespace)
        THEN 'EXISTE'
        ELSE 'MANQUANTE'
    END AS status
FROM (VALUES
    ('mart_data_smart_cme'),
    ('v_entreprises_cme_parcelles'),
    ('dim_permis_construire'),
    ('stg_acteurs_seed'),
    ('dim_parcelle'),
    ('bridge_acteur_parcelle'),
    ('dim_entreprise_cme'),
    ('dim_acteur_immo'),
    ('dim_matrice_cadastrale')
) AS t(name);

-- ============================================================
\echo ''
\echo '============================================'
\echo '  11. INDEX (toutes tables analytiques)'
\echo '============================================'

SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'mart_data_smart_cme', 'dim_parcelle', 'bridge_acteur_parcelle',
    'stg_acteurs_seed', 'dim_entreprise_cme', 'dim_acteur_immo',
    'dim_matrice_cadastrale'
  )
ORDER BY tablename, indexname;

-- ============================================================
\echo ''
\echo '============================================'
\echo '  12. JOINTURE POSSIBLE entreprise ↔ parcelle'
\echo '============================================'

\echo 'Entreprises avec parcelles (via bridge) :'
SELECT COUNT(DISTINCT b.ninea)::int AS nb_entreprises_avec_parcelles
FROM bridge_acteur_parcelle b
JOIN dim_parcelle p ON p.nicad = b.nicad
JOIN mart_data_smart_cme m ON m.numero_ninea = b.ninea;

\echo 'Exemple jointure (5 lignes) :'
SELECT
    m.numero_ninea, m.raison_sociale,
    p.nicad, p.commune, p.surface_parcelle_m2,
    p.valeur_locative_fcfa,
    m.statut_fiscal, m.categorie_risque, m.score_risque_fraude
FROM mart_data_smart_cme m
JOIN bridge_acteur_parcelle b ON b.ninea = m.numero_ninea
JOIN dim_parcelle p ON p.nicad = b.nicad
WHERE p.geom IS NOT NULL
LIMIT 5;

\echo ''
\echo '============================================'
\echo '  FIN EXTRACTION'
\echo '============================================'
