<script>
	import '../app.css';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session, deconnecter, rafraichirSession } from '#lib/session.svelte.js';
	import { pwa, demarrerPwa, appliquerMiseAJour } from '#lib/pwa.svelte.js';

	let { children } = $props();

	// Onglets de la barre de navigation du bas.
	const onglets = [
		{ href: '/', libelle: 'Stock', icone: '🥫' },
		{ href: '/ajouter', libelle: 'Ajouter', icone: '➕' },
		{ href: '/recettes', libelle: 'Recettes', icone: '🍲' }
	];

	/** L'onglet Recettes reste actif dans ses sous-pages (/recettes/…). */
	function ongletActif(/** @type {string} */ href) {
		const chemin = page.url.pathname;
		return href === '/recettes' ? chemin === href || chemin.startsWith(href + '/') : chemin === href;
	}

	onMount(async () => {
		// Réseau (en ligne / hors ligne) et mises à jour de l'application.
		demarrerPwa();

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

{#if session.utilisateur}
	<header class="entete">
		<a href="/" class="marque">Mon Garde-Manger</a>
		<button type="button" class="secondaire" onclick={seDeconnecter}>Se déconnecter</button>
	</header>
{/if}

<!-- Bandeaux d'information (role="status" : annoncés par les lecteurs d'écran) -->
<div role="status">
	{#if pwa.majDisponible}
		<div class="bandeau maj">
			<span>Une nouvelle version de l’application est disponible.</span>
			<button type="button" onclick={appliquerMiseAJour}>Mettre à jour</button>
		</div>
	{/if}
	<!-- Sur les pages qui montrent la copie locale, l'avis détaillé suffit. -->
	{#if !pwa.enLigne && !page.data?.copieDu}
		<p class="bandeau hors-ligne">
			<span aria-hidden="true">📴</span> Pas de réseau : consultation seule.
		</p>
	{/if}
</div>

<div class:avec-navigation={session.utilisateur}>
	{@render children()}
</div>

{#if session.utilisateur}
	<!-- Navigation en bas de l'écran : atteignable avec le pouce -->
	<nav class="navigation" aria-label="Navigation principale">
		{#each onglets as o (o.href)}
			<a href={o.href} aria-current={ongletActif(o.href) ? 'page' : undefined}>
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

	.bandeau {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 1rem;
		margin: 0;
		padding: 0.5rem 1rem;
		text-align: center;
		font-weight: 600;
	}
	.bandeau.maj {
		background: #e6f0e8;
		color: var(--couleur-texte);
	}
	.bandeau.hors-ligne {
		background: #fff4e5;
		color: var(--couleur-texte);
	}

	/* Espace sous le contenu pour qu'il ne passe pas sous la barre du bas */
	.avec-navigation {
		padding-bottom: calc(72px + env(safe-area-inset-bottom));
	}
	.navigation {
		position: fixed;
		inset: auto 0 0 0;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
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
