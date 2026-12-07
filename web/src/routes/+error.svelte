<script>
	// Page affichée quand une page n'existe pas ou que son chargement échoue.
	import { page } from '$app/state';
</script>

<main>
	<h1>{page.status === 404 ? 'Page introuvable' : 'Oups…'}</h1>
	<p class="message-erreur" role="alert">
		<!-- « Not Found » : message par défaut de SvelteKit pour une adresse inconnue -->
		{page.error?.message === 'Not Found' ? "Cette page n'existe pas." : page.error?.message}
	</p>
	<p><a href="/" class="bouton">Retour au stock</a></p>
</main>
