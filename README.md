# Mon Garde-Manger

Application web (PWA) mobile-first pour gérer le contenu de ses placards :
stock, dates de péremption, scan de code-barres et idées de recettes.

Auto-hébergée avec Docker (PocketBase + SvelteKit), exposée via Cloudflare Tunnel.

> Projet en cours de construction, jalon par jalon (voir `CLAUDE.md`).
> Le guide de déploiement en production arrivera au jalon 6.

## Développement

Prérequis : Docker Desktop.

```bash
docker compose -f docker-compose.dev.yml up --build
```

| Adresse | Rôle |
|---|---|
| http://localhost:5173 | l'application (serveur de dev Vite, rechargement à chaud) |
| http://localhost:8090/_/ | l'administration PocketBase |

### Premier lancement : créer le compte administrateur PocketBase

```bash
docker compose -f docker-compose.dev.yml exec pocketbase \
  /pb/pocketbase superuser upsert admin@exemple.fr 'UnMotDePasseSolide' --dir /pb/pb_data
```

Les données sont stockées dans `./data/` (ignoré par Git).

### Sans Docker pour le frontend (facultatif)

Si PocketBase tourne déjà (via Docker), tu peux lancer le frontend directement sur le Mac :

```bash
cd web
npm install
npm run dev        # http://localhost:5173, l'API est redirigée vers http://127.0.0.1:8090
```
