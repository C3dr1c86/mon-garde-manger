<script>
	// Détail d'un article : consommer (−1 / +1), modifier, supprimer.
	import { goto } from '$app/navigation';
	import AvisCopie from '#lib/components/AvisCopie.svelte';
	import BadgePeremption from '#lib/components/BadgePeremption.svelte';
	import ChampsArticle from '#lib/components/ChampsArticle.svelte';
	import { changerQuantite, modifierArticle, supprimerArticle } from '#lib/stock.js';
	import { formaterQuantite } from '#lib/format.js';
	import { messageErreur } from '#lib/erreurs.js';

	/** @type {{ data: { article: import('#lib/stock.js').Article, copieDu: string | null } }} */
	let { data } = $props();

	const article = $derived(data.article);

	// Copie modifiable des champs : le formulaire ne touche pas `data` directement.
	// (Valeurs de départ lues une seule fois, à l'ouverture de la page.)
	/** @type {import('#lib/stock.js').SaisieArticle} */
	let saisie = $state({
		quantity: data.article.quantity,
		unit: data.article.unit,
		jour: data.article.jour,
		location: data.article.location,
		notes: data.article.notes
	});

	let erreur = $state('');
	let message = $state('');
	let enCours = $state(false);
	let confirmerSuppression = $state(false);
	let quantiteEnCours = $state(false); // évite qu'un double appui sur −1 ne compte qu'une fois

	/** Bouton −1 / +1 : enregistré immédiatement, sans passer par « Enregistrer ». */
	async function ajusterQuantite(/** @type {number} */ delta) {
		if (quantiteEnCours) return;
		quantiteEnCours = true;
		erreur = '';
		const nouvelle = Math.max(0, Number(saisie.quantity) + delta);
		try {
			await changerQuantite(article.id, nouvelle);
			saisie.quantity = nouvelle;
			message = nouvelle === 0 ? 'Épuisé. Tu peux supprimer l’article.' : `Il reste ${formaterQuantite(nouvelle, saisie.unit)}.`;
		} catch (e) {
			erreur = messageErreur(e);
		} finally {
			quantiteEnCours = false;
		}
	}

	/** @param {SubmitEvent} evenement */
	async function enregistrer(evenement) {
		evenement.preventDefault();
		erreur = '';
		enCours = true;
		try {
			await modifierArticle(article.id, saisie);
			await goto('/');
		} catch (e) {
			erreur = messageErreur(e);
			enCours = false;
		}
	}

	async function supprimer() {
		erreur = '';
		try {
			await supprimerArticle(article.id);
			await goto('/', { replaceState: true });
		} catch (e) {
			erreur = messageErreur(e);
		}
	}
</script>

<main>
	<a href="/" class="retour">← Retour au stock</a>

	<h1>
		{article.produit.name}
		{#if article.produit.brand}<span class="marque">{article.produit.brand}</span>{/if}
	</h1>

	{#if data.copieDu}<AvisCopie copieDu={data.copieDu} />{/if}
	<p><BadgePeremption jour={saisie.jour} /></p>

	<!-- Consommation rapide -->
	<section class="carte consommer" aria-labelledby="titre-quantite">
		<h2 id="titre-quantite">Quantité : {formaterQuantite(Number(saisie.quantity), saisie.unit)}</h2>
		<div class="boutons-quantite">
			<button type="button" onclick={() => ajusterQuantite(-1)} disabled={Number(saisie.quantity) <= 0}>
				−1 <span class="visuellement-cache">(retirer une unité)</span>
			</button>
			<button type="button" class="secondaire" onclick={() => ajusterQuantite(1)}>
				+1 <span class="visuellement-cache">(ajouter une unité)</span>
			</button>
		</div>
		<p class="info" role="status">{message}</p>
	</section>

	<form onsubmit={enregistrer} class="carte">
		<h2>Modifier</h2>
		<ChampsArticle bind:saisie />

		{#if erreur}
			<p class="message-erreur" role="alert">{erreur}</p>
		{/if}

		<div class="actions">
			<a href="/" class="bouton secondaire">Annuler</a>
			<button type="submit" disabled={enCours}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
		</div>
	</form>

	<!-- Suppression en deux temps, sans boîte de dialogue du navigateur -->
	<section class="carte zone-danger">
		{#if !confirmerSuppression}
			<button type="button" class="danger" onclick={() => (confirmerSuppression = true)}>
				Supprimer cet article
			</button>
		{:else}
			<p role="alert">Supprimer définitivement « {article.produit.name} » du stock ?</p>
			<div class="actions">
				<button type="button" class="secondaire" onclick={() => (confirmerSuppression = false)}>Annuler</button>
				<button type="button" class="danger" onclick={supprimer}>Oui, supprimer</button>
			</div>
		{/if}
	</section>
</main>

<style>
	.retour {
		display: inline-flex;
		align-items: center;
		min-height: var(--cible-tactile);
		color: var(--couleur-primaire);
		font-weight: 600;
	}
	h1 {
		margin-bottom: 0.25rem;
	}
	.marque {
		display: block;
		font-size: 1rem;
		font-weight: 400;
		color: var(--couleur-texte-doux);
	}
	h2 {
		font-size: 1.125rem;
		margin-top: 0;
	}
	.boutons-quantite {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.boutons-quantite button {
		font-size: 1.25rem;
	}
	.info {
		min-height: 1.5em;
		margin-bottom: 0;
		color: var(--couleur-texte-doux);
	}
	.zone-danger .danger {
		width: 100%;
	}
</style>
