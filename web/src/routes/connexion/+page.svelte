<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { connecter } from '#lib/session.svelte.js';

	let email = $state('');
	let motDePasse = $state('');
	let erreur = $state('');
	let enCours = $state(false);

	/**
	 * Adresse où revenir après la connexion.
	 * On n'accepte qu'un chemin interne (« /… » mais pas « //… ») pour éviter
	 * qu'un lien piégé ne redirige vers un autre site (« open redirect »).
	 * Les « \ » sont refusés aussi : les navigateurs lisent « /\site.com » comme « //site.com ».
	 */
	function adresseDeRetour() {
		const retour = page.url.searchParams.get('retour') ?? '/';
		return retour.startsWith('/') && !retour.startsWith('//') && !retour.includes('\\') ? retour : '/';
	}

	/** @param {SubmitEvent} evenement */
	async function soumettre(evenement) {
		evenement.preventDefault(); // pas de rechargement de page
		erreur = '';
		enCours = true;
		try {
			await connecter(email.trim(), motDePasse);
		} catch (e) {
			erreur = e instanceof Error ? e.message : String(e);
			motDePasse = '';
			enCours = false;
			return;
		}

		// Connecté : on retourne à la page demandée au départ.
		// Si elle n'existe pas (ancien lien…), SvelteKit refuse d'y aller : accueil.
		try {
			await goto(adresseDeRetour(), { replaceState: true });
		} catch {
			await goto('/', { replaceState: true });
		}
	}
</script>

<main>
	<h1>Mon Garde-Manger</h1>
	<p>Connecte-toi pour accéder au stock de la maison.</p>

	<form onsubmit={soumettre} class="carte">
		<div class="champ">
			<label for="email">Adresse e-mail</label>
			<input
				id="email"
				type="email"
				bind:value={email}
				autocomplete="email"
				inputmode="email"
				autocapitalize="none"
				required
			/>
		</div>

		<div class="champ">
			<label for="mot-de-passe">Mot de passe</label>
			<input
				id="mot-de-passe"
				type="password"
				bind:value={motDePasse}
				autocomplete="current-password"
				required
			/>
		</div>

		<!-- role="alert" : le message est lu immédiatement par les lecteurs d'écran -->
		{#if erreur}
			<p class="message-erreur" role="alert">{erreur}</p>
		{/if}

		<button type="submit" disabled={enCours}>
			{enCours ? 'Connexion…' : 'Se connecter'}
		</button>
	</form>

	<p class="aide">
		Pas de compte ? Les comptes sont créés par l'administrateur de l'application.
	</p>
</main>

<style>
	form button {
		width: 100%;
	}
	.aide {
		color: var(--couleur-texte-doux);
		font-size: 0.9375rem;
	}
</style>
