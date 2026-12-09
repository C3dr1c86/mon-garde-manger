/**
 * « Mes recettes » : recettes importées (collection PocketBase « recipes »).
 *
 * Comme pour le stock, la dernière liste chargée est copiée dans le navigateur
 * pour rester consultable sans réseau (effacée à la déconnexion).
 */
import { pb } from './pocketbase.js';
import { estErreurReseau } from './horsligne.js';

/**
 * @typedef {Object} Ingredient
 * @property {string} texte      la ligne de la recette
 * @property {string} produit    '' = automatique, id d'un produit, '-' = « pas en stock »
 */

/**
 * @typedef {Object} MaRecette
 * @property {string} id
 * @property {string} titre
 * @property {string} source_url
 * @property {string} portions
 * @property {Ingredient[]} ingredients
 * @property {string[]} etapes
 */

const CLE = 'garde-manger:mes-recettes';

/**
 * Lecture tolérante d'un enregistrement (le JSON pourrait avoir été modifié
 * à la main dans l'administration).
 * @param {import('pocketbase').RecordModel} r
 * @returns {MaRecette}
 */
function versRecette(r) {
	const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
	return {
		id: r.id,
		titre: r.title,
		source_url: r.source_url ?? '',
		portions: r.servings ?? '',
		ingredients: ingredients
			.filter((i) => i && typeof i.texte === 'string')
			.map((i) => ({ texte: i.texte, produit: typeof i.produit === 'string' ? i.produit : '' })),
		etapes: Array.isArray(r.steps) ? r.steps.filter((e) => typeof e === 'string') : []
	};
}

/**
 * Toutes les recettes, par ordre alphabétique.
 * @returns {Promise<{ recettes: MaRecette[], copieDu: string | null }>}
 */
export async function chargerRecettes() {
	try {
		const enregistrements = await pb.collection('recipes').getFullList({ sort: 'title' });
		try {
			localStorage.setItem(CLE, JSON.stringify({ date: new Date().toISOString(), enregistrements }));
		} catch {
			// stockage plein ou interdit : pas de copie hors ligne
		}
		return { recettes: enregistrements.map(versRecette), copieDu: null };
	} catch (e) {
		const copie = estErreurReseau(e) ? lireCopie() : null;
		if (!copie) throw e;
		return { recettes: copie.enregistrements.map(versRecette), copieDu: copie.date };
	}
}

/**
 * Une recette (hors ligne : depuis la dernière copie).
 * @param {string} id
 * @returns {Promise<{ recette: MaRecette, copieDu: string | null }>}
 */
export async function chargerRecette(id) {
	try {
		return { recette: versRecette(await pb.collection('recipes').getOne(id)), copieDu: null };
	} catch (e) {
		const copie = estErreurReseau(e) ? lireCopie() : null;
		const trouvee = copie?.enregistrements.find((/** @type {any} */ r) => r.id === id);
		if (!copie || !trouvee) throw e;
		return { recette: versRecette(trouvee), copieDu: copie.date };
	}
}

/** @returns {{ date: string, enregistrements: any[] } | null} */
function lireCopie() {
	try {
		const copie = JSON.parse(localStorage.getItem(CLE) ?? 'null');
		return Array.isArray(copie?.enregistrements) && typeof copie.date === 'string' ? copie : null;
	} catch {
		return null;
	}
}

/** Appelé à la déconnexion (voir session.svelte.js). */
export function effacerMesRecettes() {
	try {
		localStorage.removeItem(CLE);
	} catch {
		// rien à faire
	}
}

/**
 * Lit une recette sur un site (route serveur /api/recipes/import).
 * @param {string} url
 * @returns {Promise<{ titre: string, portions: string, ingredients: string[], etapes: string[], source_url: string }>}
 */
export async function importerDepuisLien(url) {
	return pb.send('/api/recipes/import', { method: 'POST', body: { url: url.trim() } });
}

/**
 * @param {{ titre: string, portions: string, source_url: string, ingredients: Ingredient[], etapes: string[] }} r
 * @returns {Promise<string>} l'id de la recette créée
 */
export async function creerRecette(r) {
	const cree = await pb.collection('recipes').create({
		title: r.titre.trim(),
		servings: r.portions.trim(),
		source_url: r.source_url,
		ingredients: r.ingredients,
		steps: r.etapes
	});
	return cree.id;
}

/**
 * Enregistre les associations ingrédient ↔ produit corrigées à la main.
 * @param {string} id
 * @param {Ingredient[]} ingredients
 */
export async function enregistrerIngredients(id, ingredients) {
	return pb.collection('recipes').update(id, { ingredients });
}

/** @param {string} id */
export async function supprimerRecette(id) {
	return pb.collection('recipes').delete(id);
}
