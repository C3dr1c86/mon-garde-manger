/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * En-têtes de sécurité HTTP, ajoutés à toutes les réponses.
 *
 * La politique principale (CSP : scripts, images, connexions autorisés) est dans
 * l'application elle-même (balise <meta> générée par SvelteKit, voir
 * web/vite.config.js). Ici, ce qu'une balise <meta> ne sait pas faire :
 *
 * - frame-ancestors 'none' + X-Frame-Options : interdit d'afficher l'app dans
 *   un cadre sur un autre site (protection contre le « clickjacking ») ;
 * - X-Content-Type-Options : le navigateur ne devine pas le type d'un fichier ;
 * - Referrer-Policy : l'adresse des pages n'est pas transmise aux autres sites ;
 * - Permissions-Policy : seule la caméra est autorisée (scanner), et seulement
 *   pour l'application elle-même ;
 * - Strict-Transport-Security : le navigateur n'utilisera plus que https
 *   (ignoré en http local, donc sans effet en développement).
 *
 * L'administration (/_/) garde sa propre politique : on n'y ajoute pas de CSP,
 * qui pourrait casser son interface.
 */
routerUse((e) => {
	const entetes = e.response.header();
	const chemin = e.request.url.path;

	entetes.set('X-Content-Type-Options', 'nosniff');
	entetes.set('Referrer-Policy', 'same-origin');
	entetes.set('X-Frame-Options', 'DENY');
	entetes.set('Strict-Transport-Security', 'max-age=15552000');

	if (!chemin.startsWith('/_/')) {
		entetes.set('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
		entetes.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()');
	}

	return e.next();
});
