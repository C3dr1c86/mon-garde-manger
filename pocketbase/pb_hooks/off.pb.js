/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * GET /api/off/{code} — fiche produit à partir d'un code-barres.
 *
 * 1. Si le produit est déjà dans notre catalogue (collection « products »),
 *    on le renvoie directement : pas d'appel réseau, et les corrections faites
 *    par la famille (nom, marque) sont conservées.
 * 2. Sinon, on interroge Open Food Facts (côté serveur : le navigateur ne parle
 *    qu'à notre application), on normalise la réponse et on l'enregistre
 *    dans « products » (cache).
 *
 * Réponses :
 *   200 { id, barcode, name, brand, image_url, nutriscore, quantity_label, source }
 *       source = « catalogue » ou « openfoodfacts ».
 *       `id` est vide si Open Food Facts ne donne pas de nom : rien n'est
 *       enregistré, l'utilisateur saisira le nom lui-même.
 *   400 code-barres invalide
 *   404 produit inconnu d'Open Food Facts
 *   502 Open Food Facts injoignable ou en erreur
 *
 * Accès réservé aux utilisateurs connectés de la collection « users ».
 */
routerAdd(
	'GET',
	'/api/off/{code}',
	(e) => {
		// require() dans le gestionnaire : voir l'explication dans off_outils.js.
		const off = require(`${__hooks}/off_outils.js`);

		const code = e.request.pathValue('code');
		if (!off.codeValide(code)) {
			throw new BadRequestError('Code-barres invalide : 8 à 14 chiffres attendus.');
		}

		// 1. Déjà dans le catalogue ?
		try {
			const connu = e.app.findFirstRecordByData('products', 'barcode', code);
			return e.json(200, off.depuisEnregistrement(connu, 'catalogue'));
		} catch (_) {
			// Introuvable : on continue avec Open Food Facts.
		}

		// 2. Appel à Open Food Facts.
		let reponse;
		try {
			reponse = $http.send({
				url: off.urlOff(code),
				headers: { 'User-Agent': off.userAgent(), Accept: 'application/json' },
				timeout: 10 // secondes
			});
		} catch (err) {
			e.app.logger().warn('Open Food Facts injoignable', 'code', code, 'erreur', String(err));
			throw new ApiError(502, 'Open Food Facts ne répond pas. Réessaie ou saisis le produit à la main.');
		}

		// OFF répond 404 avec { status: 0 } quand le code est inconnu.
		const corps = reponse.json || {};
		if (reponse.statusCode === 404 || (reponse.statusCode === 200 && corps.status !== 1)) {
			throw new NotFoundError('Produit introuvable dans Open Food Facts.');
		}
		if (reponse.statusCode !== 200 || !corps.product) {
			e.app.logger().warn('Réponse inattendue d\'Open Food Facts', 'code', code, 'statut', reponse.statusCode);
			throw new ApiError(502, 'Open Food Facts a renvoyé une erreur. Réessaie plus tard.');
		}

		const produit = off.normaliserProduit(code, corps.product);

		// Sans nom, le produit ne peut pas être enregistré (champ obligatoire) :
		// on renvoie ce qu'on sait, le formulaire demandera le nom.
		if (!produit.name) {
			return e.json(200, Object.assign({ id: '', source: 'openfoodfacts' }, produit));
		}

		// 3. Mise en cache dans le catalogue.
		try {
			const enregistrement = new Record(e.app.findCollectionByNameOrId('products'));
			enregistrement.load(produit);
			e.app.save(enregistrement);
			return e.json(200, off.depuisEnregistrement(enregistrement, 'openfoodfacts'));
		} catch (err) {
			// Cas rare : deux scans simultanés du même code (index unique).
			// On relit le produit enregistré par l'autre requête.
			try {
				const connu = e.app.findFirstRecordByData('products', 'barcode', code);
				return e.json(200, off.depuisEnregistrement(connu, 'catalogue'));
			} catch (_) {
				e.app.logger().error('Impossible d\'enregistrer le produit', 'code', code, 'erreur', String(err));
				return e.json(200, Object.assign({ id: '', source: 'openfoodfacts' }, produit));
			}
		}
	},
	$apis.requireAuth('users')
);
