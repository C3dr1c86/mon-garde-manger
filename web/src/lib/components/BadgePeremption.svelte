<script>
	// Badge de péremption : couleur ET texte (la couleur seule ne suffit pas
	// pour les personnes daltoniennes ou utilisant un lecteur d'écran).
	import { etatPeremption } from '#lib/peremption.js';

	/** @type {{ jour: string }} « AAAA-MM-JJ » ou '' */
	let { jour } = $props();

	const etat = $derived(etatPeremption(jour));
</script>

<span class="badge {etat.statut}">{etat.texte}</span>

<style>
	.badge {
		display: inline-block;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 700;
		white-space: nowrap;
	}
	/* Contrastes texte / fond ≥ 4.5:1 */
	.ok {
		background: #e3f1e6;
		color: var(--couleur-ok);
	}
	.bientot {
		background: #fdecd2;
		color: var(--couleur-bientot);
	}
	.perime {
		background: var(--couleur-perime);
		color: #fff;
	}
	.sans-date {
		background: #ececea;
		color: var(--couleur-texte-doux);
	}
</style>
