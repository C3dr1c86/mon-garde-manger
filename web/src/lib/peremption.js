/**
 * Calculs autour des dates de péremption.
 *
 * Principe : une date de péremption est une date de CALENDRIER (« le 15 janvier »),
 * pas un instant précis. On ne manipule donc que des chaînes « AAAA-MM-JJ » et on
 * compare des jours entiers, sans fuseau horaire. Sinon, une date enregistrée à
 * minuit UTC peut s'afficher la veille en France : le bug classique.
 *
 * PocketBase stocke les dates sous la forme « 2027-01-15 00:00:00.000Z » :
 * les 10 premiers caractères suffisent.
 */

/** Nombre de jours en dessous duquel un produit est « bientôt périmé ». */
export const SEUIL_BIENTOT_JOURS = 7;

/**
 * Extrait « AAAA-MM-JJ » d'une date PocketBase. Chaîne vide si pas de date.
 * @param {string | null | undefined} datePocketBase
 */
export function jourCalendaire(datePocketBase) {
	return datePocketBase ? datePocketBase.slice(0, 10) : '';
}

/**
 * Convertit « AAAA-MM-JJ » (valeur d'un <input type="date">) au format
 * attendu par PocketBase. Chaîne vide si pas de date.
 * @param {string} jour
 */
export function versDatePocketBase(jour) {
	return jour ? `${jour} 00:00:00.000Z` : '';
}

/**
 * Date du jour au format « AAAA-MM-JJ », dans le fuseau du navigateur.
 * @param {Date} [maintenant]
 */
export function aujourdhui(maintenant = new Date()) {
	const a = maintenant.getFullYear();
	const m = String(maintenant.getMonth() + 1).padStart(2, '0');
	const j = String(maintenant.getDate()).padStart(2, '0');
	return `${a}-${m}-${j}`;
}

/**
 * Nombre de jours entre aujourd'hui et la date de péremption.
 * 0 = périme aujourd'hui, négatif = déjà périmé, null = pas de date.
 * @param {string} jour « AAAA-MM-JJ »
 * @param {string} [reference] « AAAA-MM-JJ », aujourd'hui par défaut
 */
export function joursRestants(jour, reference = aujourdhui()) {
	if (!jour) return null;
	// Date.UTC sur les deux dates : on compte des jours pleins, sans effet
	// de l'heure d'été ni du fuseau horaire.
	const [a1, m1, j1] = jour.split('-').map(Number);
	const [a2, m2, j2] = reference.split('-').map(Number);
	const MS_PAR_JOUR = 24 * 60 * 60 * 1000;
	return Math.round((Date.UTC(a1, m1 - 1, j1) - Date.UTC(a2, m2 - 1, j2)) / MS_PAR_JOUR);
}

/**
 * @typedef {'perime' | 'bientot' | 'ok' | 'sans-date'} StatutPeremption
 */

/**
 * Statut (pour la couleur du badge) et texte à afficher (le badge n'est
 * jamais porté par la couleur seule : accessibilité).
 * @param {string} jour « AAAA-MM-JJ » ou ''
 * @param {string} [reference]
 * @returns {{ statut: StatutPeremption, texte: string }}
 */
export function etatPeremption(jour, reference = aujourdhui()) {
	const jours = joursRestants(jour, reference);

	if (jours === null) return { statut: 'sans-date', texte: 'Sans date' };
	if (jours < 0) return { statut: 'perime', texte: `Périmé depuis ${-jours} j` };
	if (jours === 0) return { statut: 'bientot', texte: "Périme aujourd'hui" };
	if (jours === 1) return { statut: 'bientot', texte: 'Périme demain' };
	if (jours < SEUIL_BIENTOT_JOURS) return { statut: 'bientot', texte: `Périme dans ${jours} j` };
	return { statut: 'ok', texte: `Jusqu'au ${formaterDate(jour)}` };
}

/**
 * « 2027-01-15 » → « 15/01/2027 »
 * @param {string} jour
 */
export function formaterDate(jour) {
	if (!jour) return '';
	const [a, m, j] = jour.split('-');
	return `${j}/${m}/${a}`;
}

/**
 * Fonction de tri : les dates les plus proches d'abord, les articles
 * sans date à la fin, puis par nom pour départager.
 * @param {{ jour: string, nom: string }} a
 * @param {{ jour: string, nom: string }} b
 */
export function comparerParPeremption(a, b) {
	if (a.jour !== b.jour) {
		if (!a.jour) return 1;
		if (!b.jour) return -1;
		return a.jour < b.jour ? -1 : 1; // « AAAA-MM-JJ » se compare comme du texte
	}
	return a.nom.localeCompare(b.nom, 'fr');
}
