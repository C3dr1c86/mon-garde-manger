<script>
	// Une recette importée, comparée au stock : ce que j'ai, ce qui me manque.
	// Chaque association ingrédient ↔ produit peut être corrigée (enregistrée pour toute la famille).
	import { goto } from '$app/navigation';
	import AvisCopie from '#lib/components/AvisCopie.svelte';
	import BadgePeremption from '#lib/components/BadgePeremption.svelte';
	import { comparerRecette, produitsEnStock } from '#lib/correspondance.js';
	import { enregistrerIngredients, supprimerRecette } from '#lib/mesrecettes.js';
	import { formaterQuantite } from '#lib/format.js';
	import { messageErreur } from '#lib/erreurs.js';

	/** @type {{ data: { recette: import('#lib/mesrecettes.js').MaRecette, articles: import('#lib/stock.js').Article[], copieDu: string | null } }} */
	let { data } = $props();

	const recette = $derived(data.recette);
	// Copie modifiable des associations (corrections à la main).
	let ingredients = $state(data.recette.ingredients.map((i) => ({ ...i })));

	const stock = $derived(produitsEnStock(data.articles));
	const bilan = $derived(comparerRecette(ingredients, stock));
	const aAcheter = $derived(bilan.lignes.filter((l) => l.statut === 'manquant' || l.statut === 'perime'));
	// Choix proposés dans « Corriger » : les produits en stock, par nom.
	const choixProduits = $derived([...stock].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));

	let message = $state('');
	let erreur = $state('');
	let confirmerSuppression = $state(false);

	const LIBELLES = { ok: 'En stock', perime: 'Périmé', manquant: 'À acheter', base: 'De base' };

	/**
	 * Correction d'une association, enregistrée tout de suite.
	 * @param {number} index
	 * @param {string} choix  '' automatique, id d'un produit, '-' pas en stock
	 */
	async function corriger(index, choix) {
		const avant = ingredients[index].produit;
		ingredients[index].produit = choix;
		erreur = '';
		try {
			await enregistrerIngredients(recette.id, ingredients);
			message = `« ${ingredients[index].texte} » : association enregistrée.`;
		} catch (e) {
			ingredients[index].produit = avant; // on remet comme avant
			erreur = messageErreur(e);
		}
	}

	async function copierListe() {
		const texte = aAcheter.map((l) => '- ' + l.texte).join('\n');
		try {
			await navigator.clipboard.writeText(texte);
			message = 'Liste de courses copiée : colle-la dans tes notes ou un message.';
		} catch {
			message = "Impossible de copier automatiquement : sélectionne la liste à la main.";
		}
	}

	async function supprimer() {
		erreur = '';
		try {
			await supprimerRecette(recette.id);
			await goto('/recettes', { replaceState: true });
		} catch (e) {
			erreur = messageErreur(e);
		}
	}

	/** Quantité totale en stock d'un produit (« 2 pièce + 500 g » si unités différentes). */
	function quantiteEnStock(/** @type {import('#lib/correspondance.js').ProduitEnStock} */ p) {
		return p.articles.map((a) => formaterQuantite(a.quantity, a.unit)).join(' + ');
	}

	/** Date la plus proche parmi les articles du produit. */
	function premierJour(/** @type {import('#lib/correspondance.js').ProduitEnStock} */ p) {
		return p.articles.map((a) => a.jour).filter(Boolean).sort()[0] ?? '';
	}
</script>

<main>
	<a href="/recettes" class="retour">← Mes recettes</a>
	<h1>{recette.titre}</h1>
	{#if recette.portions || recette.source_url}
		<p class="infos">
			{#if recette.portions}<span><span aria-hidden="true">👥</span> {recette.portions}</span>{/if}
			{#if recette.source_url}
				<a href={recette.source_url} target="_blank" rel="noopener noreferrer">
					Voir sur {new URL(recette.source_url).hostname}
				</a>
			{/if}
		</p>
	{/if}

	{#if data.copieDu}<AvisCopie copieDu={data.copieDu} />{/if}

	<p class="bilan" class:complet={bilan.enStock === bilan.total}>
		{#if bilan.enStock === bilan.total}
			<span aria-hidden="true">✅</span> Tu as tous les ingrédients.
		{:else}
			{bilan.enStock} ingrédient(s) sur {bilan.total} en stock.
		{/if}
	</p>

	<section class="carte" aria-labelledby="titre-ingredients">
		<h2 id="titre-ingredients">Ingrédients</h2>
		<ul class="ingredients">
			{#each bilan.lignes as l, i (i)}
				<li>
					<div class="ligne">
						<span class="texte">{l.texte}</span>
						<span class="statut {l.statut}">{LIBELLES[l.statut]}</span>
					</div>
					{#if l.produit}
						<p class="produit">
							{l.manuel ? 'Associé à' : 'Trouvé'} : {l.produit.nom} ({quantiteEnStock(l.produit)})
							<BadgePeremption jour={premierJour(l.produit)} />
						</p>
					{/if}
					{#if l.statut !== 'base' || ingredients[i].produit}
						<details>
							<summary>Corriger <span class="visuellement-cache">pour « {l.texte} »</span></summary>
							<label for="choix-{i}">Produit du stock pour « {l.texte} »</label>
							<select
								id="choix-{i}"
								value={ingredients[i].produit}
								onchange={(e) => corriger(i, e.currentTarget.value)}
							>
								<option value="">Automatique</option>
								<option value="-">Pas dans mon stock (à acheter)</option>
								{#each choixProduits as p (p.id)}
									<option value={p.id}>{p.nom}</option>
								{/each}
							</select>
						</details>
					{/if}
				</li>
			{/each}
		</ul>
		<p class="info" role="status">{message}</p>
		{#if erreur}<p class="message-erreur" role="alert">{erreur}</p>{/if}
	</section>

	{#if aAcheter.length}
		<section class="carte" aria-labelledby="titre-courses">
			<h2 id="titre-courses">À acheter ({aAcheter.length})</h2>
			<ul>
				{#each aAcheter as l, i (i)}<li>{l.texte}{l.statut === 'perime' ? ' (celui du stock est périmé)' : ''}</li>{/each}
			</ul>
			<button type="button" class="secondaire" onclick={copierListe}>Copier la liste de courses</button>
		</section>
	{/if}

	{#if recette.etapes.length}
		<section class="carte" aria-labelledby="titre-etapes">
			<h2 id="titre-etapes">Préparation</h2>
			<ol class="etapes">
				{#each recette.etapes as etape, i (i)}<li>{etape}</li>{/each}
			</ol>
		</section>
	{/if}

	<section class="carte zone-danger">
		{#if !confirmerSuppression}
			<button type="button" class="danger" onclick={() => (confirmerSuppression = true)}>Supprimer cette recette</button>
		{:else}
			<p role="alert">Supprimer définitivement « {recette.titre} » ?</p>
			<div class="actions">
				<button type="button" class="secondaire" onclick={() => (confirmerSuppression = false)}>Annuler</button>
				<button type="button" class="danger" onclick={supprimer}>Oui, supprimer</button>
			</div>
		{/if}
	</section>
</main>

<style>
	h1,
	main {
		overflow-wrap: anywhere;
	}
	h2 {
		font-size: 1.125rem;
		margin-top: 0;
	}
	.infos {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1rem;
		color: var(--couleur-texte-doux);
		font-weight: 600;
	}
	.infos a {
		display: inline-flex;
		align-items: center;
		min-height: var(--cible-tactile);
		color: var(--couleur-primaire);
	}
	.bilan {
		padding: 0.75rem 1rem;
		border-radius: 8px;
		border-left: 4px solid var(--couleur-bientot);
		background: #fff4e5;
		font-weight: 700;
	}
	.bilan.complet {
		border-left-color: var(--couleur-ok);
		background: #e3f1e6;
	}
	.ingredients {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.ingredients > li {
		padding-block: 0.625rem;
		border-bottom: 1px solid var(--couleur-bordure);
	}
	.ingredients > li:last-child {
		border-bottom: none;
	}
	.ligne {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem;
	}
	/* Statut : texte + couleur (jamais la couleur seule) */
	.statut {
		flex-shrink: 0;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.statut.ok {
		background: #e3f1e6;
		color: var(--couleur-ok);
	}
	.statut.manquant {
		background: #fdecd2;
		color: var(--couleur-bientot);
	}
	.statut.perime {
		background: var(--couleur-perime);
		color: #fff;
	}
	.statut.base {
		background: #ececea;
		color: var(--couleur-texte-doux);
	}
	.produit {
		margin: 0.25rem 0 0;
		color: var(--couleur-texte-doux);
		font-size: 0.9375rem;
	}
	details {
		margin-top: 0.25rem;
	}
	summary {
		padding-block: 0.75rem;
		color: var(--couleur-primaire);
		font-weight: 600;
		cursor: pointer;
	}
	details label {
		display: block;
		font-weight: 600;
		margin-bottom: 0.25rem;
	}
	.info {
		min-height: 1.5em;
		margin-bottom: 0;
		color: var(--couleur-texte-doux);
	}
	.etapes li {
		margin-block: 0.5rem;
	}
	.zone-danger .danger {
		width: 100%;
	}
</style>
