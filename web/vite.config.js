import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

// Adresse de PocketBase vue depuis le serveur de dev Vite.
// - dans Docker Compose : http://pocketbase:8090 (variable PB_URL)
// - en lançant `npm run dev` directement sur le Mac : http://127.0.0.1:8090
const PB_URL = process.env.PB_URL || 'http://127.0.0.1:8090';

// `npm run dev:telephone` : HTTPS avec un certificat auto-signé, accessible sur le
// réseau local. Indispensable pour tester le scanner sur un téléphone, car les
// navigateurs n'autorisent la caméra qu'en HTTPS (ou sur localhost).
const HTTPS_DEV = process.env.VITE_HTTPS === '1';

export default defineConfig({
	plugins: [
		...(HTTPS_DEV ? [basicSsl()] : []),
		sveltekit({
			compilerOptions: {
				// Mode « runes » de Svelte 5 pour tout le code du projet.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Application 100 % statique (SPA) : le build produit des fichiers HTML/JS/CSS
			// que PocketBase servira lui-même en production (dossier pb_public).
			// `fallback` : toute URL inconnue renvoie index.html, et le routeur
			// SvelteKit affiche la bonne page côté navigateur.
			adapter: adapter({ fallback: 'index.html' }),

			// Politique de sécurité du contenu (CSP) : le navigateur refuse tout script,
			// toute image ou toute connexion qui ne vient pas des sources listées ici.
			// Protège contre l'injection de code (XSS) : même si un texte piégé
			// arrivait dans la page, il ne pourrait ni exécuter de script externe
			// ni envoyer des données ailleurs.
			// mode 'hash' : SvelteKit ajoute l'empreinte de SON script de démarrage
			// (écrit dans index.html) et place la politique dans une balise <meta>.
			// Les en-têtes qui ne peuvent pas aller dans <meta> (frame-ancestors…)
			// sont ajoutés par PocketBase (pocketbase/pb_hooks/cache.pb.js).
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// 'unsafe-inline' pour les styles seulement : attributs style= de Svelte
					// et du scanner (sans risque d'exécution de code).
					'style-src': ['self', 'unsafe-inline'],
					// Photos des produits : Open Food Facts uniquement.
					// data: et blob: : images générées par le scanner.
					'img-src': ['self', 'data:', 'blob:', 'https://images.openfoodfacts.org', 'https://static.openfoodfacts.org'],
					'media-src': ['self', 'blob:'],
					// L'application ne parle qu'à son propre serveur (l'IA et Open Food
					// Facts sont appelés par le serveur, jamais par le navigateur).
					'connect-src': ['self'],
					'worker-src': ['self'],
					'manifest-src': ['self'],
					'font-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self']
				}
			}
		})
	],

	server: {
		// En dev, le navigateur parle uniquement à Vite (port 5173), qui transmet
		// les appels API à PocketBase. Résultat : même origine qu'en production,
		// donc aucun problème de CORS et le même code partout.
		proxy: {
			'/api': PB_URL, // API REST + temps réel
			// Interface d'administration PocketBase. Attention : '/_/' avec la barre finale,
			// sinon la règle attraperait aussi '/_app/…', les fichiers de l'app construite.
			'/_/': PB_URL
		}
	}
});
