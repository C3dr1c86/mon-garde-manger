import { chargerRecette } from '#lib/mesrecettes.js';
import { chargerStock } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// Une recette + le stock, pour comparer les ingrédients.
export async function load({ params }) {
	try {
		const [r, s] = await Promise.all([chargerRecette(params.id), chargerStock()]);
		return { recette: r.recette, articles: s.articles, copieDu: r.copieDu ?? s.copieDu };
	} catch (e) {
		echecChargement(e);
	}
}
