/**
 * Copie locale du dernier stock chargé, pour le consulter sans réseau.
 *
 * - Enregistrée dans le localStorage à chaque chargement réussi du stock.
 * - Relue seulement quand le serveur est injoignable (erreur réseau, statut 0).
 * - Effacée à la déconnexion (voir session.svelte.js) : rien ne reste sur un
 *   appareil partagé une fois qu'on s'est déconnecté.
 *
 * Quelques centaines d'articles = quelques centaines de Ko au plus :
 * le localStorage (≈ 5 Mo) suffit largement, sans dépendance supplémentaire.
 */

const CLE = 'garde-manger:stock';

/**
 * @typedef {Object} CopieStock
 * @property {string} date               moment de l'enregistrement (ISO 8601)
 * @property {any[]} enregistrements     enregistrements PocketBase bruts (avec expand.product)
 */

/** @param {any[]} enregistrements */
export function sauverStock(enregistrements) {
	try {
		/** @type {CopieStock} */
		const copie = { date: new Date().toISOString(), enregistrements };
		localStorage.setItem(CLE, JSON.stringify(copie));
	} catch {
		// Stockage plein ou interdit (navigation privée) : tant pis pour le hors-ligne.
	}
}

/** @returns {CopieStock | null} */
export function lireStock() {
	try {
		const brut = localStorage.getItem(CLE);
		if (!brut) return null;
		const copie = JSON.parse(brut);
		return Array.isArray(copie?.enregistrements) && typeof copie.date === 'string' ? copie : null;
	} catch {
		return null;
	}
}

export function effacerStock() {
	try {
		localStorage.removeItem(CLE);
	} catch {
		// rien à faire
	}
}

/**
 * L'erreur vient-elle d'une absence de réseau (et non d'un refus du serveur) ?
 * Le SDK PocketBase met le statut 0 quand la requête n'a obtenu aucune réponse.
 * @param {unknown} erreur
 */
export function estErreurReseau(erreur) {
	return /** @type {{ status?: number }} */ (erreur)?.status === 0;
}

/**
 * « le 9 décembre à 10:32 » (ou « aujourd'hui à 10:32 »).
 * @param {string} iso
 * @param {Date} [maintenant]
 */
export function formaterDateCopie(iso, maintenant = new Date()) {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return 'à une date inconnue';
	const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
	const memeJour = d.toDateString() === maintenant.toDateString();
	if (memeJour) return `aujourd’hui à ${heure}`;
	const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
	return `le ${jour} à ${heure}`;
}
