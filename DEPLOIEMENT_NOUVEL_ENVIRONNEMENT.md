# Guide de configuration du projet dans un nouvel environnement

Ce document décrit toutes les étapes nécessaires pour déployer **cme-dgid-tracker-app**
sur une nouvelle machine ou un nouveau serveur : installation, configuration,
**export/import de la base de données PostgreSQL/PostGIS**, et lancement de l'application.

---

## 1. Prérequis

| Outil | Version recommandée |
|-------|----------------------|
| Node.js | 20+ |
| pnpm | 9+ (`npm install -g pnpm`) |
| Docker + Docker Compose | dernière version stable |
| PostgreSQL client (`psql`, `pg_dump`, `pg_restore`) | 16+ (correspondant à l'image `postgis/postgis:16-3.4`) |
| Git | dernière version stable |

---

## 2. Récupérer le code source

```bash
git clone <url-du-repo>
cd cme-dgid-tracker-app
git checkout v3.0.0   # ou la branche/tag à déployer
```

---

## 3. Configuration des variables d'environnement

Créer un fichier `.env` à la racine du projet (ce fichier est ignoré par Git,
voir `.gitignore`). Il sert à la fois à `docker-compose.yml` et à l'application
Next.js.

```env
# --- Base de données (utilisé par docker-compose ET l'app) ---
POSTGRES_DB=cme_dgid_tracker
POSTGRES_USER=dgid
POSTGRES_PASSWORD=changez-moi
DB_PORT=5435

DATABASE_URL=postgresql://dgid:changez-moi@localhost:5435/cme_dgid_tracker

# --- pgAdmin (interface web d'administration de la DB) ---
PGADMIN_PORT=5050
PGADMIN_DEFAULT_EMAIL=admin@cme.local
PGADMIN_DEFAULT_PASSWORD=changez-moi

# --- NextAuth ---
NEXTAUTH_SECRET=une-chaine-aleatoire-longue-et-secrete
NEXTAUTH_URL=http://localhost:3000

# --- Compte administrateur "seed" (login par défaut) ---
ADMIN_EMAIL=admin@cme.sn
ADMIN_PASSWORD=changez-moi

# --- Clés API IA (optionnelles selon les fonctionnalités utilisées) ---
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=

# --- Autres ---
NODE_ENV=development
```

> ⚠️ Adapter `DATABASE_URL` si la base de données n'est pas sur `localhost`
> ou si le port `DB_PORT` est différent. Le format est :
> `postgresql://<user>:<password>@<host>:<port>/<database>`

---

## 4. Démarrer les services Docker (PostgreSQL/PostGIS + pgAdmin)

```bash
docker-compose up -d
```

Cela démarre :
- **`cme_postgis`** : PostgreSQL 16 + PostGIS 3.4, exposé sur le port `${DB_PORT}` (5435 par défaut)
- **`cme_pgadmin`** : interface web pgAdmin sur `http://localhost:${PGADMIN_PORT}` (5050 par défaut)

Au premier démarrage, le script `docker/initdb/01-postgis.sql` active automatiquement
les extensions PostGIS (`postgis`, `postgis_topology`) sur la base créée.

Vérifier que le conteneur est sain :

```bash
docker-compose ps
docker-compose logs -f cme_db
```

---

## 5. Export de la base de données (environnement source)

Sur l'**ancien environnement**, exporter la base complète (schéma + données + extensions PostGIS)
avec `pg_dump` au format custom (compressé, recommandé pour une base de cette taille) :

```bash
docker exec -t cme_postgis pg_dump \
  -U dgid -d cme_dgid_tracker \
  -Fc -Z 9 -f /tmp/cme_dump.dump

docker cp cme_postgis:/tmp/cme_dump.dump ./cme_dump.dump
```

Alternative : export en SQL texte brut (plus lisible mais plus lent pour 794k+ parcelles) :

```bash
docker exec -t cme_postgis pg_dump \
  -U dgid -d cme_dgid_tracker \
  --no-owner --no-privileges -f /tmp/cme_dump.sql

docker cp cme_postgis:/tmp/cme_dump.sql ./cme_dump.sql
```

> 💡 Le fichier `cme_schema_structure.sql` à la racine du projet contient déjà
> une extraction du schéma (tables/vues) ; il peut servir de référence mais
> **ne remplace pas un dump complet des données**.

---

## 6. Import de la base de données (nouvel environnement)

1. S'assurer que les conteneurs Docker sont démarrés (étape 4) et que la base
   `cme_dgid_tracker` existe (créée automatiquement par `docker-compose up -d`
   via `POSTGRES_DB`).

2. Copier le fichier de dump dans le conteneur :

```bash
docker cp ./cme_dump.dump cme_postgis:/tmp/cme_dump.dump
```

3. Restaurer le dump :

```bash
# Pour un dump au format custom (-Fc)
docker exec -t cme_postgis pg_restore \
  -U dgid -d cme_dgid_tracker \
  --no-owner --no-privileges --clean --if-exists \
  /tmp/cme_dump.dump
```

```bash
# Pour un dump SQL texte brut
docker cp ./cme_dump.sql cme_postgis:/tmp/cme_dump.sql
docker exec -i cme_postgis psql -U dgid -d cme_dgid_tracker -f /tmp/cme_dump.sql
```

4. Vérifier l'import :

```bash
docker exec -it cme_postgis psql -U dgid -d cme_dgid_tracker -c "SELECT COUNT(*) FROM parcelles;"
docker exec -it cme_postgis psql -U dgid -d cme_dgid_tracker -c "SELECT COUNT(*) FROM entities;"
```

> Les noms de tables peuvent différer (`parcelles`, `entities`, `properties`,
> `reports`, `users`, ...) — voir `src/db/schema.ts` pour la liste complète.

---

## 7. (Alternative) Charger les données depuis le seed JSON

Si vous ne disposez pas d'un dump SQL mais du fichier `data/seed-data.json`,
vous pouvez initialiser le schéma puis charger les données via le script fourni :

```bash
# 1. Appliquer le schéma Drizzle (crée les tables)
pnpm db:push

# 2. Charger les données depuis data/seed-data.json
pnpm tsx scripts/load-data.ts
```

---

## 8. Installer les dépendances de l'application

```bash
pnpm install
```

---

## 9. Appliquer / synchroniser les migrations Drizzle

Si la base de données importée a déjà le bon schéma (cas du dump complet),
cette étape sert surtout à vérifier la cohérence. Sinon, elle crée/actualise les tables.

```bash
# Générer les migrations à partir du schéma (si modifié)
pnpm db:generate

# Appliquer les migrations
pnpm db:migrate

# OU pousser directement le schéma (sans fichiers de migration)
pnpm db:push
```

Pour inspecter la base via une interface graphique :

```bash
pnpm db:studio
```

---

## 10. Lancer l'application

```bash
# Mode développement
pnpm dev

# Mode production
pnpm build
pnpm start
```

L'application est accessible sur `http://localhost:3000`.

---

## 11. Connexion par défaut

Un compte administrateur "seed" est défini via les variables d'environnement
`ADMIN_EMAIL` / `ADMIN_PASSWORD` (voir `src/lib/auth.ts`). Connectez-vous sur
`/login` avec ces identifiants pour accéder au tableau de bord avec le rôle `admin`.

---

## 12. Accès aux outils d'administration

| Outil | URL | Identifiants |
|-------|-----|---------------|
| Application | `http://localhost:3000` | `ADMIN_EMAIL` / `ADMIN_PASSWORD` |
| pgAdmin | `http://localhost:${PGADMIN_PORT}` (5050) | `PGADMIN_DEFAULT_EMAIL` / `PGADMIN_DEFAULT_PASSWORD` |
| PostgreSQL | `localhost:${DB_PORT}` (5435) | `POSTGRES_USER` / `POSTGRES_PASSWORD` |

---

## 13. Checklist rapide

- [ ] `.env` configuré avec les bonnes valeurs pour l'environnement cible
- [ ] `docker-compose up -d` (PostgreSQL/PostGIS + pgAdmin démarrés)
- [ ] Dump de la base exporté depuis la source (`pg_dump -Fc`)
- [ ] Dump restauré sur la base cible (`pg_restore` ou `psql`)
- [ ] `pnpm install`
- [ ] `pnpm db:migrate` ou `pnpm db:push` (vérification du schéma)
- [ ] `pnpm build && pnpm start` (ou `pnpm dev`)
- [ ] Connexion testée avec le compte admin
- [ ] Carte interactive et statistiques fonctionnelles (`/map`, `/`)
