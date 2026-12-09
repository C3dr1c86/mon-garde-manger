/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

/**
 * Service worker de Mon Garde-Manger (enregistré automatiquement par SvelteKit).
 *
 * Son seul rôle : que l'APPLICATION s'ouvre même sans réseau.
 * - À l'installation, il met en cache la « coquille » : HTML, JS, CSS, icônes.
 * - Il ne met JAMAIS en cache l'API PocketBase (/api/, /_/) : les données du stock
 *   gardées pour le hors-ligne sont gérées par l'application (voir lib/horsligne.js),
 *   ce qui évite de servir par erreur des données d'un autre compte ou périmées.
 *
 * Mise à jour : une nouvelle version s'installe en arrière-plan puis ATTEND.
 * L'application affiche « Nouvelle version disponible » et c'est l'utilisateur
 * qui déclenche le passage (message SKIP_WAITING), sans couper une saisie en cours.
 */
import { self } from '$app/service-worker';
import { immutable, assets } from '$app/manifest';
import { version } from '$app/environment';

const CACHE = `garde-manger-${version}`;

// Page d'entrée de la SPA : toutes les adresses (/, /ajouter, /article/…) l'utilisent.
const COQUILLE = '/';

// Fichiers du build (noms avec empreinte, ne changent jamais) + dossier static/.
// robots.txt n'a rien à faire hors ligne.
const A_METTRE_EN_CACHE = [
	COQUILLE,
	...immutable.map((f) => f.path),
	...assets.map((f) => f.path).filter((p) => !p.endsWith('robots.txt'))
].map((p) => (p.startsWith('/') ? p : `/${p}`));
const FICHIERS = new Set(A_METTRE_EN_CACHE);

self.addEventListener('install', (evenement) => {
	evenement.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(A_METTRE_EN_CACHE)));
});

self.addEventListener('activate', (evenement) => {
	// Supprime les caches des versions précédentes.
	evenement.waitUntil(
		caches.keys().then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
	);
});

// Demandé par l'application quand l'utilisateur clique sur « Mettre à jour ».
self.addEventListener('message', (evenement) => {
	if (evenement.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (evenement) => {
	const requete = evenement.request;
	if (requete.method !== 'GET') return;

	const url = new URL(requete.url);
	// Autres sites (images Open Food Facts…) : le navigateur s'en occupe.
	if (url.origin !== self.location.origin) return;
	// API et administration PocketBase : toujours le réseau, jamais de cache.
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/')) return;

	// Fichiers de l'application : depuis le cache (instantané, marche hors ligne).
	if (FICHIERS.has(url.pathname) && requete.mode !== 'navigate') {
		evenement.respondWith(
			caches.match(url.pathname).then((enCache) => enCache ?? fetch(requete))
		);
		return;
	}

	// Ouverture d'une page : le réseau d'abord (version la plus récente),
	// la coquille en cache si le réseau ne répond pas.
	if (requete.mode === 'navigate') {
		evenement.respondWith(
			fetch(requete).catch(async () => {
				const coquille = await caches.match(COQUILLE);
				return coquille ?? Response.error();
			})
		);
	}
	// Le reste : comportement normal du navigateur.
});
