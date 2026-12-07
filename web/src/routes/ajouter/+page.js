import { chargerProduits } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// Les produits déjà connus servent à l'autocomplétion du nom.
export async function load() {
	try {
		return { produits: await chargerProduits() };
	} catch (e) {
		echecChargement(e);
	}
}
