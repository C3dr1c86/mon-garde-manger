import { redirect } from '@sveltejs/kit';
import { estConnecte } from '#lib/session.svelte.js';

// Pas de rendu côté serveur : l'app tourne entièrement dans le navigateur (SPA).
// C'est ce qui permet de la servir comme de simples fichiers statiques.
export const ssr = false;

// Rien n'est pré-généré au build : toutes les pages passent par index.html (fallback).
export const prerender = false;

/**
 * Garde de route, exécutée avant l'affichage de CHAQUE page
 * (SvelteKit la relance quand l'adresse change, car elle lit `url.pathname`).
 *
 * Important : c'est un confort d'interface, pas la sécurité.
 * La vraie protection, ce sont les règles d'accès PocketBase côté serveur :
 * sans jeton valide, l'API ne renvoie ni ne modifie aucune donnée.
 */
export function load({ url }) {
	const pageConnexion = url.pathname === '/connexion';

	if (!estConnecte() && !pageConnexion) {
		// On mémorise la page demandée pour y revenir après la connexion.
		redirect(307, `/connexion?retour=${encodeURIComponent(url.pathname + url.search)}`);
	}

	if (estConnecte() && pageConnexion) {
		redirect(307, '/');
	}
}
