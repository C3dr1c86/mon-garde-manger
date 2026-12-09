#!/bin/sh
# ─────────────────────────────────────────────────────────────
# Démarrage du conteneur PocketBase : PocketBase tourne SANS les droits root.
#
# Le conteneur démarre en root le temps de deux choses seulement :
#   1. donner le dossier des données (/pb/pb_data, monté depuis le NAS) à
#      l'utilisateur « pocketbase ». Utile au premier démarrage ET pour les
#      données créées par les versions précédentes (qui tournaient en root) ;
#   2. lancer PocketBase sous l'utilisateur « pocketbase » (su-exec), qui
#      REMPLACE ce script : il ne reste plus aucun processus root.
#
# Ainsi, une faille dans PocketBase ou dans un hook ne donnerait pas les
# droits root dans le conteneur.
# ─────────────────────────────────────────────────────────────
set -eu

DONNEES=/pb/pb_data

if [ "$(id -u)" = "0" ]; then
	mkdir -p "$DONNEES"
	# On ne change les propriétaires que si nécessaire (rapide aux démarrages suivants).
	if [ -n "$(find "$DONNEES" ! -user pocketbase 2>/dev/null | head -n 1)" ]; then
		echo "Attribution de $DONNEES à l'utilisateur pocketbase…"
		chown -R pocketbase:pocketbase "$DONNEES"
	fi
	exec su-exec pocketbase:pocketbase "$@"
fi

# Déjà lancé sans root (option « user: » de Docker) : on démarre tel quel.
exec "$@"
