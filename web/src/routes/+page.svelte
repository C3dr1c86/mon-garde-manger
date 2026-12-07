<script>
	// Page d'accueil provisoire (jalon 1) : elle vérifie seulement que
	// toute la chaîne fonctionne : navigateur → (Vite) → PocketBase.
	// Elle sera remplacée par la liste du stock au jalon 3.
	import { onMount } from 'svelte';
	import { pb } from '#lib/pocketbase.js';

	/** @type {'verification' | 'ok' | 'erreur'} */
	let etat = $state('verification');
	let message = $state('');

	async function verifierServeur() {
		etat = 'verification';
		try {
			// /api/health est une route publique de PocketBase qui répond « API is healthy ».
			const reponse = await pb.health.check();
			etat = 'ok';
			message = reponse.message;
		} catch (erreur) {
			etat = 'erreur';
			message = erreur instanceof Error ? erreur.message : String(erreur);
		}
	}

	// Lancement automatique une fois la page affichée.
	onMount(verifierServeur);
</script>

<main>
	<h1>Mon Garde-Manger</h1>
	<p>Squelette de l'application : jalon 1.</p>

	<!-- role="status" : les lecteurs d'écran annoncent le changement d'état -->
	<p role="status" class="etat {etat}">
		{#if etat === 'verification'}
			Connexion au serveur…
		{:else if etat === 'ok'}
			✔ Serveur PocketBase joignable ({message})
		{:else}
			✖ Serveur PocketBase injoignable : {message}
		{/if}
	</p>

	<button type="button" onclick={verifierServeur}>Vérifier à nouveau</button>
</main>

<style>
	.etat {
		padding: 0.75rem 1rem;
		border-radius: var(--rayon);
		background: var(--couleur-surface);
		border: 1px solid var(--couleur-bordure);
	}
	.ok {
		color: var(--couleur-ok);
		border-color: var(--couleur-ok);
	}
	.erreur {
		color: var(--couleur-perime);
		border-color: var(--couleur-perime);
	}
</style>
