# Mon Garde-Manger

Application web (PWA) mobile-first pour gérer le contenu de ses placards :
stock, dates de péremption, scan de code-barres et idées de recettes.

Auto-hébergée avec Docker (PocketBase + SvelteKit), exposée via Cloudflare Tunnel.

> Projet en cours de construction, jalon par jalon (voir `CLAUDE.md`).
> Déploiement en production sur le NAS : voir [Mise en production](#mise-en-production-nas--docker--cloudflare-tunnel).

## Développement sur le Mac (sans Docker)

Prérequis : **Node.js 22 ou plus** (`node -v` pour vérifier, sinon l'installer depuis https://nodejs.org).

Deux terminaux, à la racine du projet :

```bash
# Terminal 1 : PocketBase (téléchargé automatiquement au premier lancement)
./scripts/pocketbase-dev.sh
```

```bash
# Terminal 2 : le frontend
cd web
npm install        # la première fois seulement
npm run dev
```

| Adresse | Rôle |
|---|---|
| http://localhost:5173 | l'application (rechargement à chaud) |
| http://localhost:8090/_/ | l'administration PocketBase |

### Créer le compte administrateur PocketBase (une fois)

```bash
.bin/pocketbase superuser upsert ton@email.fr 'UnMotDePasseSolide' --dir data/pb_data
```

Les données sont stockées dans `./data/` (ignoré par Git).

### Créer les comptes de la famille

L'inscription publique est désactivée : c'est l'administrateur qui crée les comptes.

1. Ouvre http://localhost:8090/_/ et connecte-toi en administrateur.
2. Collection **users** → **New record**.
3. Renseigne e-mail, mot de passe (8 caractères minimum), nom, coche **verified**, puis enregistre.

### Tester le scanner de code-barres sur le téléphone

Les navigateurs n'autorisent la caméra qu'en **HTTPS** (ou sur `localhost`). Pour le téléphone,
le serveur de dev peut tourner en HTTPS avec un certificat auto-signé, ouvert sur le réseau local :

```bash
cd web
npm run dev:telephone     # à la place de « npm run dev » (arrêter l'autre d'abord)
```

Vite affiche une adresse « Network » du type `https://192.168.1.20:5173` : ouvre-la sur le
téléphone (même Wi-Fi), accepte l'avertissement de certificat, connecte-toi, puis **Ajouter →
Scanner un code-barres**. Sans caméra, on peut aussi taper les chiffres du code-barres.

Open Food Facts demande qu'on s'identifie (User-Agent). Pour y mettre une adresse de contact,
lance PocketBase avec la variable `OFF_CONTACT` (facultatif) :

```bash
OFF_CONTACT=ton@email.fr ./scripts/pocketbase-dev.sh
```

### Recettes par IA

La page **Recettes** demande des idées de plats à Claude (API Anthropic), en commençant
par les produits qui périment bientôt. L'appel part du serveur : la clé n'est jamais
envoyée au navigateur.

1. Crée une clé sur [console.anthropic.com](https://console.anthropic.com) → **API Keys**
   (un moyen de paiement est demandé ; chaque demande coûte quelques centimes avec le modèle
   par défaut `claude-opus-5-5`, moins avec `claude-sonnet-5-5` ou `claude-haiku-5-5`).
2. Mets-la dans le fichier `.env` à la racine du projet (ignoré par Git) :
   `ANTHROPIC_API_KEY=…` et, si tu veux, `ANTHROPIC_MODEL=…`.
3. Relance `./scripts/pocketbase-dev.sh` : il lit ces deux lignes du `.env` et affiche
   « clé Anthropic trouvée ».

Sans clé, tout le reste fonctionne ; la page Recettes indique qu'elle n'est pas configurée.
Les produits déjà périmés ou à quantité 0 ne sont jamais proposés. Les dernières recettes
restent lisibles sans réseau sur l'appareil (effacées à la déconnexion).

### Importer une recette et voir ce qu'il manque

Onglet **Recettes** → **Importer une recette** :

- **Depuis un site** : colle le lien d'une recette (Marmiton, 750g, Cuisine AZ, Journal des
  Femmes…) puis **Importer**. Le serveur lit la description de la recette que ces sites
  publient pour les moteurs de recherche (sans IA, gratuit). Vérifie puis **Enregistrer**.
- **Ou colle le texte** : titre, un ingrédient par ligne, les étapes.

La recette affiche alors chaque ingrédient avec **En stock** (produit trouvé, quantité, date),
**À acheter**, **Périmé** ou **De base** (sel, poivre, eau), et une liste de courses à copier.
La comparaison se fait sur les noms (« 200 g de farine » retrouve « Farine T55 ») ; les
quantités ne sont pas comparées. Si une association est fausse ou manquante, **Corriger**
permet de choisir le bon produit (enregistré pour toute la famille).

### Installer l'application sur le téléphone (PWA)

L'application s'installe comme une app (icône sur l'écran d'accueil, plein écran) et le
stock reste **consultable sans réseau** (dernier stock chargé, en lecture seule).

- **iPhone (Safari)** : bouton Partager → « Sur l'écran d'accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».

L'installation et le mode hors ligne ne fonctionnent qu'en HTTPS : en production (via
Cloudflare), ou en dev avec `npm run dev:telephone`. Le service worker n'est actif qu'avec
l'app construite (`npm run build`) ; en `npm run dev`, il ne met rien en cache.

Quand une nouvelle version est déployée, un bandeau « Nouvelle version disponible » propose
de mettre à jour.

## Développement avec Docker (facultatif)

Sur une machine qui a Docker (Docker Desktop, ou le NAS) :

```bash
docker compose -f docker-compose.dev.yml up --build
docker compose -f docker-compose.dev.yml exec pocketbase \
  /pb/pocketbase superuser upsert ton@email.fr 'UnMotDePasseSolide' --dir /pb/pb_data
```

Les ports sont liés à `127.0.0.1` : l'app n'est accessible que depuis la machine elle-même.

## Mise en production (NAS + Docker + Cloudflare Tunnel)

```
Téléphone ──https──▶ Cloudflare ──tunnel──▶ cloudflared ──▶ pocketbase:8090  (sur le NAS)
```

Deux conteneurs (`docker-compose.yml`) : **pocketbase** (toute l'application) et
**cloudflared** (le tunnel). **Aucun port n'est ouvert sur le NAS ni sur la box** : on
n'accède à l'application que par l'adresse https du tunnel.

### 1. Créer le tunnel Cloudflare (une fois)

Dans [Cloudflare Zero Trust](https://one.dash.cloudflare.com) :

1. **Networks → Tunnels → Create a tunnel** → type **Cloudflared** → nom : `garde-manger`.
2. À l'étape « Install connector », copie le **jeton** : la longue chaîne après `--token`
   dans la commande affichée (inutile d'exécuter la commande).
3. **Public Hostname** (ou « Published application routes ») :
   - Subdomain : `garde-manger` · Domain : ton domaine
   - Service : type **HTTP**, URL **`pocketbase:8090`**

> Un tunnel dédié garde l'application isolée de tes autres services (n8n…).

### 2. Démarrer : avec un « Projet » de l'app Docker de UGOS (recommandé)

Comme pour l'inventaire, pas besoin de copier le code sur le NAS : l'image est téléchargée
depuis `ghcr.io` (construite par GitHub Actions).

1. Dans UGOS : **Docker → Projet → Créer**.
2. Nom : `mon-garde-manger` ; chemin : `/volume1/docker/mon garde manger`.
3. Colle le contenu de [`docker-compose-ugos.yml`](docker-compose-ugos.yml), puis remplace les
   trois valeurs marquées **À REMPLACER** :
   - `--origins=https://garde-manger.ton-domaine.fr` → l'adresse de l'app (sans `/` final) ;
   - `COLLER_ICI_LE_JETON_DU_TUNNEL` → le jeton copié à l'étape 1 ;
   - `COLLER_ICI_LA_CLE_API_ANTHROPIC` → ta clé API Anthropic (recettes par IA ; laissée telle
     quelle, la page Recettes indique simplement qu'elle n'est pas configurée).
4. Si le projet est dans un autre dossier, adapte le chemin du volume (`/volume1/docker/mon garde manger/data/pb_data`).
5. **Déployer**. Le conteneur `garde-manger-pocketbase` doit passer à « sain » (≈ 30 s),
   puis `garde-manger-cloudflared` démarre.

> Les secrets restent dans le projet UGOS, sur le NAS : ne recopie jamais le fichier rempli dans Git.

### 3. Variante : en SSH avec git et un fichier `.env`

```bash
git clone https://github.com/C3dr1c86/mon-garde-manger.git ~/docker/mon-garde-manger
cd ~/docker/mon-garde-manger
cp .env.example .env
nano .env               # APP_URL, CLOUDFLARE_TUNNEL_TOKEN, ANTHROPIC_API_KEY (recettes)
sudo docker compose pull && sudo docker compose up -d
sudo docker compose ps  # « pocketbase » doit passer à « healthy » (≈ 30 s)
```

### 4. Compte administrateur et comptes de la famille

En SSH sur le NAS (projet UGOS) :

```bash
sudo docker exec garde-manger-pocketbase /pb/pocketbase superuser upsert ton@email.fr 'UnMotDePasseSolide' --dir /pb/pb_data
```

(Variante git : `sudo docker compose exec pocketbase /pb/pocketbase superuser upsert …` dans le dossier du projet.)

Puis sur `https://garde-manger.ton-domaine.fr/_/` :

1. **Settings → Application** : renseigne l'**Application URL** (la même que `APP_URL`).
2. Collection **users → New record** pour chaque membre de la famille (coche **verified**).

Ouvre ensuite `https://garde-manger.ton-domaine.fr` sur le téléphone, connecte-toi et
installe l'application (voir plus haut). Le scanner fonctionne directement : le HTTPS est fourni par Cloudflare.

### 5. Recommandé : protéger l'administration

L'interface `/_/` est protégée par mot de passe, mais elle est visible depuis Internet.
Pour la réserver à toi seul : Zero Trust → **Access → Applications → Add → Self-hosted**,
avec **deux** adresses dans la même application :

| Domaine | Chemin |
|---|---|
| `garde-manger.ton-domaine.fr` | `_/` |
| `garde-manger.ton-domaine.fr` | `api/collections/_superusers` |

Règle : « Emails : ton adresse ». Cloudflare demandera alors un code envoyé par e-mail avant
même d'afficher la page. Le 2e chemin ferme aussi la connexion administrateur par l'API
(sinon on pourrait essayer des mots de passe sans passer par la page `/_/`) ; les comptes de
la famille ne sont pas concernés.

**Vérifier** : dans une fenêtre de navigation privée, `https://garde-manger.ton-domaine.fr/_/`
doit afficher la page Cloudflare (demande d'e-mail), et l'application elle-même doit rester
accessible normalement.

### Sécurité en place

- Aucun port ouvert sur le NAS : seul le tunnel Cloudflare atteint l'application.
- PocketBase tourne **sans les droits root** (utilisateur `pocketbase`, UID 10001) ; au
  démarrage, le conteneur donne le dossier des données à cet utilisateur (y compris les
  données créées par les versions précédentes : rien à faire de ton côté).
- Conteneurs sans privilèges superflus (`cap_drop: ALL`, `no-new-privileges`).
- En-têtes de sécurité : CSP (scripts de l'app uniquement, images d'Open Food Facts
  seulement, aucune connexion vers un autre site), interdiction d'afficher l'app dans un cadre,
  caméra réservée à l'app.
- Limites de débit par adresse IP : 10 tentatives de connexion par minute, 5 demandes de
  recettes par minute (protège la facture de l'IA). L'adresse réelle vient de Cloudflare
  (`CF-Connecting-IP`), sûr ici puisque seul cloudflared parle à PocketBase.
- Import de recettes : le serveur refuse les adresses locales (IP, localhost, .local, ports non
  standard) pour qu'un lien ne puisse pas viser le NAS ; 20 imports par minute au plus.
- Les clés (tunnel, IA) restent sur le serveur, jamais dans Git ni dans le navigateur.
- GitHub Actions teste le démarrage de l'image (sans root, en-têtes, route protégée) avant de
  la publier.

### Mettre à jour l'application

Comme pour l'inventaire, l'image Docker est construite par **GitHub Actions** et publiée sur
`ghcr.io/c3dr1c86/mon-garde-manger` : le NAS ne compile rien.

1. Sur le Mac, publier une version :
   ```bash
   git push origin main
   git tag v1.0.0 && git push origin v1.0.0
   ```
2. Attendre la fin du workflow (≈ 3 min) : https://github.com/C3dr1c86/mon-garde-manger/actions
3. Sur le NAS :
   - **projet UGOS** : Docker → Projet → `mon-garde-manger` → **Arrêter**, puis **Construire / Déployer**
     (UGOS retélécharge l'image `latest`) ; ou en SSH :
     `sudo docker pull ghcr.io/c3dr1c86/mon-garde-manger:latest` puis redéployer le projet ;
   - **variante git** : `cd ~/docker/mon-garde-manger && git pull && sudo docker compose pull && sudo docker compose up -d`.

Si `docker-compose-ugos.yml` a changé dans la version (nouvelles options, nouvelles
variables), recolle-le dans le projet UGOS en remettant tes valeurs **À REMPLACER**.

Les téléphones affichent « Nouvelle version disponible → Mettre à jour » à leur prochaine ouverture.
Les données (`./data`) ne sont jamais touchées par une mise à jour.

> Sans GitHub Actions, `docker compose up -d --build` construit l'image directement sur le NAS.

### Sauvegardes

Toutes les données sont dans `/volume1/docker/mon garde manger/data/pb_data` (base SQLite + fichiers).

- **Sauvegardes automatiques PocketBase** : admin → **Settings → Backups** → activer
  (ex. tous les jours à 3 h, garder 7 sauvegardes). Elles sont rangées dans `data/pb_data/backups`.
- Inclure le dossier `data/` dans la sauvegarde du NAS (copie hors du NAS de préférence).

### Commandes utiles

```bash
docker compose logs -f pocketbase     # journaux de l'application
docker compose logs -f cloudflared    # journaux du tunnel (« Registered tunnel connection »)
docker compose restart                # redémarrer
docker compose down                   # arrêter (les données restent dans ./data)
```
