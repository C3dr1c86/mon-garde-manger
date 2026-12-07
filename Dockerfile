# ─────────────────────────────────────────────────────────────
# Image PocketBase de Mon Garde-Manger
#
# Jalon 1 : uniquement l'étape « pocketbase » (utilisée en dev).
# Jalon 6 : on ajoutera une étape qui compile le frontend SvelteKit
#           et le copie dans pb_public (image de production).
# ─────────────────────────────────────────────────────────────

FROM alpine:3.22 AS pocketbase

# Version de PocketBase épinglée : on la change volontairement, jamais par surprise.
ARG PB_VERSION=0.40.6
# Fourni automatiquement par Docker (amd64 sur un PC/serveur, arm64 sur Mac M1+ ou Odroid).
ARG TARGETARCH

# ca-certificates : nécessaire pour les appels HTTPS sortants (Open Food Facts, API IA).
RUN apk add --no-cache ca-certificates unzip wget \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
 && unzip /tmp/pb.zip pocketbase -d /pb \
 && rm /tmp/pb.zip \
 && apk del unzip

# Migrations (schéma des collections) et hooks (code serveur) versionnés dans Git.
COPY pocketbase/pb_migrations /pb/pb_migrations
COPY pocketbase/pb_hooks /pb/pb_hooks

EXPOSE 8090

# Vérifie que PocketBase répond (utilisé par Docker Compose).
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8090/api/health || exit 1

CMD ["/pb/pocketbase", "serve", \
     "--http=0.0.0.0:8090", \
     "--dir=/pb/pb_data", \
     "--migrationsDir=/pb/pb_migrations", \
     "--hooksDir=/pb/pb_hooks", \
     "--publicDir=/pb/pb_public"]
