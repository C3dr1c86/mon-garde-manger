<script>
	// Idées de recettes à partir du stock, proposées par l'IA (côté serveur).
	// Les produits qui périment bientôt sont utilisés en priorité.
	// Les dernières recettes restent lisibles sans réseau (copie locale).
	import { tick } from 'svelte';
	import { demanderRecettes, lireDernieresRecettes, texteUrgence, formaterDuree } from '#lib/recettes.js';
	import { formaterDateCopie } from '#lib/horsligne.js';
	import { messageErreur } from '#lib/erreurs.js';
	import { pwa } from '#lib/pwa.svelte.js';

	let personnes = $state(2);
	let envie = $state('');
	let enCours = $state(false);
	let erreur = $state('');
	/** @type {import('#lib/recettes.js').ResultatRecettes | null} */
	let resultat = $state(lireDernieresRecettes());

	/** @type {HTMLElement | undefined} */
	let titreResultats = $state();

	/** @param {SubmitEvent} evenement */
	async function proposer(evenement) {
		evenement.preventDefault();
		erreur = '';
		enCours = true;
		try {
			resultat = await demanderRecettes(Number(personnes) || 2, envie);
		} catch (e) {
			erreur = messageErreur(e);
			enCours = false;
			return;
		}
		enCours = false;
		// Le focus va sur le titre des résultats : un lecteur d'écran les annonce.
		// (tick : attendre que le titre soit affiché, il n'existe pas pendant la recherche.)
		await tick();
		titreResultats?.focus();
	}
</script>

<main>
	<a href="/recettes" class="retour">← Mes recettes</a>
	<h1>Idées par l’IA</h1>
	<p class="intro">
		Des idées de plats avec ce qu'il y a dans tes placards, en commençant par les produits qui périment bientôt.
	</p>

	<form class="carte" onsubmit={proposer}>
		<div class="champ">
			<label for="personnes">Nombre de personnes</label>
			<input id="personnes" type="number" inputmode="numeric" min="1" max="12" step="1" bind:value={personnes} required />
		</div>
		<div class="champ">
			<label for="envie">Envie particulière (facultatif)</label>
			<input
				id="envie"
				type="text"
				maxlength="200"
				bind:value={envie}
				placeholder="ex. rapide, végétarien, soupe…"
				autocomplete="off"
			/>
		</div>
		<button type="submit" class="large" disabled={enCours || !pwa.enLigne}>
			{enCours ? 'Recherche en cours…' : 'Proposer des recettes'}
		</button>
		{#if !pwa.enLigne}
			<p class="note">Pas de réseau : impossible de demander de nouvelles recettes.</p>
		{/if}
		<p class="note">Les produits déjà périmés ne sont jamais proposés.</p>
	</form>

	<!-- Zone annoncée par les lecteurs d'écran : attente et erreurs -->
	<div aria-live="polite">
		{#if enCours}
			<p class="attente">
				<span aria-hidden="true">🍳</span> L'IA cherche des idées… cela peut prendre jusqu'à une minute.
			</p>
		{/if}
	</div>
	{#if erreur}
		<p class="message-erreur" role="alert">{erreur}</p>
	{/if}

	{#if resultat && !enCours}
		<h2 tabindex="-1" bind:this={titreResultats}>Idées proposées</h2>
		<p class="note">
			Proposées {formaterDateCopie(resultat.date)}, à partir de {resultat.nb_ingredients} produit(s) du stock.
			Vérifie toujours l'état des produits avant de cuisiner.
		</p>

		{#each resultat.recettes as r, i (i)}
			<article class="carte recette">
				<h3>{r.titre}</h3>
				{#if r.resume}<p>{r.resume}</p>{/if}
				<p class="infos">
					{#if r.duree_minutes}<span><span aria-hidden="true">⏱️</span> {formaterDuree(r.duree_minutes)}</span>{/if}
					<span><span aria-hidden="true">👥</span> {r.personnes} pers.</span>
				</p>

				{#if r.du_stock.length}
					<h4>Du stock</h4>
					<ul class="du-stock">
						{#each r.du_stock as p, j (j)}
							<li>
								{p.nom}
								{#if texteUrgence(p.jours)}<span class="urgent">{texteUrgence(p.jours)}</span>{/if}
							</li>
						{/each}
					</ul>
				{/if}

				<details>
					<summary>Ingrédients et étapes</summary>
					{#if r.ingredients.length}
						<h4>Ingrédients</h4>
						<ul>
							{#each r.ingredients as ing, j (j)}<li>{ing}</li>{/each}
						</ul>
					{/if}
					{#if r.a_acheter.length}
						<h4>À acheter</h4>
						<ul>
							{#each r.a_acheter as ing, j (j)}<li>{ing}</li>{/each}
						</ul>
					{/if}
					<h4>Préparation</h4>
					<ol>
						{#each r.etapes as etape, j (j)}<li>{etape}</li>{/each}
					</ol>
				</details>
			</article>
		{/each}
	{/if}
</main>

<style>
	.intro,
	.note {
		color: var(--couleur-texte-doux);
	}
	.note {
		font-size: 0.875rem;
		margin-bottom: 0;
	}
	.large {
		width: 100%;
	}
	.attente {
		padding: 0.75rem 1rem;
		border-radius: 8px;
		background: #e6f0e8;
		font-weight: 600;
	}
	h2:focus {
		outline: none;
	}
	h2:focus-visible {
		outline: 3px solid var(--couleur-primaire);
	}
	/* Un mot très long (texte de l'IA) ne doit pas déborder de la carte. */
	.recette {
		overflow-wrap: anywhere;
	}
	.recette h3 {
		margin-bottom: 0.25rem;
	}
	.recette h4 {
		margin: 1rem 0 0.25rem;
		font-size: 1rem;
	}
	.infos {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		color: var(--couleur-texte-doux);
		font-weight: 600;
	}
	.du-stock {
		padding-left: 1.25rem;
	}
	/* Urgence : texte + couleur (jamais la couleur seule) */
	.urgent {
		display: inline-block;
		margin-left: 0.375rem;
		padding: 0 0.5rem;
		border-radius: 999px;
		background: #fdecd2;
		color: var(--couleur-bientot);
		font-size: 0.875rem;
		font-weight: 700;
	}
	details {
		margin-top: 1rem;
	}
	/* On garde l'affichage natif (triangle ▸/▾ qui indique l'état ouvert/fermé)
	   et on agrandit la zone cliquable à 48 px de haut. */
	summary {
		padding-block: 0.75rem;
		font-weight: 600;
		color: var(--couleur-primaire);
		cursor: pointer;
	}
	li {
		margin-block: 0.25rem;
	}
</style>
