import { chargerRecettes } from '#lib/mesrecettes.js';
import { chargerStock } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// Mes recettes + le stock (pour afficher « 5 ingrédients sur 7 en stock »).
export async function load() {
	try {
		const [r, s] = await Promise.all([chargerRecettes(), chargerStock()]);
		// copieDu : date de la plus ancienne copie locale utilisée (hors ligne), sinon null.
		return { recettes: r.recettes, articles: s.articles, copieDu: r.copieDu ?? s.copieDu };
	} catch (e) {
		echecChargement(e);
	}
}
