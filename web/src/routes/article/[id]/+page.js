import { chargerArticle } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// [id] dans le nom du dossier = paramètre d'URL : /article/abc123 → params.id = 'abc123'
export async function load({ params }) {
	try {
		return { article: await chargerArticle(params.id) };
	} catch (e) {
		echecChargement(e);
	}
}
