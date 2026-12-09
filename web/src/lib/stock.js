/**
 * Accès aux données du stock (collections « products » et « stock_items »).
 * Les pages n'appellent jamais PocketBase directement : elles passent par
 * ces fonctions, ce qui garde la logique au même endroit.
 */
import { pb } from './pocketbase.js';
import { comparerParPeremption, jourCalendaire, versDatePocketBase } from './peremption.js';
import { estErreurReseau, lireStock, sauverStock } from './horsligne.js';

/**
 * @typedef {Object} Produit
 * @property {string} id
 * @property {string} name
 * @property {string} brand
 * @property {string} barcode
 * @property {string} image_url
 * @property {string} nutriscore
 * @property {string} quantity_label
 */

/**
 * @typedef {Object} Article  un article de stock, avec son produit
 * @property {string} id
 * @property {number} quantity
 * @property {string} unit
 * @property {string} jour          date de péremption « AAAA-MM-JJ » ou ''
 * @property {string} location
 * @property {string} notes
 * @property {Produit} produit
 * @property {string} nom           raccourci : nom du produit (pour le tri)
 */

/**
 * Convertit un enregistrement PocketBase en objet Article pratique à afficher.
 * @param {import('pocketbase').RecordModel} r
 * @returns {Article}
 */
function versArticle(r) {
	const produit = /** @type {Produit} */ (r.expand?.product ?? { id: r.product, name: '?' });
	return {
		id: r.id,
		quantity: r.quantity,
		unit: r.unit,
		jour: jourCalendaire(r.expiry_date),
		location: r.location,
		notes: r.notes,
		produit,
		nom: produit.name
	};
}

/**
 * Charge TOUT le stock, trié par date de péremption.
 * `expand: 'product'` : PocketBase joint le produit à chaque article
 * (une seule requête au lieu d'une par article).
 *
 * Sans réseau, renvoie la dernière copie enregistrée dans le navigateur,
 * avec sa date (`copieDu`) ; `copieDu` vaut null quand les données sont fraîches.
 * @returns {Promise<{ articles: Article[], copieDu: string | null }>}
 */
export async function chargerStock() {
	try {
		const enregistrements = await pb.collection('stock_items').getFullList({ expand: 'product' });
		sauverStock(enregistrements);
		return { articles: trier(enregistrements), copieDu: null };
	} catch (e) {
		const copie = estErreurReseau(e) ? lireStock() : null;
		if (!copie) throw e;
		return { articles: trier(copie.enregistrements), copieDu: copie.date };
	}
}

/**
 * Tri côté navigateur : PocketBase placerait les articles sans date en premier.
 * @param {import('pocketbase').RecordModel[]} enregistrements
 */
function trier(enregistrements) {
	return enregistrements.map(versArticle).sort(comparerParPeremption);
}

/**
 * Un article (hors ligne : depuis la dernière copie du stock).
 * @param {string} id
 * @returns {Promise<{ article: Article, copieDu: string | null }>}
 */
export async function chargerArticle(id) {
	try {
		return { article: versArticle(await pb.collection('stock_items').getOne(id, { expand: 'product' })), copieDu: null };
	} catch (e) {
		const copie = estErreurReseau(e) ? lireStock() : null;
		const trouve = copie?.enregistrements.find((r) => r.id === id);
		if (!copie || !trouve) throw e;
		return { article: versArticle(trouve), copieDu: copie.date };
	}
}

/**
 * Liste des produits déjà connus (pour l'autocomplétion du formulaire).
 * @returns {Promise<Produit[]>}
 */
export async function chargerProduits() {
	return /** @type {Promise<Produit[]>} */ (pb.collection('products').getFullList({ sort: 'name' }));
}

/**
 * Retrouve un produit par son nom (sans tenir compte des majuscules),
 * ou le crée s'il n'existe pas encore.
 *
 * Avec un code-barres (produit scanné mais inconnu d'Open Food Facts) :
 * - un produit de même nom SANS code-barres reçoit ce code (le prochain scan le retrouvera) ;
 * - un produit de même nom avec un AUTRE code n'est pas réutilisé (autre format, autre
 *   recette…) : on crée un nouveau produit.
 *
 * @param {string} nom
 * @param {string} marque
 * @param {Produit[]} produitsConnus
 * @param {string} [codeBarres]
 * @returns {Promise<string>} l'id du produit
 */
export async function trouverOuCreerProduit(nom, marque, produitsConnus, codeBarres = '') {
	const cle = normaliser(nom);
	const cleMarque = normaliser(marque);
	// Même nom ET même marque ; si aucune marque n'est saisie, le nom suffit
	// (« Lait » retrouve « Lait — Lactel » au lieu de créer un doublon).
	const existant = produitsConnus.find(
		(p) =>
			normaliser(p.name) === cle &&
			(cleMarque === '' || normaliser(p.brand) === cleMarque) &&
			(codeBarres === '' || p.barcode === '' || p.barcode === codeBarres)
	);
	if (existant) {
		if (codeBarres && !existant.barcode) {
			await pb.collection('products').update(existant.id, { barcode: codeBarres });
		}
		return existant.id;
	}

	const cree = await pb
		.collection('products')
		.create({ name: nom.trim(), brand: marque.trim(), barcode: codeBarres });
	return cree.id;
}

/**
 * Fiche produit d'après un code-barres (route serveur /api/off/{code}) :
 * catalogue de la maison d'abord, puis Open Food Facts.
 * @param {string} code
 * @returns {Promise<Produit & { source: string } | null>} null si le produit est introuvable
 */
export async function rechercherCodeBarres(code) {
	try {
		return await pb.send(`/api/off/${encodeURIComponent(code)}`, { method: 'GET' });
	} catch (e) {
		if (/** @type {{ status?: number }} */ (e)?.status === 404) return null;
		throw e;
	}
}

/**
 * Corrige le nom ou la marque d'un produit du catalogue
 * (les fiches Open Food Facts sont parfois approximatives).
 * @param {string} id
 * @param {string} nom
 * @param {string} marque
 */
export async function corrigerProduit(id, nom, marque) {
	return pb.collection('products').update(id, { name: nom.trim(), brand: marque.trim() });
}

/**
 * Champs modifiables d'un article, tels que saisis dans le formulaire.
 * @typedef {Object} SaisieArticle
 * @property {number} quantity
 * @property {string} unit
 * @property {string} jour        « AAAA-MM-JJ » ou ''
 * @property {string} location
 * @property {string} notes
 */

/** @param {SaisieArticle} s */
function versEnregistrement(s) {
	return {
		quantity: s.quantity,
		unit: s.unit.trim(),
		expiry_date: versDatePocketBase(s.jour),
		location: s.location,
		notes: s.notes.trim()
	};
}

/**
 * @param {string} produitId
 * @param {SaisieArticle} saisie
 */
export async function creerArticle(produitId, saisie) {
	return pb.collection('stock_items').create({ product: produitId, ...versEnregistrement(saisie) });
}

/**
 * @param {string} id
 * @param {SaisieArticle} saisie
 */
export async function modifierArticle(id, saisie) {
	return pb.collection('stock_items').update(id, versEnregistrement(saisie));
}

/**
 * Change seulement la quantité (bouton « −1 »).
 * @param {string} id
 * @param {number} quantite
 */
export async function changerQuantite(id, quantite) {
	return pb.collection('stock_items').update(id, { quantity: Math.max(0, quantite) });
}

/** @param {string} id */
export async function supprimerArticle(id) {
	return pb.collection('stock_items').delete(id);
}

/**
 * Texte « normalisé » pour comparer et rechercher :
 * minuscules, sans accents, sans espaces superflus. « Crème » → « creme ».
 * @param {string | null | undefined} texte
 */
export function normaliser(texte) {
	return (texte ?? '')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '') // retire les accents
		.toLowerCase()
		.trim();
}
