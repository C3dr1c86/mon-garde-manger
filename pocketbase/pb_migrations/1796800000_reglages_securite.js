/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * Réglages de sécurité de PocketBase (jalon 8), versionnés comme le schéma.
 *
 * 1. Adresse IP réelle des visiteurs.
 *    Toutes les requêtes arrivent par le conteneur cloudflared : sans réglage,
 *    PocketBase croit que tout le monde a la même adresse (celle de cloudflared),
 *    et une limite de débit bloquerait toute la famille à la fois.
 *    Cloudflare transmet l'adresse du visiteur dans l'en-tête « CF-Connecting-IP ».
 *    On peut lui faire confiance ICI parce que PocketBase n'a aucun port ouvert :
 *    seul cloudflared peut lui parler (sinon n'importe qui pourrait inventer cet en-tête).
 *
 * 2. Limites de débit (par adresse IP) :
 *    - connexion : 10 essais par minute → rend inutile la recherche d'un mot de
 *      passe par essais successifs ;
 *    - recettes : 5 demandes par minute → protège la facture de l'API IA ;
 *    - le reste : largement au-dessus d'un usage normal.
 *    Au-delà, PocketBase répond 429 « Too Many Requests » (message traduit dans l'app).
 *
 * Ces réglages restent modifiables dans l'administration (Settings → Application).
 */
migrate(
	(app) => {
		const reglages = app.settings();

		reglages.meta.appName = 'Mon Garde-Manger';

		reglages.trustedProxy.headers = ['CF-Connecting-IP'];
		reglages.trustedProxy.useLeftmostIP = false;

		reglages.rateLimits.enabled = true;
		reglages.rateLimits.rules = [
			{ label: '*:auth', audience: '', duration: 60, maxRequests: 10 },
			{ label: 'POST /api/recipes', audience: '', duration: 60, maxRequests: 5 },
			{ label: '*:create', audience: '', duration: 10, maxRequests: 30 },
			{ label: '/api/', audience: '', duration: 10, maxRequests: 300 }
		];

		app.save(reglages);
	},
	(app) => {
		const reglages = app.settings();
		reglages.trustedProxy.headers = [];
		reglages.rateLimits.enabled = false;
		app.save(reglages);
	}
);
