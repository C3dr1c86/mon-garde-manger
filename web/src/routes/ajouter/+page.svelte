<script>
	// Ajout d'un article au stock.
	// 1. (facultatif) Code-barres : scanné avec la caméra ou saisi à la main.
	//    La fiche produit vient du catalogue de la maison ou d'Open Food Facts,
	//    et pré-remplit le nom et la marque.
	// 2. Le formulaire de l'article (quantité, date, emplacement…).
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import ChampsArticle from '#lib/components/ChampsArticle.svelte';
	import Scanner from '#lib/components/Scanner.svelte';
	import {
		corrigerProduit,
		creerArticle,
		normaliser,
		rechercherCodeBarres,
		trouverOuCreerProduit
	} from '#lib/stock.js';
	import { messageErreur } from '#lib/erreurs.js';

	/** @type {{ data: { produits: import('#lib/stock.js').Produit[] } }} */
	let { data } = $props();

	let nom = $state('');
	let marque = $state('');
	/** @type {import('#lib/stock.js').SaisieArticle} */
	let saisie = $state({ quantity: 1, unit: 'pièce', jour: '', location: 'placard', notes: '' });

	let erreur = $state('');
	let enCours = $state(false);

	// ─── Code-barres ──────────────────────────────────────────────────────
	let scannerOuvert = $state(false);
	let codeSaisi = $state(''); // contenu du champ « code-barres »
	let code = $state(''); // code retenu pour l'article (après recherche)
	/** Fiche reçue du serveur (null : pas de code, ou produit introuvable). */
	let fiche = $state(/** @type {(import('#lib/stock.js').Produit & { source: string }) | null} */ (null));
	let recherche = $state(/** @type {'' | 'en-cours' | 'trouve' | 'sans-nom' | 'introuvable' | 'erreur'} */ (''));
	let erreurRecherche = $state('');
	let numeroRecherche = 0; // ignore la réponse d'une recherche dépassée par une plus récente

	/** @type {HTMLButtonElement | undefined} */
	let boutonScanner = $state();

	/** Noms distincts pour l'autocomplétion. */
	const nomsConnus = $derived([...new Set(data.produits.map((p) => p.name))]);

	// Quand le nom tapé correspond à un produit connu, on propose sa marque.
	function completerMarque() {
		if (marque) return;
		const connu = data.produits.find((p) => normaliser(p.name) === normaliser(nom));
		if (connu) marque = connu.brand;
	}

	/** Place le curseur dans un champ (après la mise à jour de l'affichage). */
	async function focaliser(/** @type {string} */ id) {
		await tick();
		document.getElementById(id)?.focus();
	}

	/** @param {string} saisi */
	async function rechercher(saisi) {
		const c = saisi.replace(/\s/g, '');
		codeSaisi = c;
		if (!/^[0-9]{8,14}$/.test(c)) {
			recherche = 'erreur';
			erreurRecherche = 'Le code-barres doit contenir de 8 à 14 chiffres.';
			return;
		}

		const numero = ++numeroRecherche;
		recherche = 'en-cours';
		erreurRecherche = '';
		try {
			const resultat = await rechercherCodeBarres(c);
			if (numero !== numeroRecherche) return;

			code = c;
			fiche = resultat;
			if (resultat?.name) {
				nom = resultat.name;
				marque = resultat.brand;
				recherche = 'trouve';
				focaliser('quantite');
			} else {
				// Introuvable (ou fiche sans nom) : saisie manuelle, le code sera enregistré.
				if (resultat) marque = resultat.brand || marque;
				recherche = resultat ? 'sans-nom' : 'introuvable';
				focaliser('nom');
			}
		} catch (e) {
			if (numero !== numeroRecherche) return;
			// Le code est gardé : l'article sera créé avec, en saisie manuelle.
			code = c;
			fiche = null;
			recherche = 'erreur';
			erreurRecherche = messageErreur(e);
		}
	}

	/** @param {SubmitEvent} evenement */
	function rechercherCodeSaisi(evenement) {
		evenement.preventDefault();
		rechercher(codeSaisi);
	}

	/** @param {string} lu */
	function codeDetecte(lu) {
		scannerOuvert = false;
		rechercher(lu);
	}

	async function fermerScanner() {
		scannerOuvert = false;
		await tick();
		boutonScanner?.focus();
	}

	/** Oublie le code-barres (mauvais scan, par exemple). */
	function retirerCode() {
		numeroRecherche++;
		code = '';
		codeSaisi = '';
		fiche = null;
		recherche = '';
		erreurRecherche = '';
		focaliser('code');
	}

	// ─── Enregistrement ───────────────────────────────────────────────────
	/** @param {SubmitEvent} evenement */
	async function enregistrer(evenement) {
		evenement.preventDefault();
		erreur = '';
		enCours = true;
		try {
			let produitId;
			if (fiche?.id) {
				// Produit du catalogue : on garde ses corrections de nom ou de marque.
				produitId = fiche.id;
				if (normaliser(nom) !== normaliser(fiche.name) || normaliser(marque) !== normaliser(fiche.brand)) {
					await corrigerProduit(fiche.id, nom, marque);
				}
			} else {
				produitId = await trouverOuCreerProduit(nom, marque, data.produits, code);
			}
			await creerArticle(produitId, saisie);
			await goto('/');
		} catch (e) {
			erreur = messageErreur(e);
			enCours = false;
		}
	}

	const NUTRISCORE = { a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' };
</script>

<main>
	<h1>Ajouter un article</h1>

	<section class="carte" aria-labelledby="titre-code">
		<h2 id="titre-code">Code-barres <span class="facultatif">(facultatif)</span></h2>

		{#if scannerOuvert}
			<Scanner onDetection={codeDetecte} onFermer={fermerScanner} />
		{:else}
			<button type="button" class="large" bind:this={boutonScanner} onclick={() => (scannerOuvert = true)}>
				<span aria-hidden="true">📷</span> Scanner un code-barres
			</button>

			<form class="saisie-code" onsubmit={rechercherCodeSaisi}>
				<label for="code">Ou tape les chiffres sous le code-barres</label>
				<div class="ligne-code">
					<input
						id="code"
						bind:value={codeSaisi}
						inputmode="numeric"
						autocomplete="off"
						maxlength="20"
						aria-describedby="etat-recherche"
					/>
					<button type="submit" class="secondaire" disabled={recherche === 'en-cours'}>Rechercher</button>
				</div>
			</form>
		{/if}

		<div id="etat-recherche" role="status">
			{#if recherche === 'en-cours'}
				<p>Recherche du produit…</p>
			{:else if recherche === 'trouve' && fiche}
				<div class="fiche">
					{#if fiche.image_url}
						<img src={fiche.image_url} alt="" width="64" height="64" loading="lazy" referrerpolicy="no-referrer" />
					{/if}
					<div>
						<p class="fiche-nom">{fiche.name}</p>
						<p class="fiche-details">
							{[fiche.brand, fiche.quantity_label].filter(Boolean).join(' · ')}
							{#if fiche.nutriscore}
								<span class="nutriscore">Nutri-Score {NUTRISCORE[/** @type {'a'} */ (fiche.nutriscore)]}</span>
							{/if}
						</p>
						<p class="fiche-source">
							{fiche.source === 'catalogue' ? 'Produit déjà connu à la maison.' : 'Trouvé dans Open Food Facts.'}
							Code {code}.
						</p>
					</div>
				</div>
			{:else if recherche === 'introuvable'}
				<p class="avertissement">
					Produit introuvable (code {code}). Saisis son nom ci-dessous : il sera reconnu au prochain scan.
				</p>
			{:else if recherche === 'sans-nom'}
				<p class="avertissement">
					Produit reconnu (code {code}) mais sans nom. Saisis son nom ci-dessous.
				</p>
			{/if}
		</div>

		{#if recherche === 'erreur'}
			<p class="message-erreur" role="alert">
				{erreurRecherche}
				{#if code}Tu peux saisir le produit à la main : le code {code} sera enregistré.{/if}
			</p>
		{/if}

		{#if code && !scannerOuvert}
			<button type="button" class="lien" onclick={retirerCode}>Retirer le code-barres</button>
		{/if}
	</section>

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
			<button type="submit" disabled={enCours || recherche === 'en-cours'}>
				{enCours ? 'Enregistrement…' : 'Ajouter'}
			</button>
		</div>
	</form>
</main>

<style>
	h2 {
		font-size: 1.125rem;
		margin-bottom: 0.75rem;
	}
	.facultatif {
		font-weight: 400;
		color: var(--couleur-texte-doux);
	}
	.large {
		width: 100%;
	}
	.saisie-code {
		margin-top: 1rem;
	}
	.saisie-code label {
		display: block;
		font-weight: 600;
		margin-bottom: 0.25rem;
	}
	.ligne-code {
		display: flex;
		gap: 0.5rem;
	}
	.ligne-code button {
		flex-shrink: 0;
	}
	#etat-recherche:not(:empty) {
		margin-top: 1rem;
	}
	#etat-recherche p {
		margin: 0;
	}
	.fiche {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}
	.fiche img {
		width: 64px;
		height: 64px;
		object-fit: contain;
		border-radius: 8px;
		background: #fff;
		border: 1px solid var(--couleur-bordure);
		flex-shrink: 0;
	}
	#etat-recherche .fiche-nom {
		font-weight: 700;
	}
	.fiche-details,
	.fiche-source {
		color: var(--couleur-texte-doux);
	}
	.nutriscore {
		display: inline-block;
		margin-left: 0.25rem;
		padding: 0 0.5rem;
		border: 1px solid var(--couleur-texte-doux);
		border-radius: 999px;
		font-weight: 600;
		color: var(--couleur-texte);
	}
	.avertissement {
		padding: 0.75rem 1rem;
		border-radius: 8px;
		border-left: 4px solid var(--couleur-bientot);
		background: #fff4e5;
		color: var(--couleur-texte);
	}
	/* Bouton discret qui ressemble à un lien, mais garde une grande zone tactile. */
	button.lien {
		margin-top: 0.5rem;
		padding: 0;
		background: none;
		color: var(--couleur-primaire);
		text-decoration: underline;
		font-weight: 600;
	}
</style>
