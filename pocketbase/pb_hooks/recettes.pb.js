/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * POST /api/recipes — idées de recettes à partir du stock, par l'IA (Claude).
 *
 * Corps (JSON, tout est facultatif) :
 *   { personnes: 1 à 12 (2 par défaut), envie: "texte libre, 200 caractères max" }
 *
 * 1. Lit le stock dans la base (le navigateur n'envoie pas la liste : il ne
 *    peut ni la falsifier ni la gonfler). Produits épuisés et déjà périmés exclus,
 *    ceux qui périment le plus tôt en premier.
 * 2. Appelle l'API Anthropic depuis le serveur : la clé ANTHROPIC_API_KEY reste
 *    dans les variables d'environnement, elle n'est jamais envoyée au navigateur.
 * 3. La réponse est imposée en JSON (schéma) PUIS vérifiée ici avant d'être
 *    renvoyée (voir recettes_outils.js).
 *
 * Réponses :
 *   200 { recettes: [...], nb_ingredients, modele }
 *   400 aucun produit utilisable dans le stock
 *   502 l'IA a répondu de façon inutilisable, ou erreur côté Anthropic
 *   503 IA non configurée (clé absente), ou service saturé
 *
 * Accès réservé aux utilisateurs connectés de la collection « users ».
 */
routerAdd(
	'POST',
	'/api/recipes',
	(e) => {
		const outils = require(`${__hooks}/recettes_outils.js`);

		const config = outils.configuration();
		if (!config.cle) {
			throw new ApiError(503, "Les recettes par IA ne sont pas configurées (clé ANTHROPIC_API_KEY absente sur le serveur).");
		}

		const demande = outils.lireDemande(e.requestInfo().body);

		// 1. Le stock (quantité > 0), avec le produit de chaque article.
		const enregistrements = e.app.findRecordsByFilter('stock_items', 'quantity > 0', '', 0, 0);
		e.app.expandRecords(enregistrements, ['product'], null);
		const articles = enregistrements.map((r) => {
			const p = r.expandedOne('product');
			return {
				nom: p ? p.getString('name') : '',
				marque: p ? p.getString('brand') : '',
				quantite: r.getFloat('quantity'),
				unite: r.getString('unit'),
				jour: r.getString('expiry_date').slice(0, 10),
				emplacement: r.getString('location')
			};
		});

		// Date du jour du serveur (UTC) : au pire 1 ou 2 h d'écart avec la France
		// autour de minuit, sans conséquence pour des idées de recettes.
		const aujourdhui = new Date().toISOString().slice(0, 10);
		const ingredients = outils.preparerIngredients(articles, aujourdhui);
		if (ingredients.length === 0) {
			throw new BadRequestError("Aucun produit utilisable dans le stock (les produits périmés ou épuisés ne sont pas proposés).");
		}

		// 2. Appel à l'API Anthropic.
		let reponse;
		try {
			reponse = $http.send({
				url: config.url,
				method: 'POST',
				headers: outils.entetesRequete(config),
				body: JSON.stringify(outils.corpsRequete(config, ingredients, demande)),
				// Cloudflare coupe une requête au bout de 100 s : on abandonne avant.
				timeout: 90 // secondes
			});
		} catch (err) {
			e.app.logger().warn('API Anthropic injoignable', 'erreur', String(err));
			throw new ApiError(502, "Le service de recettes ne répond pas. Réessaie dans un moment.");
		}

		const corps = reponse.json || {};
		if (reponse.statusCode !== 200) {
			// Le détail (sans la clé) va dans les journaux, pas au navigateur.
			const detail = corps.error ? corps.error.type + ' : ' + corps.error.message : '';
			e.app.logger().warn('Erreur de l\'API Anthropic', 'statut', reponse.statusCode, 'detail', detail);
			if (reponse.statusCode === 429 || reponse.statusCode === 529) {
				throw new ApiError(503, 'Le service de recettes est très sollicité. Réessaie dans une minute.');
			}
			if (reponse.statusCode === 401 || reponse.statusCode === 403) {
				throw new ApiError(502, "La clé de l'API Anthropic est refusée : vérifie ANTHROPIC_API_KEY sur le serveur.");
			}
			throw new ApiError(502, 'Le service de recettes a renvoyé une erreur. Réessaie plus tard.');
		}

		if (corps.stop_reason === 'refusal') {
			throw new ApiError(502, "L'IA a refusé cette demande. Essaie avec une autre envie.");
		}
		if (corps.stop_reason === 'max_tokens') {
			e.app.logger().warn('Réponse Anthropic tronquée (max_tokens)');
		}

		// 3. Vérification de la réponse.
		const recettes = outils.verifierReponse(outils.lireReponseApi(corps), ingredients, demande.personnes);
		if (recettes.length === 0) {
			e.app.logger().warn('Réponse Anthropic inutilisable', 'stop_reason', String(corps.stop_reason));
			throw new ApiError(502, "L'IA n'a pas proposé de recette utilisable. Réessaie.");
		}

		return e.json(200, { recettes, nb_ingredients: ingredients.length, modele: String(corps.model || config.modele) });
	},
	$apis.requireAuth('users')
);
