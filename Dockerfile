# ─────────────────────────────────────────────────────────────
# Image de Mon Garde-Manger : UN seul conteneur qui sert
#   - l'API et la base de données (PocketBase),
#   - l'interface d'administration (/_/),
#   - l'application SvelteKit construite (fichiers statiques, pb_public).
#
# Trois étapes (« multi-stage ») :
#   1. web        : compile le frontend avec Node (Node n'est PAS dans l'image finale)
#   2. pocketbase : Alpine + binaire PocketBase vérifié (utilisée seule en dev)
#   3. production : pocketbase + le frontend compilé   ← étape par défaut (la dernière)
# ─────────────────────────────────────────────────────────────

# ─── 1. Compilation du frontend ─────────────────────────────
FROM node:22-alpine AS web
WORKDIR /web

# D'abord les dépendances seules : Docker réutilise cette couche tant que
# package.json / package-lock.json ne changent pas (builds plus rapides).
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY web/ ./
RUN npm run build


# ─── 2. PocketBase ──────────────────────────────────────────
FROM alpine:3.24 AS pocketbase

# Version de PocketBase épinglée : on la change volontairement, jamais par surprise.
# En changeant de version, mettre à jour les DEUX sommes SHA-256 ci-dessous
# (fichier checksums.txt de la release GitHub) ET la version dans scripts/pocketbase-dev.sh
# (qui la lit ici automatiquement).
ARG PB_VERSION=0.40.6
ARG PB_SHA256_AMD64=0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f
ARG PB_SHA256_ARM64=d22c66ceb67ca92b7d767f36d826e848a276bcfa3c197ead20bf87c42208984f
# Fourni automatiquement par Docker : amd64 (NAS Ugreen, PC) ou arm64 (Mac M1+, Raspberry Pi).
ARG TARGETARCH

# ca-certificates : nécessaire pour les appels HTTPS sortants (Open Food Facts, API IA).
# su-exec : minuscule outil (≈ 10 Ko) qui lance PocketBase sous un utilisateur sans
# droits root (voir docker/demarrage.sh).
# Utilisateur « pocketbase » (UID 10001, ne correspond à aucun compte du NAS).
# Le binaire téléchargé est comparé à la somme SHA-256 attendue : s'il a été modifié
# (téléchargement corrompu ou piégé), le build s'arrête.
RUN set -eu \
 && apk add --no-cache ca-certificates su-exec \
 && addgroup -S -g 10001 pocketbase \
 && adduser -S -D -H -u 10001 -G pocketbase -s /sbin/nologin pocketbase \
 && apk add --no-cache --virtual .outils unzip wget \
 && case "${TARGETARCH}" in \
      amd64) SHA="${PB_SHA256_AMD64}" ;; \
      arm64) SHA="${PB_SHA256_ARM64}" ;; \
      *) echo "Architecture non prise en charge : ${TARGETARCH}" >&2; exit 1 ;; \
    esac \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
 && echo "${SHA}  /tmp/pb.zip" | sha256sum -c - \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip \
 && apk del .outils

# Migrations (schéma des collections) et hooks (code serveur) versionnés dans Git.
COPY pocketbase/pb_migrations /pb/pb_migrations
COPY pocketbase/pb_hooks /pb/pb_hooks

# Script de démarrage : prépare le dossier des données puis lance PocketBase
# SANS les droits root. La commande (CMD ou « command: » de Compose) lui est passée.
COPY --chmod=755 docker/demarrage.sh /usr/local/bin/demarrage.sh
ENTRYPOINT ["/usr/local/bin/demarrage.sh"]

EXPOSE 8090

# Vérifie que PocketBase répond (affiché par « docker ps », utilisé par Compose).
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8090/api/health || exit 1

CMD ["/pb/pocketbase", "serve", \
     "--http=0.0.0.0:8090", \
     "--dir=/pb/pb_data", \
     "--migrationsDir=/pb/pb_migrations", \
     "--hooksDir=/pb/pb_hooks", \
     "--publicDir=/pb/pb_public"]


# ─── 3. Production ──────────────────────────────────────────
FROM pocketbase AS production

# Le frontend compilé devient le dossier public de PocketBase.
COPY --from=web /web/build /pb/pb_public
