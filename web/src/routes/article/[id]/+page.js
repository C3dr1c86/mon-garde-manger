import { chargerArticle } from '#lib/stock.js';
import { echecChargement } from '#lib/erreurs.js';

// [id] dans le nom du dossier = paramètre d'URL : /article/abc123 → params.id = 'abc123'
export async function load({ params }) {
	try {
		return await chargerArticle(params.id); // { article, copieDu }
	} catch (e) {
		echecChargement(e);
	}
}
