<script>
	// Avertissement affiché quand la page montre la copie locale du stock
	// (serveur injoignable) : on dit de quand elle date.
	import { formaterDateCopie } from '#lib/horsligne.js';

	/** @type {{ copieDu: string }} */
	let { copieDu } = $props();
</script>

<p class="avis-copie" role="status">
	<span aria-hidden="true">📴</span>
	<span>
		<strong>Hors ligne.</strong> Stock enregistré {formaterDateCopie(copieDu)}. Consultation seule : les
		modifications reviendront avec le réseau.
	</span>
</p>

<style>
	.avis-copie {
		display: flex;
		gap: 0.5rem;
		padding: 0.75rem 1rem;
		border-left: 4px solid var(--couleur-bientot);
		background: #fff4e5;
		color: var(--couleur-texte);
	}
</style>
