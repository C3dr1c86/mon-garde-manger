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

## Développement avec Docker (facultatif)

Sur une machine qui a Docker (Docker Desktop, ou le NAS) :

```bash
docker compose -f docker-compose.dev.yml up --build
docker compose -f docker-compose.dev.yml exec pocketbase \
  /pb/pocketbase superuser upsert ton@email.fr 'UnMotDePasseSolide' --dir /pb/pb_data
```

Les ports sont liés à `127.0.0.1` : l'app n'est accessible que depuis la machine elle-même.
