/**
 * État « application installable » partagé par toute l'interface :
 * - `enLigne` : le navigateur a-t-il du réseau ? (événements online/offline)
 * - `majDisponible` : une nouvelle version de l'app attend d'être activée.
 *
 * Le service worker lui-même est dans src/service-worker.js ;
 * SvelteKit l'enregistre automatiquement au démarrage.
 */

export const pwa = $state({
	enLigne: typeof navigator === 'undefined' ? true : navigator.onLine,
	majDisponible: false
});

/** @type {ServiceWorkerRegistration | undefined} */
let inscription;

/** À appeler une fois, au montage du layout. */
export function demarrerPwa() {
	window.addEventListener('online', () => (pwa.enLigne = true));
	window.addEventListener('offline', () => (pwa.enLigne = false));

	if (!('serviceWorker' in navigator)) return;

	// Le nouveau service worker a pris la main : on recharge pour utiliser la nouvelle version.
	let rechargement = false;
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (rechargement) return;
		rechargement = true;
		location.reload();
	});

	navigator.serviceWorker.ready.then((reg) => {
		inscription = reg;
		// Une version attendait déjà (installée lors d'une visite précédente).
		if (reg.waiting && navigator.serviceWorker.controller) pwa.majDisponible = true;

		reg.addEventListener('updatefound', () => {
			const nouveau = reg.installing;
			nouveau?.addEventListener('statechange', () => {
				// « installed » alors qu'une version tourne déjà = mise à jour prête.
				if (nouveau.state === 'installed' && navigator.serviceWorker.controller) {
					pwa.majDisponible = true;
				}
			});
		});

		// Une app installée reste ouverte longtemps : on vérifie les mises à jour
		// chaque fois qu'elle revient au premier plan.
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
		});
	});
}

/** Bouton « Mettre à jour » : active la version en attente (puis rechargement automatique). */
export function appliquerMiseAJour() {
	inscription?.waiting?.postMessage('SKIP_WAITING');
}
