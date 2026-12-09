import { error } from '@sveltejs/kit';
import { chargerProduits } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';
import { estErreurReseau } from '#lib/horsligne.js';

// Les produits déjà connus servent à l'autocomplétion du nom.
export async function load() {
	try {
		return { produits: await chargerProduits() };
	} catch (e) {
		// Hors ligne, l'ajout est impossible : on le dit clairement.
		if (estErreurReseau(e)) {
			error(503, 'Pas de réseau : l’ajout d’un article demande une connexion. Le stock reste consultable.');
		}
		echecChargement(e);
	}
}
