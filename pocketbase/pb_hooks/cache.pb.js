/// <reference path="../../data/pb_data/types.d.ts" />

/**
 * En-têtes de cache des fichiers de l'application (dossier pb_public).
 *
 * PocketBase n'en met aucun par défaut ; Cloudflare et le navigateur choisissent
 * alors eux-mêmes une durée, ce qui peut retarder une mise à jour de plusieurs heures.
 *
 * - /_app/immutable/… : noms avec empreinte (ex. app.C-NuiXOi.js), le contenu
 *   ne change jamais → cache d'un an.
 * - /_app/… introuvable (ancien fichier, après une mise à jour) : vrai 404.
 *   Sans cela, PocketBase renverrait index.html (repli de la SPA) avec un code 200,
 *   et Cloudflare garderait un an cette page HTML à la place d'un fichier JS.
 * - tout le reste (index.html, service-worker.js, manifest.json, icônes) :
 *   « no-cache » = toujours revérifier auprès du serveur (réponse 304 si inchangé).
 *   Indispensable pour que les nouvelles versions de l'app arrivent rapidement.
 * - /api/ et /_/ : on ne touche à rien (PocketBase gère).
 */
routerUse((e) => {
	const chemin = e.request.url.path;
	if (chemin.startsWith('/api/') || chemin.startsWith('/_/')) return e.next();

	const entetes = e.response.header();

	if (chemin.startsWith('/_app/')) {
		// Dossier public passé à PocketBase (--publicDir=…), « pb_public » par défaut.
		let dossier = 'pb_public';
		const args = $os.args;
		for (let i = 0; i < args.length; i++) {
			if (args[i].startsWith('--publicDir=')) dossier = args[i].slice('--publicDir='.length);
			else if (args[i] === '--publicDir' && i + 1 < args.length) dossier = args[i + 1];
		}

		let existe = chemin.indexOf('..') < 0;
		if (existe) {
			try {
				existe = !$os.stat(dossier + chemin).isDir();
			} catch (_) {
				existe = false;
			}
		}
		if (!existe) {
			entetes.set('Cache-Control', 'no-store');
			throw new NotFoundError('Fichier introuvable.');
		}
	}

	entetes.set(
		'Cache-Control',
		chemin.startsWith('/_app/immutable/') ? 'public, max-age=31536000, immutable' : 'no-cache'
	);
	return e.next();
});
