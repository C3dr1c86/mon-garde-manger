<script>
	// Importer une recette :
	// 1. (facultatif) depuis un lien : le serveur lit la page et pré-remplit le formulaire ;
	// 2. ou en collant le texte directement dans le formulaire.
	// Tout reste modifiable avant l'enregistrement.
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { creerRecette, importerDepuisLien } from '#lib/mesrecettes.js';
	import { lignesEtapes, lignesIngredients } from '#lib/correspondance.js';
	import { messageErreur } from '#lib/erreurs.js';
	import { pwa } from '#lib/pwa.svelte.js';

	let lien = $state('');
	let importEnCours = $state(false);
	let erreurImport = $state('');
	let messageImport = $state('');

	let titre = $state('');
	let portions = $state('');
	let ingredients = $state(''); // une ligne par ingrédient
	let etapes = $state(''); // une ligne par étape
	let source = $state(''); // lien d'origine (vide en saisie manuelle)

	let erreur = $state('');
	let enCours = $state(false);

	/** @param {SubmitEvent} evenement */
	async function importer(evenement) {
		evenement.preventDefault();
		erreurImport = '';
		messageImport = '';
		importEnCours = true;
		try {
			const r = await importerDepuisLien(lien);
			titre = r.titre;
			portions = r.portions;
			ingredients = r.ingredients.join('\n');
			etapes = r.etapes.join('\n');
			source = r.source_url;
			messageImport = `Recette trouvée : ${r.ingredients.length} ingrédient(s). Vérifie-la ci-dessous puis enregistre.`;
			await tick();
			document.getElementById('titre')?.focus();
		} catch (e) {
			erreurImport = messageErreur(e);
		} finally {
			importEnCours = false;
		}
	}

	/** @param {SubmitEvent} evenement */
	async function enregistrer(evenement) {
		evenement.preventDefault();
		erreur = '';
		const liste = lignesIngredients(ingredients);
		if (liste.length === 0) {
			erreur = 'Ajoute au moins un ingrédient (une ligne par ingrédient).';
			return;
		}
		enCours = true;
		try {
			const id = await creerRecette({ titre, portions, source_url: source, ingredients: liste, etapes: lignesEtapes(etapes) });
			await goto(`/recettes/${id}`, { replaceState: true });
		} catch (e) {
			erreur = messageErreur(e);
			enCours = false;
		}
	}
</script>

<main>
	<a href="/recettes" class="retour">← Mes recettes</a>
	<h1>Importer une recette</h1>

	<form class="carte" onsubmit={importer}>
		<h2>Depuis un site</h2>
		<div class="champ">
			<label for="lien">Lien de la recette</label>
			<input
				id="lien"
				type="url"
				inputmode="url"
				bind:value={lien}
				placeholder="https://www.marmiton.org/recettes/…"
				autocomplete="off"
				required
				aria-describedby="aide-lien"
			/>
			<p id="aide-lien" class="aide">Marmiton, 750g, Cuisine AZ, Journal des Femmes… presque tous les sites de recettes.</p>
		</div>
		<button type="submit" class="large" disabled={importEnCours || !pwa.enLigne}>
			{importEnCours ? 'Lecture de la page…' : 'Importer'}
		</button>
		<div role="status">
			{#if messageImport}<p class="succes">{messageImport}</p>{/if}
		</div>
		{#if erreurImport}<p class="message-erreur" role="alert">{erreurImport}</p>{/if}
	</form>

	<form class="carte" onsubmit={enregistrer}>
		<h2>{source ? 'Vérifier la recette' : 'Ou coller le texte'}</h2>
		{#if source}
			<p class="aide">Source : <a href={source} target="_blank" rel="noopener noreferrer">{new URL(source).hostname}</a></p>
		{/if}

		<div class="champ">
			<label for="titre">Titre</label>
			<input id="titre" bind:value={titre} maxlength="200" required autocomplete="off" />
		</div>
		<div class="champ">
			<label for="portions">Portions <span class="facultatif">(facultatif)</span></label>
			<input id="portions" bind:value={portions} maxlength="50" placeholder="ex. 4 personnes" autocomplete="off" />
		</div>
		<div class="champ">
			<label for="ingredients">Ingrédients <span class="facultatif">(un par ligne)</span></label>
			<textarea id="ingredients" rows="8" bind:value={ingredients} placeholder={'250 g de farine\n4 œufs\n50 cl de lait'} required></textarea>
		</div>
		<div class="champ">
			<label for="etapes">Étapes <span class="facultatif">(facultatif, une par ligne)</span></label>
			<textarea id="etapes" rows="6" bind:value={etapes}></textarea>
		</div>

		{#if erreur}<p class="message-erreur" role="alert">{erreur}</p>{/if}

		<div class="actions">
			<a href="/recettes" class="bouton secondaire">Annuler</a>
			<button type="submit" disabled={enCours || !pwa.enLigne}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
		</div>
	</form>
</main>

<style>
	h2 {
		font-size: 1.125rem;
		margin-top: 0;
	}
	.large {
		width: 100%;
	}
	.aide,
	.facultatif {
		color: var(--couleur-texte-doux);
		font-weight: 400;
	}
	.aide {
		margin: 0.25rem 0 0;
		font-size: 0.9375rem;
	}
	.succes {
		margin: 1rem 0 0;
		padding: 0.75rem 1rem;
		border-left: 4px solid var(--couleur-ok);
		border-radius: 8px;
		background: #e3f1e6;
		font-weight: 600;
	}
	.aide a {
		display: inline-block;
		padding-block: 0.75rem; /* cible tactile ≥ 44 px */
		color: var(--couleur-primaire);
	}
</style>
