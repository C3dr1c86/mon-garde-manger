#!/bin/sh
# ─────────────────────────────────────────────────────────────
# Test de démarrage de l'image de production (lancé par GitHub Actions
# AVANT de publier l'image ; utilisable sur toute machine avec Docker).
#
#   ./docker/test-image.sh mon-garde-manger:test
#
# Vérifie, avec les mêmes options de sécurité que docker-compose.yml :
#   - que PocketBase démarre et passe à l'état « healthy » ;
#   - que des données appartenant à root (versions précédentes) sont reprises ;
#   - que PocketBase ne tourne PAS en root ;
#   - que les en-têtes de sécurité sont présents ;
#   - que les routes de l'app sont protégées (401 sans connexion).
# ─────────────────────────────────────────────────────────────
set -eu

IMAGE="${1:?Usage : $0 <image>}"
NOM=garde-manger-test
DONNEES="$(mktemp -d)"
UID_ATTENDU=10001

# « ::error:: » : message affiché dans les annotations GitHub (lisibles sans se connecter).
echec() { echo "::error::$*"; echo "✘ $*" >&2; docker logs "$NOM" >&2 || true; docker rm -f "$NOM" >/dev/null 2>&1 || true; exit 1; }
ok() { echo "✔ $*"; }
# Arrêt imprévu (set -e) : on le signale aussi dans les annotations GitHub.
trap 'code=$?; [ "$code" -eq 0 ] || echo "::error::test de l image interrompu (code $code), voir le journal"' EXIT

# Données « anciennes », créées par root comme avant le passage sans root.
sudo touch "$DONNEES/ancien-fichier"
sudo chown -R 0:0 "$DONNEES"

docker run -d --name "$NOM" \
	--cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add DAC_OVERRIDE \
	--security-opt no-new-privileges:true \
	-v "$DONNEES:/pb/pb_data" \
	"$IMAGE" >/dev/null

# Attente de l'état « healthy » (90 s au plus : premier contrôle après 30 s).
i=0
until [ "$(docker inspect -f '{{.State.Health.Status}}' "$NOM")" = "healthy" ]; do
	i=$((i + 1))
	[ "$i" -le 45 ] || echec "PocketBase n'est pas devenu « healthy »"
	sleep 2
done
ok "PocketBase démarre (healthy)"

# Processus PocketBase : UID vu depuis l'hôte.
# (docker top exige la colonne pid dans les options de ps.)
UID_PB="$(docker top "$NOM" -eo pid,uid,comm | awk '$3 == "pocketbase" { print $2 }')" || echec "docker top a échoué"
[ "$UID_PB" = "$UID_ATTENDU" ] || echec "PocketBase tourne avec l'UID « $UID_PB » au lieu de $UID_ATTENDU"
ok "PocketBase tourne sans root (UID $UID_PB)"

# sudo : le dossier temporaire (droits 700) appartient maintenant à l'UID 10001.
[ "$(sudo stat -c %u "$DONNEES/ancien-fichier")" = "$UID_ATTENDU" ] || echec "anciennes données non reprises"
[ "$(sudo stat -c %u "$DONNEES/data.db")" = "$UID_ATTENDU" ] || echec "base créée avec un mauvais propriétaire"
ok "Dossier des données attribué à l'utilisateur pocketbase"

ENTETES="$(docker exec "$NOM" wget -q -S -O /dev/null http://127.0.0.1:8090/ 2>&1)" || echec "page d'accueil inaccessible"
for e in Content-Security-Policy X-Content-Type-Options Referrer-Policy Permissions-Policy X-Frame-Options; do
	echo "$ENTETES" | grep -qi "^ *$e:" || echec "en-tête $e absent"
done
ok "En-têtes de sécurité présents"

STATUT="$(docker exec "$NOM" sh -c 'wget -q -S -O /dev/null --post-data="{}" --header="Content-Type: application/json" http://127.0.0.1:8090/api/recipes 2>&1 | grep -m1 "HTTP/" | awk "{print \$2}"')" || true
[ "$STATUT" = "401" ] || echec "POST /api/recipes sans connexion : statut « $STATUT » au lieu de 401"
ok "Route des recettes protégée (401 sans connexion)"

docker rm -f "$NOM" >/dev/null
sudo rm -rf "$DONNEES"
echo "Image OK."
