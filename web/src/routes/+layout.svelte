<script>
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { session, deconnecter, rafraichirSession } from '#lib/session.svelte.js';

	let { children } = $props();

	onMount(async () => {
		// Prolonge la session, ou la ferme si le serveur ne reconnaît plus le jeton.
		// (Si on n'était pas connecté, la garde de +layout.js a déjà redirigé.)
		const revoquee = await rafraichirSession();
		if (revoquee) {
			goto('/connexion', { replaceState: true });
		}
	});

	function seDeconnecter() {
		deconnecter();
		goto('/connexion', { replaceState: true });
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if session.utilisateur}
	<header class="entete">
		<a href="/" class="marque">Mon Garde-Manger</a>
		<button type="button" class="secondaire" onclick={seDeconnecter}>Se déconnecter</button>
	</header>
{/if}

{@render children()}

<style>
	.entete {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.5rem 1rem;
		background: var(--couleur-primaire);
		color: #fff;
	}
	.marque {
		color: #fff;
		font-weight: 700;
		font-size: 1.125rem;
		text-decoration: none;
		/* cible tactile suffisante pour le lien */
		min-height: var(--cible-tactile);
		display: inline-flex;
		align-items: center;
	}
	/* Bouton clair sur l'en-tête vert */
	.entete .secondaire {
		background: #fff;
		color: var(--couleur-primaire);
	}
</style>
