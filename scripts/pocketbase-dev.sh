#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# Lance PocketBase en développement, SANS Docker (Mac ou Linux).
#
#   ./scripts/pocketbase-dev.sh
#
# - télécharge au premier lancement le binaire PocketBase adapté
#   à ta machine (macOS/Linux, arm64/amd64) dans .bin/ (ignoré par Git) ;
# - utilise la MÊME version que le Dockerfile (une seule source de vérité) ;
# - utilise les mêmes dossiers que Docker : ./data/pb_data, ./pocketbase/...
# ─────────────────────────────────────────────────────────────
set -euo pipefail

# On se place à la racine du projet, d'où que le script soit lancé.
cd "$(dirname "$0")/.."

# Version lue dans le Dockerfile : « ARG PB_VERSION=0.40.6 » → « 0.40.6 »
PB_VERSION="$(grep -m1 '^ARG PB_VERSION=' Dockerfile | cut -d= -f2)"

# Système et architecture, au format des fichiers publiés par PocketBase.
case "$(uname -s)" in
  Darwin) OS=darwin ;;
  Linux)  OS=linux ;;
  *) echo "Système non pris en charge : $(uname -s)" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64|aarch64) ARCH=arm64 ;;
  x86_64|amd64)  ARCH=amd64 ;;
  *) echo "Architecture non prise en charge : $(uname -m)" >&2; exit 1 ;;
esac

BIN_DIR=".bin"
PB_BIN="$BIN_DIR/pocketbase"

# Téléchargement seulement si absent ou si la version a changé dans le Dockerfile.
if [ ! -x "$PB_BIN" ] || [ "$("$PB_BIN" --version | awk '{print $3}')" != "$PB_VERSION" ]; then
  echo "Téléchargement de PocketBase $PB_VERSION ($OS/$ARCH)…"
  mkdir -p "$BIN_DIR"
  ZIP="$BIN_DIR/pocketbase.zip"
  curl -fsSL -o "$ZIP" \
    "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_${OS}_${ARCH}.zip"
  unzip -o -q "$ZIP" pocketbase -d "$BIN_DIR"
  rm "$ZIP"
  chmod +x "$PB_BIN"
fi

mkdir -p data/pb_data

# Recettes par IA : reprend ANTHROPIC_API_KEY et ANTHROPIC_MODEL du fichier .env
# s'il existe (sans écraser une valeur déjà donnée sur la ligne de commande).
# On ne lit QUE ces lignes : pas de « source .env », qui exécuterait le fichier.
if [ -f .env ]; then
  while IFS='=' read -r nom valeur || [ -n "$nom" ]; do
    case "$nom" in
      ANTHROPIC_API_KEY|ANTHROPIC_MODEL)
        valeur="${valeur%\"}"; valeur="${valeur#\"}"   # guillemets éventuels
        if [ -z "${!nom:-}" ] && [ -n "$valeur" ]; then export "$nom=$valeur"; fi
        ;;
    esac
  done < .env
fi
if [ -n "${ANTHROPIC_API_KEY:-}" ]; then
  echo "Recettes IA : clé Anthropic trouvée (modèle : ${ANTHROPIC_MODEL:-claude-opus-5-5})."
else
  echo "Recettes IA : pas de clé ANTHROPIC_API_KEY (la page Recettes dira « non configurée »)."
fi

echo "PocketBase $PB_VERSION → http://127.0.0.1:8090  (admin : http://127.0.0.1:8090/_/)"
# exec : PocketBase remplace le script, Ctrl+C l'arrête proprement.
exec "$PB_BIN" serve --dev \
  --http=127.0.0.1:8090 \
  --dir=data/pb_data \
  --migrationsDir=pocketbase/pb_migrations \
  --hooksDir=pocketbase/pb_hooks \
  "$@"
