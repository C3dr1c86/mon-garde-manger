# CLAUDE.md — Mon Garde-Manger

Ce fichier résume le contexte du projet. Le relire avant toute modification.

## Objectif

Application web **PWA mobile-first** pour gérer le contenu des placards de la maison :

- produits avec quantité et date de péremption ;
- scan de code-barres avec récupération automatique des infos produit (Open Food Facts) ;
- suggestions de recettes à partir du stock (IA), en priorité avec les produits bientôt périmés.

Usage personnel/familial, **auto-hébergé avec Docker**, exposé sur Internet **uniquement via Cloudflare Tunnel**.
Interface **100 % en français**.

## Stack

| Rôle | Choix |
|---|---|
| Backend, BDD, auth | PocketBase (un seul binaire/conteneur, SQLite) |
| Frontend | SvelteKit (Svelte 5) en PWA, mobile-first |
| Scanner | html5-qrcode (repli : @zxing/browser) |
| Infos produits | API Open Food Facts, avec un User-Agent personnalisé |
| Recettes | API IA appelée **côté serveur uniquement** (clé dans `.env`) |
| Déploiement | Docker Compose + service `cloudflared` (token dans `.env`) |

### Architecture (validée)

```
Navigateur ──HTTPS──▶ Cloudflare ──tunnel──▶ cloudflared ──▶ pocketbase:8090
                                                              ├─ /                → app SvelteKit (fichiers statiques, pb_public)
                                                              ├─ /api/...         → API PocketBase (auth, données)
                                                              ├─ /api/off/:code   → hook : proxy Open Food Facts (jalon 4)
                                                              └─ /api/recipes     → hook : appel IA (jalon 7)
```

- SvelteKit en **SPA** (`adapter-static`, `fallback: 'index.html'`, `ssr = false`).
- Le code serveur tourne dans des **hooks PocketBase** (`pocketbase/pb_hooks/*.pb.js`, moteur JS intégré, pas Node ni npm).
- **Une seule origine** : le client PocketBase utilise l'URL relative `'/'`. En dev, Vite redirige `/api` et `/_` vers PocketBase.
- Production : 2 conteneurs (`pocketbase` + `cloudflared`), aucun port publié.

## Arborescence

```
mon-garde-manger/
├── CLAUDE.md, README.md
├── Dockerfile                 # étape « pocketbase » (+ build du frontend au jalon 6)
├── docker-compose.dev.yml     # dev : pocketbase + web (Vite)
├── scripts/pocketbase-dev.sh  # PocketBase en dev sans Docker
├── .bin/                      # (ignoré) binaire PocketBase local
├── data/                      # (ignoré) pb_data : base SQLite et fichiers
├── pocketbase/
│   ├── pb_migrations/         # schéma des collections, versionné
│   └── pb_hooks/              # code serveur (OFF, recettes)
└── web/                       # SvelteKit 3 / Svelte 5 (runes), JavaScript
    └── src/
        ├── app.html, app.css  # page HTML (lang="fr") et styles globaux
        ├── lib/pocketbase.js  # client PocketBase unique
        ├── lib/session.svelte.js  # état de connexion réactif (connecter, deconnecter, rafraichirSession)
        └── routes/
            ├── +layout.js     # SPA (ssr = false) + garde de route → /connexion
            ├── +layout.svelte # en-tête, déconnexion, rafraîchissement du jeton au démarrage
            ├── +page.svelte   # accueil
            └── connexion/     # page de connexion
```

Conventions frontend : JavaScript (pas TypeScript), imports internes via `#lib/...`, Svelte 5 en mode runes (`$state`, `$props`…), textes et noms de variables métier en français.

## Modèle de données (collections PocketBase)

**products** — catalogue de produits
- `barcode` (texte, unique quand renseigné)
- `name` (texte, requis)
- `brand` (texte)
- `image_url` (URL)
- `nutriscore` (texte : a, b, c, d, e ou vide)
- `quantity_label` (texte, ex. « 500 g »)

**stock_items** — ce qu'il y a réellement dans les placards
- `product` (relation → products, requis)
- `quantity` (nombre)
- `unit` (texte, ex. « pièce », « g », « ml »)
- `expiry_date` (date)
- `location` (choix : `placard`, `frigo`, `congelateur`, `cave`, `autre`)
- `notes` (texte)

**users** — collection d'authentification PocketBase.

Accès à toutes les collections **réservé aux utilisateurs authentifiés**.

## Règles du projet

1. **Aucun secret dans le code.** Tout dans `.env` (ignoré par Git). `.env.example` documente chaque variable, sans valeur réelle.
2. **Les clés API ne sont jamais envoyées au navigateur.** Les appels à l'API IA passent par le serveur.
3. **Code simple et commenté**, pas de sur-ingénierie. Pas de dépendance sans raison claire.
4. **Accessibilité** : contrastes suffisants (WCAG AA), chaque champ a un `<label>`, cibles tactiles ≥ 44 × 44 px, l'information n'est jamais portée par la couleur seule (badge = couleur + texte).
5. **Production** : aucun port exposé sur l'hôte. Seul `cloudflared` donne accès à l'application.
6. **Données persistantes** dans `./data` (monté dans le conteneur PocketBase).
7. Expliquer brièvement les choix techniques importants ; signaler toute consigne qui semble être une mauvaise idée.

## Méthode de travail

- Un jalon à la fois, dans l'ordre du plan.
- À la fin de chaque jalon : commit Git avec un message clair, résumé, instructions de test précises, puis **attendre la validation** avant le jalon suivant.

Jalons :
1. Squelette (PocketBase + SvelteKit) + `docker-compose.dev.yml`
2. Collections PocketBase, règles d'accès, authentification
3. CRUD du stock, tri par péremption, badges (vert ok / orange < 7 jours / rouge périmé), filtres par emplacement, recherche
4. Scanner + Open Food Facts + formulaire pré-rempli + produit introuvable (saisie manuelle)
5. PWA (manifest, icônes, service worker, stock consultable hors ligne)
6. Dockerfiles de production, `docker-compose.yml` avec cloudflared, `.env.example`, README de déploiement
7. Page Recettes via IA (priorité aux produits bientôt périmés, réponse JSON structurée, appel côté serveur)
8. Relecture globale (bugs, sécurité, accessibilité)

## Commandes utiles

Environnement de Cédric : **Mac sans Docker** pour développer ; **Docker sur NAS Ugreen** (déjà avec cloudflared) pour la production.

```bash
# Développement sur le Mac, sans Docker (app : http://localhost:5173, admin : http://localhost:8090/_/)
./scripts/pocketbase-dev.sh                      # terminal 1 : PocketBase (binaire local dans .bin/)
cd web && npm install && npm run dev             # terminal 2 : frontend Vite
.bin/pocketbase superuser upsert admin@exemple.fr 'MotDePasse' --dir data/pb_data
cd web && npm run build                          # build statique dans web/build
# Comptes de la famille : admin → collection « users » → « New record » (cocher « verified »)

# Développement avec Docker (machine équipée de Docker)
docker compose -f docker-compose.dev.yml up --build
docker compose -f docker-compose.dev.yml exec pocketbase \
  /pb/pocketbase superuser upsert admin@exemple.fr 'MotDePasse' --dir /pb/pb_data

# Production (jalon 6)
docker compose up -d --build
docker compose logs -f
```

## Décisions

- **Un seul conteneur applicatif** (PocketBase sert l'API, l'admin et le frontend statique) : une seule origine, pas de CORS, un seul nom d'hôte dans le tunnel.
- **SPA plutôt que SSR** : app privée derrière une connexion, donc pas besoin de référencement ; une app statique fonctionne mieux hors ligne.
- **Code serveur dans les hooks PocketBase** : la clé IA et le User-Agent Open Food Facts restent côté serveur, sans conteneur Node supplémentaire.
- **Schéma = migrations JS** (`pocketbase/pb_migrations/`) : ne pas modifier le schéma dans l'admin sans créer la migration correspondante. Règle d'accès commune : `@request.auth.id != "" && @request.auth.collectionName = "users"`.
- **Garde de route = confort, pas sécurité** : la protection réelle est dans les règles d'accès PocketBase. Au démarrage, `authRefresh` prolonge la session et déconnecte si le serveur refuse le jeton (401/403/404), mais pas en cas de panne réseau (hors ligne).
- **Adresse de retour après connexion** : uniquement un chemin interne (`/…`, pas `//…`) pour éviter une redirection vers un autre site ; repli sur `/` si la page n'existe pas (SvelteKit 3 refuse `goto` vers une route inconnue).
- **Suppression d'un produit encore en stock refusée** (`cascadeDelete: false` sur `stock_items.product`).
- **Stock partagé** par tous les comptes (usage familial, un seul foyer). Inscription publique désactivée : comptes créés par l'administrateur.
- **`barcode` unique seulement quand il est renseigné** (index partiel) : plusieurs produits saisis à la main peuvent ne pas avoir de code-barres.
- **Hors ligne = consultation seule** du dernier stock chargé (pas de synchronisation d'écritures).
- **IA : API Anthropic (Claude)**, modèle configurable dans `.env`.
- **PocketBase v0.40.6 épinglée** dans le `Dockerfile` (`ARG PB_VERSION`).
- **Dev sur le Mac sans Docker** (`scripts/pocketbase-dev.sh`) : PocketBase est un simple binaire ; le script lit la version dans le `Dockerfile` pour rester aligné avec la prod. La cible de production est le NAS Ugreen (Docker + cloudflared).
- **Dev Docker** : ports liés à `127.0.0.1` uniquement ; `node_modules` du conteneur dans un volume anonyme (binaires Linux et macOS différents).
- **Caméra et HTTPS** : `getUserMedia` exige HTTPS (sauf `localhost`). Le test du scanner sur téléphone (jalon 4) nécessitera du HTTPS en dev.
- À traiter au jalon 8 : restreindre `--origins` (CORS, `*` par défaut), vérifier la somme de contrôle du binaire PocketBase, exécuter le conteneur sans root.
