<script>
	// Ajout d'un article au stock (saisie manuelle).
	// Au jalon 4, un bouton « Scanner » viendra pré-remplir le produit.
	import { goto } from '$app/navigation';
	import ChampsArticle from '#lib/components/ChampsArticle.svelte';
	import { creerArticle, normaliser, trouverOuCreerProduit } from '#lib/stock.js';
	import { messageErreur } from '#lib/erreurs.js';

	/** @type {{ data: { produits: import('#lib/stock.js').Produit[] } }} */
	let { data } = $props();

	let nom = $state('');
	let marque = $state('');
	/** @type {import('#lib/stock.js').SaisieArticle} */
	let saisie = $state({ quantity: 1, unit: 'pièce', jour: '', location: 'placard', notes: '' });

	let erreur = $state('');
	let enCours = $state(false);

	/** Noms distincts pour l'autocomplétion. */
	const nomsConnus = $derived([...new Set(data.produits.map((p) => p.name))]);

	// Quand le nom tapé correspond à un produit connu, on propose sa marque.
	function completerMarque() {
		if (marque) return;
		const connu = data.produits.find((p) => normaliser(p.name) === normaliser(nom));
		if (connu) marque = connu.brand;
	}

	/** @param {SubmitEvent} evenement */
	async function enregistrer(evenement) {
		evenement.preventDefault();
		erreur = '';
		enCours = true;
		try {
			const produitId = await trouverOuCreerProduit(nom, marque, data.produits);
			await creerArticle(produitId, saisie);
			await goto('/');
		} catch (e) {
			erreur = messageErreur(e);
			enCours = false;
		}
	}
</script>

<main>
	<h1>Ajouter un article</h1>

	<form onsubmit={enregistrer} class="carte">
		<div class="champ">
			<label for="nom">Nom du produit</label>
			<input
				id="nom"
				list="produits-connus"
				bind:value={nom}
				onchange={completerMarque}
				maxlength="200"
				autocomplete="off"
				required
			/>
			<datalist id="produits-connus">
				{#each nomsConnus as n (n)}
					<option value={n}></option>
				{/each}
			</datalist>
		</div>

		<div class="champ">
			<label for="marque">Marque <span class="facultatif">(facultatif)</span></label>
			<input id="marque" bind:value={marque} maxlength="200" autocomplete="off" />
		</div>

		<ChampsArticle bind:saisie />

		{#if erreur}
			<p class="message-erreur" role="alert">{erreur}</p>
		{/if}

		<div class="actions">
			<a href="/" class="bouton secondaire">Annuler</a>
			<button type="submit" disabled={enCours}>{enCours ? 'Enregistrement…' : 'Ajouter'}</button>
		</div>
	</form>
</main>

<style>
	.facultatif {
		font-weight: 400;
		color: var(--couleur-texte-doux);
	}
</style>
