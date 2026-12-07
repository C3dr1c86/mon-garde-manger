<script>
	// Page d'accueil provisoire (jalon 2) : elle montre que la connexion
	// fonctionne et que les règles d'accès laissent passer un utilisateur connecté.
	// Elle sera remplacée par la liste du stock au jalon 3.
	import { onMount } from 'svelte';
	import { pb } from '#lib/pocketbase.js';
	import { session } from '#lib/session.svelte.js';

	/** @type {{ produits: number, articles: number } | null} */
	let compteurs = $state(null);
	let erreur = $state('');

	onMount(async () => {
		try {
			// getList(1, 1) : on ne demande qu'un élément, seul le total nous intéresse.
			const [produits, articles] = await Promise.all([
				pb.collection('products').getList(1, 1),
				pb.collection('stock_items').getList(1, 1)
			]);
			compteurs = { produits: produits.totalItems, articles: articles.totalItems };
		} catch (e) {
			erreur = e instanceof Error ? e.message : String(e);
		}
	});
</script>

<main>
	<h1>Bonjour {session.utilisateur?.name || session.utilisateur?.email}</h1>

	<div class="carte" role="status">
		{#if erreur}
			<p class="message-erreur">Impossible de lire le stock : {erreur}</p>
		{:else if compteurs}
			<p>
				{compteurs.produits} produit(s) dans le catalogue,
				{compteurs.articles} article(s) en stock.
			</p>
		{:else}
			<p>Chargement…</p>
		{/if}
	</div>

	<p>La gestion du stock arrive au jalon 3.</p>
</main>
