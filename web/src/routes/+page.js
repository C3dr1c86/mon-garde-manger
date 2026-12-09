import { chargerStock } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// `load` s'exécute AVANT l'affichage de la page : la page reçoit
// directement les données dans `data`, sans état « chargement » à gérer.
// SvelteKit la relance à chaque fois qu'on revient sur cette page.
export async function load() {
	try {
		// { articles, copieDu } : copieDu est la date de la copie locale si on est hors ligne.
		return await chargerStock();
	} catch (e) {
		echecChargement(e);
	}
}
