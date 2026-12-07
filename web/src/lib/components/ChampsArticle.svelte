<script>
	// Champs communs aux pages « Ajouter » et « Modifier » un article.
	// Le composant modifie directement l'objet `saisie` reçu du parent
	// ($bindable : liaison dans les deux sens, comme bind:value).
	import { EMPLACEMENTS, UNITES } from '#lib/emplacements.js';

	/** @type {{ saisie: import('#lib/stock.js').SaisieArticle }} */
	let { saisie = $bindable() } = $props();
</script>

<div class="ligne">
	<div class="champ">
		<label for="quantite">Quantité</label>
		<input id="quantite" type="number" inputmode="decimal" min="0" step="any" bind:value={saisie.quantity} required />
	</div>
	<div class="champ">
		<label for="unite">Unité</label>
		<input id="unite" list="liste-unites" bind:value={saisie.unit} maxlength="30" autocomplete="off" />
		<datalist id="liste-unites">
			{#each UNITES as unite (unite)}
				<option value={unite}></option>
			{/each}
		</datalist>
	</div>
</div>

<div class="champ">
	<label for="peremption">Date de péremption <span class="facultatif">(facultatif)</span></label>
	<input id="peremption" type="date" bind:value={saisie.jour} />
</div>

<fieldset class="champ">
	<legend>Emplacement</legend>
	<div class="choix">
		{#each EMPLACEMENTS as e (e.valeur)}
			<label class="pastille">
				<input type="radio" name="emplacement" value={e.valeur} bind:group={saisie.location} />
				<span aria-hidden="true">{e.icone}</span>
				{e.libelle}
			</label>
		{/each}
	</div>
</fieldset>

<div class="champ">
	<label for="notes">Notes <span class="facultatif">(facultatif)</span></label>
	<textarea id="notes" rows="2" maxlength="500" bind:value={saisie.notes}></textarea>
</div>

<style>
	.ligne {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.facultatif {
		font-weight: 400;
		color: var(--couleur-texte-doux);
	}
	fieldset {
		border: none;
		padding: 0;
		margin-inline: 0;
	}
	legend {
		font-weight: 600;
		padding: 0;
		margin-bottom: 0.25rem;
	}
	.choix {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
