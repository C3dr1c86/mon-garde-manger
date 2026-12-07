// Mise en forme pour l'affichage, à la française.

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/**
 * « 0.5 » + « kg » → « 0,5 kg » ; sans unité → « 0,5 ».
 * @param {number} quantite
 * @param {string} unite
 */
export function formaterQuantite(quantite, unite) {
	return unite ? `${nombre.format(quantite)} ${unite}` : nombre.format(quantite);
}
