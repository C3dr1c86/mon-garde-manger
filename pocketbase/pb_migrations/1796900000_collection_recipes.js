/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * Jalon 9 : « Mes recettes », les recettes importées (lien ou texte collé),
 * partagées par toute la famille comme le stock.
 *
 * ingredients : liste JSON d'objets { texte, produit }
 *   - texte   : la ligne telle qu'écrite dans la recette (« 200 g de farine ») ;
 *   - produit : '' = association automatique avec le stock,
 *               id d'un produit du catalogue = association choisie à la main,
 *               '-' = « pas dans mon stock » (forcé à la main).
 * etapes : liste JSON de textes.
 *
 * + une limite de débit pour l'import par lien (le serveur va lire une page web).
 */

const UTILISATEUR_CONNECTE = '@request.auth.id != "" && @request.auth.collectionName = "users"';

migrate(
	(app) => {
		const recipes = new Collection({
			type: 'base',
			name: 'recipes',
			listRule: UTILISATEUR_CONNECTE,
			viewRule: UTILISATEUR_CONNECTE,
			createRule: UTILISATEUR_CONNECTE,
			updateRule: UTILISATEUR_CONNECTE,
			deleteRule: UTILISATEUR_CONNECTE,
			fields: [
				{ name: 'title', type: 'text', required: true, max: 200 },
				// Adresse d'origine (vide pour une recette saisie à la main).
				{ name: 'source_url', type: 'url' },
				// « 4 personnes », « 6 parts »… texte libre.
				{ name: 'servings', type: 'text', max: 50 },
				// maxSize en octets : de quoi stocker une très longue recette, pas plus.
				{ name: 'ingredients', type: 'json', required: true, maxSize: 50000 },
				{ name: 'steps', type: 'json', maxSize: 100000 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE INDEX idx_recipes_title ON recipes (title)']
		});
		app.save(recipes);

		const reglages = app.settings();
		// Règle plus précise AVANT la règle générale « /api/ » (la première qui correspond s'applique).
		reglages.rateLimits.rules = [
			{ label: 'POST /api/recipes/import', audience: '', duration: 60, maxRequests: 20 }
		].concat(reglages.rateLimits.rules);
		app.save(reglages);
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('recipes'));
		const reglages = app.settings();
		reglages.rateLimits.rules = reglages.rateLimits.rules.filter((r) => r.label !== 'POST /api/recipes/import');
		app.save(reglages);
	}
);
