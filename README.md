# Mon Garde-Manger

Application web (PWA) mobile-first pour gérer le contenu de ses placards :
stock, dates de péremption, scan de code-barres et idées de recettes.

Auto-hébergée avec Docker (PocketBase + SvelteKit), exposée via Cloudflare Tunnel.

> Projet en cours de construction, jalon par jalon (voir `CLAUDE.md`).
> Le guide de déploiement en production (NAS + Docker) arrivera au jalon 6.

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
