/**
 * Outils pour Open Food Facts, utilisés par off.pb.js.
 *
 * Ce fichier ne finit pas par « .pb.js » : PocketBase ne le charge pas tout seul.
 * Il est importé avec require() DANS le gestionnaire de route, car PocketBase
 * exécute chaque gestionnaire dans un contexte isolé : il ne voit pas les
 * variables déclarées en dehors de lui.
 */

/** Code-barres accepté : EAN-8, UPC-A (12), EAN-13, ou GTIN-14. Chiffres seulement. */
const FORMAT_CODE = /^[0-9]{8,14}$/;

/** Champs demandés à Open Food Facts : on ne télécharge que l'utile. */
const CHAMPS_OFF = [
	'product_name_fr',
	'product_name',
	'generic_name_fr',
	'brands',
	'image_front_url',
	'image_url',
	'nutriscore_grade',
	'quantity'
].join(',');

/** @param {string} code */
function codeValide(code) {
	return FORMAT_CODE.test(code);
}

/** Adresse de l'API Open Food Facts (v2) pour un code-barres déjà validé. */
function urlOff(code) {
	return 'https://world.openfoodfacts.org/api/v2/product/' + code + '?fields=' + CHAMPS_OFF;
}

/**
 * User-Agent exigé par Open Food Facts (« NomApp/Version (contact) »).
 * Le contact vient de la variable d'environnement OFF_CONTACT (adresse e-mail
 * de préférence) : rien de personnel n'est écrit dans le code.
 */
function userAgent() {
	const contact = ($os.getenv('OFF_CONTACT') || '').trim() || 'usage personnel';
	return 'MonGardeManger/1.0 (' + contact + ')';
}

/** Texte propre et limité à `max` caractères (limites de la collection products). */
function texte(valeur, max) {
	return String(valeur || '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, max);
}

/** Garde une URL seulement si elle est en https (sinon chaîne vide). */
function urlImage(valeur) {
	const url = texte(valeur, 2000);
	return url.indexOf('https://') === 0 ? url : '';
}

/**
 * Transforme la fiche Open Food Facts en champs de la collection « products ».
 * @param {string} code
 * @param {any} p  l'objet `product` renvoyé par Open Food Facts
 */
function normaliserProduit(code, p) {
	// « Lu, Mondelez » → « Lu » : la première marque suffit.
	const marque = texte(String(p.brands || '').split(',')[0], 200);
	const nutri = String(p.nutriscore_grade || '').toLowerCase();

	return {
		barcode: code,
		// Le nom français d'abord, puis le nom générique.
		name: texte(p.product_name_fr || p.product_name || p.generic_name_fr, 200),
		brand: marque,
		image_url: urlImage(p.image_front_url || p.image_url),
		// OFF renvoie aussi « unknown » ou « not-applicable » : on ne garde que a à e.
		nutriscore: ['a', 'b', 'c', 'd', 'e'].indexOf(nutri) >= 0 ? nutri : '',
		// « 400 g ℮ » ou « 400 g e » : on retire le signe « ℮ » (quantité estimée).
		quantity_label: texte(String(p.quantity || '').replace(/\s+(℮|e)$/, ''), 100)
	};
}

/** Ce que la route renvoie au navigateur, depuis un enregistrement PocketBase. */
function depuisEnregistrement(r, source) {
	return {
		id: r.id,
		barcode: r.getString('barcode'),
		name: r.getString('name'),
		brand: r.getString('brand'),
		image_url: r.getString('image_url'),
		nutriscore: r.getString('nutriscore'),
		quantity_label: r.getString('quantity_label'),
		source: source
	};
}

module.exports = { codeValide, urlOff, userAgent, normaliserProduit, depuisEnregistrement };
