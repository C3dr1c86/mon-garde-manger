/**
 * Accès aux données du stock (collections « products » et « stock_items »).
 * Les pages n'appellent jamais PocketBase directement : elles passent par
 * ces fonctions, ce qui garde la logique au même endroit.
 */
import { pb } from './pocketbase.js';
import { comparerParPeremption, jourCalendaire, versDatePocketBase } from './peremption.js';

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
 * @returns {Promise<Article[]>}
 */
export async function chargerStock() {
	const enregistrements = await pb.collection('stock_items').getFullList({ expand: 'product' });
	// Tri côté navigateur : PocketBase placerait les articles sans date en premier.
	return enregistrements.map(versArticle).sort(comparerParPeremption);
}

/**
 * @param {string} id
 * @returns {Promise<Article>}
 */
export async function chargerArticle(id) {
	return versArticle(await pb.collection('stock_items').getOne(id, { expand: 'product' }));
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
 * @param {string} nom
 * @param {string} marque
 * @param {Produit[]} produitsConnus
 * @returns {Promise<string>} l'id du produit
 */
export async function trouverOuCreerProduit(nom, marque, produitsConnus) {
	const cle = normaliser(nom);
	const cleMarque = normaliser(marque);
	// Même nom ET même marque ; si aucune marque n'est saisie, le nom suffit
	// (« Lait » retrouve « Lait — Lactel » au lieu de créer un doublon).
	const existant = produitsConnus.find(
		(p) => normaliser(p.name) === cle && (cleMarque === '' || normaliser(p.brand) === cleMarque)
	);
	if (existant) return existant.id;

	const cree = await pb.collection('products').create({ name: nom.trim(), brand: marque.trim() });
	return cree.id;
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
