/**
 * Recettes par IA : appel à la route serveur POST /api/recipes
 * (hook pocketbase/pb_hooks/recettes.pb.js) et copie locale des dernières
 * recettes proposées, pour les relire en cuisine même sans réseau.
 *
 * Le navigateur n'envoie que le nombre de personnes et l'envie : le serveur
 * lit lui-même le stock et garde la clé de l'API pour lui.
 */
import { pb } from './pocketbase.js';

/**
 * @typedef {Object} Recette
 * @property {string} titre
 * @property {string} resume
 * @property {number | null} duree_minutes
 * @property {number} personnes
 * @property {{ nom: string, jours: number | null }[]} du_stock   produits du stock utilisés
 * @property {string[]} ingredients
 * @property {string[]} a_acheter
 * @property {string[]} etapes
 */

/**
 * @typedef {Object} ResultatRecettes
 * @property {Recette[]} recettes
 * @property {number} nb_ingredients   nombre de produits du stock pris en compte
 * @property {string} date             moment de la proposition (ISO 8601)
 */

const CLE = 'garde-manger:recettes';

/**
 * Demande des idées de recettes au serveur.
 * @param {number} personnes
 * @param {string} envie
 * @returns {Promise<ResultatRecettes>}
 */
export async function demanderRecettes(personnes, envie) {
	const reponse = await pb.send('/api/recipes', {
		method: 'POST',
		body: { personnes, envie: envie.trim() }
	});
	/** @type {ResultatRecettes} */
	const resultat = {
		recettes: reponse.recettes,
		nb_ingredients: reponse.nb_ingredients,
		date: new Date().toISOString()
	};
	sauverRecettes(resultat);
	return resultat;
}

/** @param {ResultatRecettes} resultat */
function sauverRecettes(resultat) {
	try {
		localStorage.setItem(CLE, JSON.stringify(resultat));
	} catch {
		// Stockage plein ou interdit : on s'en passe.
	}
}

/** Dernières recettes proposées sur cet appareil, ou null. @returns {ResultatRecettes | null} */
export function lireDernieresRecettes() {
	try {
		const copie = JSON.parse(localStorage.getItem(CLE) ?? 'null');
		return Array.isArray(copie?.recettes) && typeof copie.date === 'string' ? copie : null;
	} catch {
		return null;
	}
}

/** Appelé à la déconnexion (voir session.svelte.js). */
export function effacerRecettes() {
	try {
		localStorage.removeItem(CLE);
	} catch {
		// rien à faire
	}
}

/**
 * Texte court sur l'urgence d'un produit utilisé : « périme demain »…
 * Chaîne vide si ce n'est pas urgent (7 jours ou plus, ou pas de date).
 * Le calcul des jours a été fait par le serveur au moment de la proposition.
 * @param {number | null} jours
 */
export function texteUrgence(jours) {
	if (jours === null || jours >= 7) return '';
	if (jours <= 0) return "périme aujourd'hui";
	if (jours === 1) return 'périme demain';
	return `périme dans ${jours} j`;
}

/**
 * « 1 h 15 », « 25 min » ; chaîne vide si inconnu.
 * @param {number | null} minutes
 */
export function formaterDuree(minutes) {
	if (!minutes) return '';
	if (minutes < 60) return `${minutes} min`;
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
