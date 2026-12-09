/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * POST /api/recipes/import — lit une recette sur un site web, à partir de son lien.
 *
 * Corps : { url: "https://www.site-de-recettes.fr/…" }
 *
 * Le serveur télécharge la page et en extrait la recette décrite au format
 * schema.org (voir import_outils.js). Rien n'est enregistré ici : la recette est
 * renvoyée au navigateur, qui l'affiche pour vérification avant l'enregistrement.
 *
 * Sécurité :
 * - réservé aux utilisateurs connectés (collection « users ») ;
 * - adresses locales refusées (le serveur est sur le réseau de la maison) ;
 * - seule la recette extraite est renvoyée, jamais le contenu brut de la page ;
 * - limite de débit : 20 imports par minute (migration collection_recipes).
 *
 * Réponses :
 *   200 { titre, portions, ingredients: [..], etapes: [..], source_url }
 *   400 adresse invalide ou refusée
 *   422 page lue, mais aucune recette reconnue
 *   502 site injoignable ou en erreur
 */
routerAdd(
	'POST',
	'/api/recipes/import',
	(e) => {
		const outils = require(`${__hooks}/import_outils.js`);

		const corps = e.requestInfo().body || {};
		const url = outils.adresseAutorisee(corps.url);
		if (!url) {
			throw new BadRequestError("Adresse refusée : colle le lien complet d'une page de recette (https://…).");
		}

		let reponse;
		try {
			reponse = $http.send({
				url,
				method: 'GET',
				headers: {
					// Certains sites refusent les robots sans nom : on se présente honnêtement.
					'User-Agent': 'Mozilla/5.0 (compatible; MonGardeManger/1.0; import de recette)',
					Accept: 'text/html,application/xhtml+xml',
					'Accept-Language': 'fr-FR,fr;q=0.9'
				},
				timeout: 15 // secondes
			});
		} catch (err) {
			e.app.logger().warn('Import de recette : site injoignable', 'url', url, 'erreur', String(err));
			throw new ApiError(502, 'Ce site ne répond pas. Vérifie le lien ou réessaie plus tard.');
		}

		if (reponse.statusCode !== 200) {
			e.app.logger().warn('Import de recette : réponse du site', 'url', url, 'statut', reponse.statusCode);
			throw new ApiError(502, 'Le site a refusé la demande (code ' + reponse.statusCode + '). Copie plutôt le texte de la recette.');
		}

		// 3 Mo au plus : une page de recette pèse bien moins.
		const recette = outils.extraireRecette(toString(reponse.body, 3 * 1024 * 1024));
		if (!recette) {
			throw new ApiError(422, "Aucune recette reconnue sur cette page. Copie plutôt le texte de la recette.");
		}

		return e.json(200, Object.assign({ source_url: url }, recette));
	},
	$apis.requireAuth('users')
);
