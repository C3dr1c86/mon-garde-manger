<script>
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session, deconnecter, rafraichirSession } from '#lib/session.svelte.js';

	let { children } = $props();

	// Onglets de la barre de navigation du bas (Recettes arrivera au jalon 7).
	const onglets = [
		{ href: '/', libelle: 'Stock', icone: '🥫' },
		{ href: '/ajouter', libelle: 'Ajouter', icone: '➕' }
	];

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

<div class:avec-navigation={session.utilisateur}>
	{@render children()}
</div>

{#if session.utilisateur}
	<!-- Navigation en bas de l'écran : atteignable avec le pouce -->
	<nav class="navigation" aria-label="Navigation principale">
		{#each onglets as o (o.href)}
			<a href={o.href} aria-current={page.url.pathname === o.href ? 'page' : undefined}>
				<span aria-hidden="true">{o.icone}</span>
				{o.libelle}
			</a>
		{/each}
	</nav>
{/if}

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
		border: none;
	}

	/* Espace sous le contenu pour qu'il ne passe pas sous la barre du bas */
	.avec-navigation {
		padding-bottom: calc(72px + env(safe-area-inset-bottom));
	}
	.navigation {
		position: fixed;
		inset: auto 0 0 0;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		background: var(--couleur-surface);
		border-top: 1px solid var(--couleur-bordure);
		/* marge pour la barre d'accueil des iPhone */
		padding-bottom: env(safe-area-inset-bottom);
	}
	.navigation a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 64px;
		color: var(--couleur-texte-doux);
		text-decoration: none;
		font-weight: 600;
		font-size: 0.875rem;
	}
	.navigation a[aria-current='page'] {
		color: var(--couleur-primaire);
		box-shadow: inset 0 3px 0 var(--couleur-primaire);
	}
</style>
