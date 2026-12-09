<script>
	// « Mes recettes » : les recettes importées, avec pour chacune le nombre
	// d'ingrédients déjà dans le stock. Accès aux idées de l'IA.
	import AvisCopie from '#lib/components/AvisCopie.svelte';
	import { comparerRecette, produitsEnStock } from '#lib/correspondance.js';
	import { normaliser } from '#lib/stock.js';

	/** @type {{ data: { recettes: import('#lib/mesrecettes.js').MaRecette[], articles: import('#lib/stock.js').Article[], copieDu: string | null } }} */
	let { data } = $props();

	let recherche = $state('');

	const stock = $derived(produitsEnStock(data.articles));

	const recettesVisibles = $derived.by(() => {
		const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
		return data.recettes
			.filter((r) => {
				const texte = normaliser(r.titre + ' ' + r.ingredients.map((i) => i.texte).join(' '));
				return mots.every((m) => texte.includes(m));
			})
			.map((r) => ({ ...r, bilan: comparerRecette(r.ingredients, stock) }));
	});
</script>

<main>
	<h1>Recettes</h1>

	{#if data.copieDu}<AvisCopie copieDu={data.copieDu} />{/if}

	<div class="actions">
		<a href="/recettes/importer" class="bouton">Importer une recette</a>
		<a href="/recettes/idees" class="bouton secondaire">Idées par l’IA</a>
	</div>

	<h2>Mes recettes</h2>

	{#if data.recettes.length === 0}
		<p class="carte">
			Aucune recette pour l’instant. Importe une recette depuis un site (Marmiton, 750g…) ou colle son
			texte : tu verras tout de suite ce qu’il te manque.
		</p>
	{:else}
		<div class="champ">
			<label for="recherche">Rechercher une recette</label>
			<input id="recherche" type="search" bind:value={recherche} placeholder="ex. crêpes, poireau…" autocomplete="off" />
		</div>
		<p class="resultats" aria-live="polite">{recettesVisibles.length} recette(s)</p>

		<ul class="liste">
			{#each recettesVisibles as r (r.id)}
				{@const complet = r.bilan.enStock === r.bilan.total}
				<li>
					<a href="/recettes/{r.id}" class="recette">
						<span class="titre">{r.titre}</span>
						<span class="bilan" class:complet>
							{#if complet}
								<span aria-hidden="true">✅</span> Tout est en stock
							{:else}
								{r.bilan.enStock} ingrédient(s) sur {r.bilan.total} en stock
							{/if}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>

<style>
	h2 {
		margin-top: 1.5rem;
		font-size: 1.25rem;
	}
	.resultats {
		color: var(--couleur-texte-doux);
		margin: 0.5rem 0;
	}
	.liste {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.recette {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.125rem;
		min-height: 64px;
		padding: 0.75rem 1rem;
		border: 1px solid var(--couleur-bordure);
		border-radius: var(--rayon);
		background: var(--couleur-surface);
		color: inherit;
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.recette:hover {
		border-color: var(--couleur-primaire);
	}
	.titre {
		font-weight: 600;
	}
	.bilan {
		color: var(--couleur-texte-doux);
		font-size: 0.9375rem;
	}
	.bilan.complet {
		color: var(--couleur-ok);
		font-weight: 600;
	}
</style>
