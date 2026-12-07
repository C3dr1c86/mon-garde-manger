/**
 * Emplacements possibles d'un article.
 * `valeur` doit correspondre EXACTEMENT aux valeurs du champ « location »
 * définies dans la migration PocketBase.
 */
export const EMPLACEMENTS = [
	{ valeur: 'placard', libelle: 'Placard', icone: '🗄️' },
	{ valeur: 'frigo', libelle: 'Frigo', icone: '🧊' },
	{ valeur: 'congelateur', libelle: 'Congélateur', icone: '❄️' },
	{ valeur: 'cave', libelle: 'Cave', icone: '🍷' },
	{ valeur: 'autre', libelle: 'Autre', icone: '📦' }
];

/** @param {string} valeur */
export function libelleEmplacement(valeur) {
	return EMPLACEMENTS.find((e) => e.valeur === valeur)?.libelle ?? valeur;
}

/** Unités proposées dans le formulaire (la saisie reste libre). */
export const UNITES = ['pièce', 'g', 'kg', 'ml', 'cl', 'l', 'boîte', 'bocal', 'bouteille', 'paquet', 'sachet', 'pot'];
