# CLAUDE.md — Mon Garde-Manger

Ce fichier résume le contexte du projet. Le relire avant toute modification.

## Objectif

Application web **PWA mobile-first** pour gérer le contenu des placards de la maison :

- produits avec quantité et date de péremption ;
- scan de code-barres avec récupération automatique des infos produit (Open Food Facts) ;
- suggestions de recettes à partir du stock (IA), en priorité avec les produits bientôt périmés ;
- import de recettes (lien d'un site ou texte collé) et comparaison des ingrédients avec le stock.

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
                                                              ├─ /api/recipes     → hook : appel IA (jalon 7)
                                                              └─ /api/recipes/import → hook : lecture d'une recette sur un site (jalon 9)
```

- SvelteKit en **SPA** (`adapter-static`, `fallback: 'index.html'`, `ssr = false`).
- Le code serveur tourne dans des **hooks PocketBase** (`pocketbase/pb_hooks/*.pb.js`, moteur JS intégré, pas Node ni npm).
- **Une seule origine** : le client PocketBase utilise l'URL relative `'/'`. En dev, Vite redirige `/api` et `/_` vers PocketBase.
- Production : 2 conteneurs (`pocketbase` + `cloudflared`), aucun port publié.

## Arborescence

```
mon-garde-manger/
├── CLAUDE.md, README.md
├── Dockerfile                 # 3 étapes : web (build Node) → pocketbase (binaire vérifié SHA-256, sert au dev) → production (défaut)
├── docker-compose.yml         # PRODUCTION : pocketbase + cloudflared, aucun port publié
├── docker-compose-ugos.yml    # même chose pour un « Projet » Docker UGOS (à coller, valeurs à remplacer, sans .env ni build)
├── docker-compose.dev.yml     # dev : pocketbase + web (Vite)
├── docker/demarrage.sh        # ENTRYPOINT : chown de /pb/pb_data puis su-exec → PocketBase sans root
├── docker/test-image.sh       # test de démarrage de l'image (lancé par GitHub Actions avant publication)
├── .env.example               # APP_URL, CLOUDFLARE_TUNNEL_TOKEN, OFF_CONTACT, ANTHROPIC_API_KEY, ANTHROPIC_MODEL
├── .github/workflows/docker-build.yml  # tag v*.*.* → image ghcr.io/c3dr1c86/mon-garde-manger
├── scripts/pocketbase-dev.sh  # PocketBase en dev sans Docker (lit ANTHROPIC_* dans .env)
├── scripts/generer-icones.py  # régénère web/static/icons/*.png (Pillow)
├── .bin/                      # (ignoré) binaire PocketBase local
├── data/                      # (ignoré) pb_data : base SQLite et fichiers
├── pocketbase/
│   ├── pb_migrations/         # schéma des collections + réglages de sécurité (limites de débit, IP Cloudflare), versionnés
│   └── pb_hooks/              # code serveur : off.pb.js (/api/off/{code}) + off_outils.js (require), recettes.pb.js (POST /api/recipes) + recettes_outils.js, import.pb.js (POST /api/recipes/import) + import_outils.js, cache.pb.js (en-têtes Cache-Control), securite.pb.js (en-têtes de sécurité)
└── web/                       # SvelteKit 3 / Svelte 5 (runes), JavaScript
    ├── static/                # manifest.json, favicon.svg, icons/ (192, 512, maskable, apple-touch)
    └── src/
        ├── app.html, app.css  # page HTML (lang="fr", manifeste, icônes) et styles globaux
        ├── service-worker.js  # cache de la coquille de l'app (jamais l'API)
        ├── lib/
        │   ├── pocketbase.js        # client PocketBase unique (autoCancellation désactivée)
        │   ├── session.svelte.js    # état de connexion réactif (connecter, deconnecter, rafraichirSession)
        │   ├── stock.js             # accès aux données : chargerStock, creerArticle, trouverOuCreerProduit…
        │   ├── peremption.js        # calculs de dates (+ peremption.test.js, Vitest)
        │   ├── emplacements.js      # emplacements (= valeurs du select PocketBase) et unités proposées
        │   ├── erreurs.js           # messageErreur (FR), echecChargement (pour les load)
        │   ├── format.js            # formaterQuantite (« 0,5 kg »)
        │   ├── horsligne.js         # copie locale du dernier stock (localStorage), effacée à la déconnexion
        │   ├── pwa.svelte.js        # état en ligne/hors ligne + « Nouvelle version disponible »
        │   ├── recettes.js          # demanderRecettes (POST /api/recipes), copie locale des dernières recettes (+ recettes.test.js)
        │   ├── mesrecettes.js       # « Mes recettes » (collection recipes), import par lien, copie hors ligne
        │   ├── correspondance.js    # ingrédients ↔ stock, sans IA (+ correspondance.test.js ; import_outils.test.js teste le hook)
        │   └── components/          # BadgePeremption, ChampsArticle (formulaire partagé), Scanner (caméra), AvisCopie (avis hors ligne)
        └── routes/
            ├── +layout.js           # SPA (ssr = false) + garde de route → /connexion
            ├── +layout.svelte       # en-tête, barre d'onglets du bas, rafraîchissement du jeton
            ├── +error.svelte        # page d'erreur en français
            ├── +page.js/.svelte     # liste du stock : tri, badges, filtres, recherche
            ├── ajouter/             # (hors ligne : page d'erreur explicite) ajout : code-barres (scan ou saisie) → fiche pré-remplie, ou saisie manuelle
            ├── article/[id]/        # détail : −1/+1, modifier, supprimer (confirmation en 2 temps)
            ├── recettes/            # Mes recettes (liste + « X sur Y en stock ») ; idees/ = IA ; importer/ = lien ou texte ; [id]/ = comparaison avec le stock
            └── connexion/           # page de connexion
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

**recipes** — recettes importées (partagées par la famille)
- `title` (texte, requis), `source_url` (URL), `servings` (texte)
- `ingredients` (JSON : `[{ texte, produit }]`, `produit` = `''` automatique, id d'un produit, ou `'-'` « pas en stock »)
- `steps` (JSON : liste de textes)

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
9. Import de recettes + comparaison avec le stock

## Commandes utiles

Environnement de Cédric : **Mac sans Docker** pour développer ; **Docker sur NAS Ugreen** (déjà avec cloudflared) pour la production.

```bash
# Développement sur le Mac, sans Docker (app : http://localhost:5173, admin : http://localhost:8090/_/)
./scripts/pocketbase-dev.sh                      # terminal 1 : PocketBase (binaire local dans .bin/)
cd web && npm install && npm run dev             # terminal 2 : frontend Vite
cd web && npm run dev:telephone                  # HTTPS auto-signé + réseau local (caméra sur téléphone)
OFF_CONTACT=… ./scripts/pocketbase-dev.sh        # contact facultatif dans le User-Agent Open Food Facts
.bin/pocketbase superuser upsert admin@exemple.fr 'MotDePasse' --dir data/pb_data
cd web && npm run build                          # build statique dans web/build
cd web && npm test                               # tests unitaires (Vitest)
# Comptes de la famille : admin → collection « users » → « New record » (cocher « verified »)

# Développement avec Docker (machine équipée de Docker)
docker compose -f docker-compose.dev.yml up --build
docker compose -f docker-compose.dev.yml exec pocketbase \
  /pb/pocketbase superuser upsert admin@exemple.fr 'MotDePasse' --dir /pb/pb_data

# Production (sur le NAS, voir README « Mise en production »)
git tag v1.x.y && git push origin v1.x.y       # sur le Mac : GitHub Actions publie l'image sur ghcr.io
cp .env.example .env && docker compose pull && docker compose up -d   # sur le NAS
docker compose exec pocketbase /pb/pocketbase superuser upsert admin@exemple.fr 'MotDePasse' --dir /pb/pb_data
docker compose logs -f
```

## État d'avancement et reprise

| Jalon | État | Commit |
|---|---|---|
| 1. Squelette + dev | ✅ validé | `ebe4aca`, `ab78a0c` (script dev sans Docker) |
| 2. Collections, règles, auth | ✅ validé | `41b73f1` |
| 3. CRUD stock, tri, badges, filtres, recherche | ✅ validé | `0777be6` |
| 4. Scanner + Open Food Facts | ✅ validé | `12f2ae3` |
| 5. PWA | ✅ validé | `bc03837`, `f07d0ab` (proxy Vite) |
| 6. Production Docker + cloudflared | ✅ validé (déployé sur le NAS par Projet UGOS, testé sur iPhone : installation, scanner, hors ligne) | `c2d0ff9` → `12a8027`, tag `v1.0.0` |
| 7. Recettes IA | ✅ validé sous réserve (testé avec un faux serveur Anthropic ; **essai avec une vraie clé à faire** quand Cédric aura du crédit) | `516f228`, tag `v1.1.0` |
| 8. Relecture globale | 🧪 à valider (déploiement sur le NAS + Cloudflare Access ; v1.2.0 non publiée : test CI cassé, corrigé en v1.2.1) | `903208e`, `02f9447` |
| 9. Import de recettes + comparaison au stock | 🧪 à valider | tag `v1.3.0` (voir `git log`) |

**Pour reprendre une session :**
1. Lire ce fichier, puis `git log --oneline` dans `~/Documents/claude/mon-garde-manger`.
2. Demander à Cédric si le jalon en attente est validé avant de commencer le suivant.
3. Environnement de travail de Claude (depuis le jalon 4) : directement sur le Mac (Claude Code, app de bureau). Pour tester sans toucher à `data/`, lancer une 2e instance PocketBase sur une base vide dans un dossier temporaire (port 8091, superuser créé par `superuser upsert`, utilisateur créé via l'API) et un Vite de test (`PB_URL=http://127.0.0.1:8091 npx vite dev --port 5174 --strictPort --bypass-lock`). Le panneau navigateur de Claude bloque la caméra : le scan réel se teste sur le téléphone de Cédric.
4. Commit : `git -c user.name="Cédric Mauguin" -c user.email="C3dr1c86@users.noreply.github.com" commit` (identité non enregistrée dans le dépôt).
5. Envoi : `git push` (remote SSH `git@github.com:C3dr1c86/mon-garde-manger.git`, clé dédiée `~/.ssh/id_ed25519_github` déclarée sur GitHub). Nouvelle version déployable : `git tag vX.Y.Z && git push origin vX.Y.Z` → GitHub Actions publie l'image (publique) sur ghcr.io. `v1.0.0` = jalon 6.

**Reste à faire pour le jalon 7 :** premier essai avec une vraie clé Anthropic (`.env` sur le Mac, puis projet UGOS). En cas d'échec, lire le détail dans les journaux du conteneur (« Erreur de l'API Anthropic ») et corriger `recettes_outils.js`.

**Tests PWA automatisés** (jalon 5) : le panneau navigateur de Claude refuse les service workers ; on pilote un Chrome headless isolé (`--headless=new --remote-debugging-port=9333 --user-data-dir=<dossier temporaire>`) via le protocole DevTools depuis un petit script Node (WebSocket natif), contre un PocketBase de test qui sert `web/build` (`--publicDir=web/build`), puis on coupe ce serveur pour tester le hors-ligne. `Page.getInstallabilityErrors` vérifie l'installabilité.

## Décisions

- **Un seul conteneur applicatif** (PocketBase sert l'API, l'admin et le frontend statique) : une seule origine, pas de CORS, un seul nom d'hôte dans le tunnel.
- **SPA plutôt que SSR** : app privée derrière une connexion, donc pas besoin de référencement ; une app statique fonctionne mieux hors ligne.
- **Code serveur dans les hooks PocketBase** : la clé IA et le User-Agent Open Food Facts restent côté serveur, sans conteneur Node supplémentaire.
- **Schéma = migrations JS** (`pocketbase/pb_migrations/`) : ne pas modifier le schéma dans l'admin sans créer la migration correspondante. Règle d'accès commune : `@request.auth.id != "" && @request.auth.collectionName = "users"`.
- **Garde de route = confort, pas sécurité** : la protection réelle est dans les règles d'accès PocketBase. Au démarrage, `authRefresh` prolonge la session et déconnecte si le serveur refuse le jeton (401/403/404), mais pas en cas de panne réseau (hors ligne).
- **Adresse de retour après connexion** : uniquement un chemin interne (`/…`, pas `//…`) pour éviter une redirection vers un autre site ; repli sur `/` si la page n'existe pas (SvelteKit 3 refuse `goto` vers une route inconnue).
- **Stock chargé en entier puis filtré/trié dans le navigateur** (`getFullList` + `expand: 'product'`) : quelques centaines d'articles au plus, recherche instantanée, prépare le hors-ligne (jalon 5). Tri en JS car PocketBase mettrait les dates vides en premier.
- **Dates de péremption = dates de calendrier** : on ne manipule que « AAAA-MM-JJ » (10 premiers caractères de la date PocketBase), stockée en `AAAA-MM-JJ 00:00:00.000Z`. Jamais de `new Date(chaîne)` pour comparer (décalage de fuseau). Seuils : périmé < 0 j, bientôt 0 à 6 j (orange), ok ≥ 7 j.
- **Données de page via `load` (+page.js)** et `echecChargement()` → +error.svelte en français.
- **Produits** : à l'ajout manuel, on réutilise un produit de même nom (+ même marque si saisie) plutôt que de créer un doublon. Supprimer un article ne supprime pas le produit (catalogue réutilisable au scan).
- **Recherche** : insensible à la casse et aux accents (`normaliser`), chaque mot doit apparaître dans nom, marque ou notes.
- **Accessibilité** : filtres et emplacements = vrais boutons radio stylés en pastilles ; badges = couleur + texte ; nombre de résultats annoncé (`aria-live`) ; suppression confirmée sans `confirm()` du navigateur.
- **SvelteKit 3** : `goto` vers une route inconnue lève une erreur (`navigation_route_missing`) ; `$app/state` (pas `$app/stores`) ; imports internes via `#lib/...`.
- **Suppression d'un produit encore en stock refusée** (`cascadeDelete: false` sur `stock_items.product`).
- **Stock partagé** par tous les comptes (usage familial, un seul foyer). Inscription publique désactivée : comptes créés par l'administrateur.
- **`barcode` unique seulement quand il est renseigné** (index partiel) : plusieurs produits saisis à la main peuvent ne pas avoir de code-barres.
- **Hors ligne = consultation seule** du dernier stock chargé (pas de synchronisation d'écritures).
- **PWA sans dépendance** : service worker natif de SvelteKit 3 (`src/service-worker.js`, enregistré automatiquement ; SvelteKit 3 a supprimé `$service-worker` → `immutable`/`assets` de `$app/manifest`, `version` de `$app/environment`, `self` de `$app/service-worker`). Pas de vite-plugin-pwa ni Workbox.
- **Service worker = coquille seulement** : précache de `/` (index.html) + fichiers du build + `static/` ; pages ouvertes en « réseau d'abord, coquille en secours » ; **`/api/` et `/_/` jamais interceptés**. Les données hors ligne sont gérées par l'app (`horsligne.js`) : copie du dernier `getFullList` du stock dans `localStorage` (`garde-manger:stock`), relue seulement sur erreur réseau (statut 0), avec sa date affichée (`AvisCopie`). Effacée quand le jeton disparaît (déconnexion ou session révoquée).
- **Mises à jour de l'app** : la nouvelle version attend (pas de `skipWaiting` automatique) ; bandeau « Nouvelle version disponible → Mettre à jour » (`SKIP_WAITING` puis rechargement sur `controllerchange`). Vérification à chaque retour au premier plan (`reg.update()`).
- **Proxy Vite de l'admin = `'/_/'` (avec la barre finale)** : `'/_'` attrapait aussi `/_app/…` (fichiers du build) et cassait `vite preview` (page blanche).
- **Manifeste en `manifest.json`** (et non `.webmanifest`) : PocketBase servait `.webmanifest` en `text/plain`.
- **Icône** : bocal crème à couvercle doré sur fond vert `#2f6b3a` ; PNG générés par `scripts/generer-icones.py`, favicon SVG du même dessin. Version « maskable » avec le motif dans la zone sûre.
- **IA : API Anthropic (Claude)**, modèle configurable dans `.env`.
- **Recettes (jalon 7)** : `POST /api/recipes` (collection `users`), corps `{ personnes 1–12, envie ≤ 200 car. }`. Le **serveur lit le stock lui-même** (le navigateur n'envoie pas la liste) : quantité > 0, produits déjà périmés exclus, tri par date (sans date à la fin), 80 produits max, identifiants courts `i1…`. Appel HTTP brut (`$http.send`, pas de SDK possible dans le JSVM) à `/v1/messages`, `anthropic-version: 2026-10-21`, modèle `ANTHROPIC_MODEL` (défaut `claude-opus-5-5`), `output_config: { effort: 'low', format: json_schema }`, `fallbacks: 'default'` + bêta `server-side-fallback-2026-07-01` (seulement pour les modèles qui l'acceptent), timeout 90 s (Cloudflare coupe à 100 s). Réponse revérifiée (`verifierReponse`) : textes bornés, recettes sans étapes ignorées, `ids_stock` inconnus ignorés puis remplacés par nom + jours restants. Erreurs : 400 stock vide, 502 erreur/refus/réponse inutilisable, 503 clé absente ou API saturée ; détail dans les journaux, jamais la clé. `ANTHROPIC_BASE_URL` = faux serveur pour les tests. Valeur d'exemple `COLLER_ICI…` traitée comme « pas de clé ».
- **Dernières recettes** : copie dans `localStorage` (`garde-manger:recettes`), lisible hors ligne, effacée à la déconnexion. Onglet « Recettes » = 3e onglet de la barre du bas.
- **PocketBase v0.40.6 épinglée** dans le `Dockerfile` (`ARG PB_VERSION`).
- **Dev sur le Mac sans Docker** (`scripts/pocketbase-dev.sh`) : PocketBase est un simple binaire ; le script lit la version dans le `Dockerfile` pour rester aligné avec la prod. La cible de production est le NAS Ugreen (Docker + cloudflared).
- **Dev Docker** : ports liés à `127.0.0.1` uniquement ; `node_modules` du conteneur dans un volume anonyme (binaires Linux et macOS différents).
- **Caméra et HTTPS** : `getUserMedia` exige HTTPS (sauf `localhost`). En dev : `npm run dev:telephone` (`VITE_HTTPS=1` active `@vitejs/plugin-basic-ssl`, `--host` ouvre au réseau local). En production, Cloudflare fournit le HTTPS.
- **Open Food Facts via le serveur** (`GET /api/off/{code}`, réservé à la collection `users`) : 1) catalogue `products` d'abord (pas d'appel réseau, garde les corrections de la famille), 2) sinon OFF API v2 avec `fields=` limités, timeout 10 s, 3) mise en cache dans `products` si OFF donne un nom. Réponses : 200 (`source` = `catalogue` | `openfoodfacts`, `id` vide si pas de nom), 400 code invalide (8–14 chiffres), 404 introuvable, 502 OFF en panne. Contact du User-Agent dans la variable `OFF_CONTACT` (rien de personnel dans le code).
- **Hooks PocketBase isolés** : chaque gestionnaire s'exécute dans son propre contexte et ne voit pas les variables du fichier ; les outils partagés sont dans `off_outils.js` (pas `.pb.js`), chargé par `require(`${__hooks}/off_outils.js`)` DANS le gestionnaire. PocketBase recharge les hooks tout seul quand le fichier change.
- **Ajout avec code-barres** : produit trouvé → nom/marque pré-remplis, et si on les modifie, le produit du catalogue est corrigé. Introuvable → saisie manuelle et le code est enregistré sur le produit (un produit de même nom sans code reçoit ce code ; un produit de même nom avec un autre code n'est pas réutilisé).
- **Scanner** : html5-qrcode **épinglée en 2.3.8** (la 2.3.9, publiée en déc. 2026 après 3 ans et demi sans version, n'a pas été retenue par prudence), chargée par import dynamique (≈ 360 Ko seulement à l'ouverture du scanner), formats EAN-13/EAN-8/UPC-A/UPC-E, `BarcodeDetector` natif si disponible. La caméra s'éteint à la fermeture du composant. Saisie manuelle des chiffres toujours possible.
- **Images produits** chargées directement depuis Open Food Facts (`referrerpolicy="no-referrer"`), en https uniquement.
- **Production (jalon 6)** : image unique multi-étapes (Node seulement pour compiler) ; `docker-compose.yml` = `pocketbase` + `cloudflared` sur un réseau `interne`, **aucun `ports:`** ; le tunnel pointe vers `http://pocketbase:8090` ; tunnel **dédié** (pas celui de n8n) pour l'isolation. Images épinglées : `node:22-alpine` (build), `alpine:3.24`, `cloudflare/cloudflared:2026.11.2`.
- **Binaire PocketBase vérifié** au build : sommes SHA-256 amd64/arm64 inscrites dans le `Dockerfile` (à mettre à jour avec `PB_VERSION`). Fait au jalon 6 plutôt qu'au 8.
- **CORS** : `--origins=${APP_URL}` en production (fait au jalon 6). En dev, `*` (même origine via le proxy Vite de toute façon).
- **Cache HTTP (`cache.pb.js`)** : `/_app/immutable/*` = 1 an `immutable` ; tout le reste de pb_public (`index.html`, `service-worker.js`, manifeste, icônes) = `no-cache` ; un fichier `/_app/…` absent renvoie un vrai 404 `no-store` (sinon repli SPA = index.html en 200, que Cloudflare garderait un an). Le dossier public est lu dans `$os.args` (`--publicDir`).
- **Pas de Docker sur le Mac** : l'image est construite par GitHub Actions (premier build réussi le 9 déc. 2026, image publique sur ghcr.io).
- **Production** : base du NAS repartie de zéro (les données de dev du Mac n'ont pas été transférées). Premier administrateur créé par le lien `pbinstal` des journaux du conteneur. Sur iPhone, installation par Safari → Partager → « Sur l'écran d'accueil » (pas de bouton Installer sur iOS).
- **Déploiement comme le projet inventaire** : dépôt GitHub public `C3dr1c86/mon-garde-manger` ; un tag `v*.*.*` déclenche `.github/workflows/docker-build.yml`, qui publie `ghcr.io/c3dr1c86/mon-garde-manger:latest` (amd64) ; le NAS fait `git clone` puis `git pull && docker compose pull && docker compose up -d`. `build:` reste dans le compose en secours (`--build`). `.env` et `data/` restent sur le NAS, hors Git.
- **NAS = Projet Docker UGOS** (méthode de Cédric, comme l'inventaire) : `docker-compose-ugos.yml` collé dans UGOS, image ghcr.io, volume absolu `"/volume1/docker/mon garde manger/data/pb_data"` (espaces → guillemets), `container_name` fixes (`garde-manger-pocketbase`, `garde-manger-cloudflared`). Valeurs secrètes remplacées dans UGOS seulement (placeholders dans Git). Garder ce fichier aligné avec `docker-compose.yml`.
- **⚠️ iCloud** : `~/Documents` est synchronisé par iCloud, qui crée des doublons (`data 2.db-wal`, `… 2.js` dans node_modules). Conseillé à Cédric de déplacer le projet hors de Documents (non fait, sa décision).
- **Jalon 8 — conteneur sans root** : `ENTRYPOINT docker/demarrage.sh` (démarre en root seulement pour `chown -R` de `/pb/pb_data` si un fichier n'appartient pas à `pocketbase`, puis `exec su-exec pocketbase`) ; utilisateur `pocketbase` UID/GID 10001 (aucun compte du NAS). Reprend sans intervention les données créées en root par les versions ≤ 1.1.0. Compose : `no-new-privileges`, `cap_drop: ALL`, `cap_add` CHOWN/SETUID/SETGID/DAC_OVERRIDE pour pocketbase (rien pour cloudflared). Le `command:` de Compose est passé à l'ENTRYPOINT. Pas de `read_only` (non testable sans Docker sur le Mac).
- **Test de l'image en CI** : `.github/workflows/docker-build.yml` construit (`load: true`), lance `docker/test-image.sh` (healthy, UID 10001, données root reprises, en-têtes, 401 sur /api/recipes), puis publie. Une image cassée n'est jamais publiée. C'est le seul test Docker possible (pas de Docker sur le Mac).
- **CSP** : dans l'app (`kit.csp`, mode `hash`, dans `web/vite.config.js`) → balise `<meta>` avec l'empreinte du script de démarrage de SvelteKit ; `img-src` = self, data:, blob:, `images.openfoodfacts.org`, `static.openfoodfacts.org` ; `connect-src 'self'` ; `style-src 'unsafe-inline'` (attributs style de Svelte et html5-qrcode). `securite.pb.js` ajoute en en-tête ce qu'une `<meta>` ne peut pas porter : `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` (caméra = self), HSTS 180 j (sans includeSubDomains : autres sous-domaines de laboguin.com). Pas de CSP ajoutée sur `/_/` (l'admin a la sienne).
- **Limites de débit + IP réelle** (migration `1796800000_reglages_securite.js`) : `trustedProxy.headers = ['CF-Connecting-IP']` (sûr car seul cloudflared joint PocketBase) ; règles `*:auth` 10/60 s, `POST /api/recipes` 5/60 s, `*:create` 30/10 s, `/api/` 300/10 s. 429 traduit dans `messageErreur`. Testé.
- **Cloudflare Access** (à faire par Cédric, documenté dans le README) : une application avec deux chemins, `_/` et `api/collections/_superusers` (sinon la connexion superuser reste attaquable par l'API).
- **Corrections du jalon 8** : adresse de retour refusant `\` (open redirect), double appui sur −1/+1 ignoré pendant l'enregistrement, focus sur « Idées proposées » après une recherche de recettes (le titre n'existait pas encore au moment du focus).
- **Non retenu** : `--encryptionEnv` (chiffre seulement les réglages, ex. mot de passe SMTP : rien de sensible aujourd'hui ; ajouterait une clé de plus à ne pas perdre).
- **Test CI de l'image** : `docker top` exige la colonne `pid` (`-eo pid,uid,comm`) ; le dossier de test appartient à l'UID 10001 → `sudo stat`. Les échecs sont écrits en `::error::` (annotations lisibles sans connexion via l'API publique `check-runs/{id}/annotations`, les journaux demandent une connexion).
- **Jalon 9 — import de recettes sans IA** : `POST /api/recipes/import { url }` (collection `users`, 20/min) télécharge la page (15 s) et lit le bloc JSON-LD schema.org `Recipe` (tableaux, `@graph`, `HowToSection`, entités HTML) ; renvoie seulement `{ titre, portions, ingredients, etapes, source_url }`. Testé sur Marmiton, 750g, Journal des Femmes, Cuisine AZ. 422 si aucune recette, 502 si le site refuse. **Anti-SSRF** (`adresseAutorisee`) : http(s) seulement, pas d'IP en chiffres, de nom sans point, de domaine local (.local, .lan, .home…), de port autre que 80/443, ni d'identifiants dans l'URL. Limite connue : un nom de domaine public qui pointerait vers une IP locale n'est pas détecté (le JSVM ne permet pas de résoudre le DNS avant l'appel) ; risque faible, la réponse n'est jamais renvoyée brute.
- **Rien n'est enregistré par l'import** : le formulaire est pré-rempli et modifiable ; l'enregistrement passe par le SDK (collection `recipes`). La saisie par texte collé (une ligne par ingrédient/étape) n'utilise pas le serveur.
- **Comparaison au stock dans le navigateur** (`correspondance.js`) : mots normalisés (accents, casse, « œ », pluriel s/x, petits mots et quantités retirés) ; un produit correspond si le **premier mot important de son nom** est dans la ligne ; à égalité, le plus de mots communs puis la date la plus proche. Statuts : En stock, Périmé (seulement des articles périmés), À acheter, De base (sel, poivre, eau). Quantités non comparées. Corrections manuelles enregistrées dans `ingredients[i].produit` (pour toute la famille). « Copier la liste de courses » (presse-papiers).
- **Onglet Recettes** : `/recettes` = Mes recettes ; idées IA déplacées en `/recettes/idees` ; l'onglet reste actif dans les sous-pages. Copie hors ligne `garde-manger:mes-recettes`, effacée à la déconnexion. Style `.retour` devenu global (`app.css`).
