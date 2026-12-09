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
			adapter: adapter({ fallback: 'index.html' })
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
