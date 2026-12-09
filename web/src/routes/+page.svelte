<script>
	// Page d'accueil : la liste du stock.
	// Le filtre par emplacement et la recherche se font dans le navigateur,
	// sur la liste déjà chargée : c'est instantané.
	import AvisCopie from '#lib/components/AvisCopie.svelte';
	import BadgePeremption from '#lib/components/BadgePeremption.svelte';
	import { EMPLACEMENTS, libelleEmplacement } from '#lib/emplacements.js';
	import { etatPeremption } from '#lib/peremption.js';
	import { formaterQuantite } from '#lib/format.js';
	import { normaliser } from '#lib/stock.js';

	/** @type {{ data: { articles: import('#lib/stock.js').Article[], copieDu: string | null } }} */
	let { data } = $props();

	let recherche = $state('');
	let emplacement = $state('tous');

	// $derived : recalculé automatiquement quand ses ingrédients changent.
	const articlesVisibles = $derived.by(() => {
		const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
		return data.articles.filter((a) => {
			if (emplacement !== 'tous' && a.location !== emplacement) return false;
			// Chaque mot tapé doit apparaître dans le nom, la marque ou les notes.
			const texte = normaliser(`${a.produit.name} ${a.produit.brand} ${a.notes}`);
			return mots.every((mot) => texte.includes(mot));
		});
	});

	/** Nombre d'articles par emplacement, pour les pastilles de filtre. */
	const compteParEmplacement = $derived(
		Object.fromEntries(
			EMPLACEMENTS.map((e) => [e.valeur, data.articles.filter((a) => a.location === e.valeur).length])
		)
	);

	/** Résumé en haut de page : combien d'articles demandent de l'attention. */
	const alertes = $derived.by(() => {
		let perimes = 0;
		let bientot = 0;
		for (const a of data.articles) {
			const statut = etatPeremption(a.jour).statut;
			if (statut === 'perime') perimes++;
			if (statut === 'bientot') bientot++;
		}
		return { perimes, bientot };
	});
</script>

<main>
	<h1>Mon stock</h1>

	{#if data.copieDu}<AvisCopie copieDu={data.copieDu} />{/if}

	{#if data.articles.length === 0}
		<div class="carte vide">
			<p>Ton garde-manger est vide pour l'instant.</p>
			<a href="/ajouter" class="bouton">Ajouter un premier produit</a>
		</div>
	{:else}
		{#if alertes.perimes || alertes.bientot}
			<p class="alertes">
				{#if alertes.perimes}<span class="alerte perime">{alertes.perimes} périmé(s)</span>{/if}
				{#if alertes.bientot}<span class="alerte bientot">{alertes.bientot} à consommer sous 7 jours</span>{/if}
			</p>
		{/if}

		<div class="champ">
			<label for="recherche">Rechercher</label>
			<input id="recherche" type="search" bind:value={recherche} placeholder="ex. pâtes, lait…" autocomplete="off" />
		</div>

		<!-- Boutons radio natifs : accessibles au clavier et aux lecteurs d'écran -->
		<fieldset class="filtres">
			<legend class="visuellement-cache">Filtrer par emplacement</legend>
			<label class="pastille">
				<input type="radio" name="filtre" value="tous" bind:group={emplacement} />
				Tous ({data.articles.length})
			</label>
			{#each EMPLACEMENTS as e (e.valeur)}
				{#if compteParEmplacement[e.valeur] > 0}
					<label class="pastille">
						<input type="radio" name="filtre" value={e.valeur} bind:group={emplacement} />
						<span aria-hidden="true">{e.icone}</span>
						{e.libelle} ({compteParEmplacement[e.valeur]})
					</label>
				{/if}
			{/each}
		</fieldset>

		<!-- aria-live : le nombre de résultats est annoncé quand il change -->
		<p class="resultats" aria-live="polite">
			{articlesVisibles.length} article(s)
		</p>

		{#if articlesVisibles.length === 0}
			<p class="carte">Aucun article ne correspond.</p>
		{:else}
			<ul class="liste">
				{#each articlesVisibles as a (a.id)}
					<li>
						<a href="/article/{a.id}" class="article">
							<span class="nom">
								{a.produit.name}
								{#if a.produit.brand}<span class="marque">{a.produit.brand}</span>{/if}
							</span>
							<span class="details">
								{formaterQuantite(a.quantity, a.unit)} · {libelleEmplacement(a.location)}
							</span>
							<BadgePeremption jour={a.jour} />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</main>

<style>
	.vide {
		text-align: center;
	}
	.alertes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.alerte {
		padding: 0.25rem 0.75rem;
		border-radius: 999px;
		font-weight: 700;
		font-size: 0.9375rem;
	}
	.alerte.perime {
		background: var(--couleur-perime);
		color: #fff;
	}
	.alerte.bientot {
		background: #fdecd2;
		color: var(--couleur-bientot);
	}
	.filtres {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		border: none;
		padding: 0;
		margin: 0 0 0.5rem;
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
	/* Toute la carte est cliquable : grande cible tactile */
	.article {
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas:
			'nom badge'
			'details badge';
		align-items: center;
		gap: 0.125rem 0.75rem;
		padding: 0.75rem 1rem;
		min-height: 64px;
		border: 1px solid var(--couleur-bordure);
		border-radius: var(--rayon);
		background: var(--couleur-surface);
		color: inherit;
		text-decoration: none;
	}
	.article:hover {
		border-color: var(--couleur-primaire);
	}
	.nom {
		grid-area: nom;
		font-weight: 600;
	}
	.marque {
		font-weight: 400;
		color: var(--couleur-texte-doux);
	}
	.details {
		grid-area: details;
		color: var(--couleur-texte-doux);
		font-size: 0.9375rem;
	}
	.article :global(.badge) {
		grid-area: badge;
	}
</style>
