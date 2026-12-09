/**
 * Comparaison des ingrédients d'une recette avec le stock, sans IA.
 *
 * Principe : on cherche le nom des produits du stock dans chaque ligne
 * d'ingrédient, sans tenir compte des accents, des majuscules ni du pluriel.
 * « 200 g de farine » retrouve « Farine T55 » ; « 3 œufs » retrouve « Œuf ».
 *
 * Règle : le PREMIER mot important du nom du produit (en français, c'est le
 * plus souvent l'aliment : « Farine T55 », « Lait demi-écrémé ») doit être
 * dans la ligne. Si plusieurs produits conviennent, on garde celui qui a le
 * plus de mots en commun, puis celui qui périme le plus tôt.
 *
 * Les erreurs restent possibles (« huile d'olive » ↔ « Olives vertes ») :
 * chaque association peut être corrigée à la main dans la recette.
 */
import { normaliser } from './stock.js';
import { etatPeremption } from './peremption.js';

/** Petits mots sans intérêt pour la comparaison. */
const MOTS_VIDES = new Set(
	'de du des d la le les l un une au aux a en et ou avec sans pour sur dans par bio frais fraiche fraiches gros grosse petit petite environ quelques'.split(
		' '
	)
);

/** Ingrédients supposés toujours disponibles : ni « en stock » ni « à acheter ». */
const DE_BASE = new Set(['sel', 'poivre', 'eau']);

/**
 * Mots importants d'un texte, au singulier approximatif.
 * « 200 g d'Œufs frais » → ['oeuf'] ; « Crème fraîche » → ['creme'].
 * @param {string} texte
 * @returns {string[]}
 */
export function motsCles(texte) {
	return normaliser(texte)
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.replace(/[^a-z0-9]+/g, ' ')
		.split(' ')
		.filter((m) => m.length > 1 && !/^\d/.test(m) && !MOTS_VIDES.has(m))
		.map(singulier);
}

/**
 * Pluriel français simple : « oeufs » → « oeuf », « gateaux » → « gateau ».
 * @param {string} mot
 */
function singulier(mot) {
	if (mot.length > 3 && (mot.endsWith('s') || mot.endsWith('x'))) return mot.slice(0, -1);
	return mot;
}

/**
 * @typedef {Object} ProduitEnStock   un produit du catalogue présent dans le stock
 * @property {string} id              id du produit (catalogue)
 * @property {string} nom
 * @property {import('./stock.js').Article[]} articles   ses articles en stock (quantité > 0)
 */

/**
 * Regroupe les articles du stock par produit (quantité > 0 seulement).
 * @param {import('./stock.js').Article[]} articles
 * @returns {ProduitEnStock[]}
 */
export function produitsEnStock(articles) {
	/** @type {Map<string, ProduitEnStock>} */
	const parId = new Map();
	for (const a of articles) {
		if (!(a.quantity > 0)) continue;
		const id = a.produit.id;
		if (!parId.has(id)) parId.set(id, { id, nom: a.produit.name, articles: [] });
		/** @type {ProduitEnStock} */ (parId.get(id)).articles.push(a);
	}
	return [...parId.values()];
}

/**
 * @typedef {'ok' | 'perime' | 'manquant' | 'base'} StatutIngredient
 * @typedef {Object} ResultatIngredient
 * @property {string} texte
 * @property {StatutIngredient} statut
 * @property {ProduitEnStock | null} produit     produit du stock associé
 * @property {boolean} manuel                    association choisie à la main
 */

/**
 * Compare UNE ligne d'ingrédient au stock.
 * @param {{ texte: string, produit?: string }} ingredient   produit : '' auto, id, ou '-' (forcé « à acheter »)
 * @param {ProduitEnStock[]} stock
 * @returns {ResultatIngredient}
 */
export function comparerIngredient(ingredient, stock) {
	const texte = ingredient.texte;
	const choix = ingredient.produit ?? '';

	if (choix === '-') return { texte, statut: 'manquant', produit: null, manuel: true };

	/** @type {ProduitEnStock | null} */
	let produit = null;
	let manuel = false;
	if (choix) {
		manuel = true;
		// Produit choisi à la main mais plus en stock (consommé) : « à acheter ».
		produit = stock.find((p) => p.id === choix) ?? null;
	} else {
		const mots = new Set(motsCles(texte));
		if ([...mots].some((m) => DE_BASE.has(m)) && mots.size <= 2) {
			return { texte, statut: 'base', produit: null, manuel: false };
		}
		let meilleurScore = 0;
		for (const p of stock) {
			const motsProduit = motsCles(p.nom);
			if (motsProduit.length === 0 || !mots.has(motsProduit[0])) continue;
			const score = motsProduit.filter((m) => mots.has(m)).length;
			if (score > meilleurScore || (score === meilleurScore && produit && plusUrgent(p, produit))) {
				meilleurScore = score;
				produit = p;
			}
		}
	}

	if (!produit) return { texte, statut: 'manquant', produit: null, manuel };
	// Seulement des articles périmés : on le signale (à vérifier avant de cuisiner).
	const utilisable = produit.articles.some((a) => etatPeremption(a.jour).statut !== 'perime');
	return { texte, statut: utilisable ? 'ok' : 'perime', produit, manuel };
}

/** Date de péremption la plus proche d'un produit (« 9999 » si aucune). */
function premiereDate(/** @type {ProduitEnStock} */ p) {
	return p.articles.map((a) => a.jour || '9999').sort()[0] ?? '9999';
}

function plusUrgent(/** @type {ProduitEnStock} */ a, /** @type {ProduitEnStock} */ b) {
	return premiereDate(a) < premiereDate(b);
}

/**
 * Compare toute une recette et compte ce qui est en stock.
 * @param {{ texte: string, produit?: string }[]} ingredients
 * @param {ProduitEnStock[]} stock
 */
export function comparerRecette(ingredients, stock) {
	const lignes = ingredients.map((i) => comparerIngredient(i, stock));
	const aCompter = lignes.filter((l) => l.statut !== 'base');
	return {
		lignes,
		enStock: aCompter.filter((l) => l.statut === 'ok').length,
		total: aCompter.length
	};
}

/**
 * Texte collé (une ligne par ingrédient) → liste d'ingrédients.
 * Les puces et tirets en début de ligne sont retirés.
 * @param {string} texte
 * @returns {{ texte: string, produit: string }[]}
 */
export function lignesIngredients(texte) {
	return texte
		.split(/\r?\n/)
		.map((l) => l.replace(/^\s*([-•*·–—]|\d+[.)])\s+/, '').replace(/\s+/g, ' ').trim())
		.filter(Boolean)
		.slice(0, 80)
		.map((l) => ({ texte: l.slice(0, 300), produit: '' }));
}

/**
 * Texte collé → étapes (une par ligne ; numéros « 1. » ou « 2) » retirés).
 * @param {string} texte
 * @returns {string[]}
 */
export function lignesEtapes(texte) {
	return texte
		.split(/\r?\n/)
		.map((l) => l.replace(/^\s*(\d+\s*[.)-]|[-•*·])\s*/, '').trim())
		.filter(Boolean)
		.slice(0, 80)
		.map((l) => l.slice(0, 2000));
}
