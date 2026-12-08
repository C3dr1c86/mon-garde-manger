<script>
	// Lecteur de code-barres avec la caméra arrière du téléphone.
	//
	// html5-qrcode est chargé seulement à l'ouverture du scanner (import dynamique) :
	// la bibliothèque est lourde et inutile pour le reste de l'application.
	// Quand le navigateur sait lire les codes-barres lui-même (BarcodeDetector,
	// ex. Chrome sur Android), la bibliothèque l'utilise : plus rapide et plus fiable.
	import { onMount } from 'svelte';

	/**
	 * @type {{ onDetection: (code: string) => void, onFermer: () => void }}
	 */
	let { onDetection, onFermer } = $props();

	const ID_ZONE = 'zone-scanner';

	let etat = $state(/** @type {'demarrage' | 'actif' | 'erreur'} */ ('demarrage'));
	let erreur = $state('');

	/** @type {import('html5-qrcode').Html5Qrcode | null} */
	let lecteur = null;
	let termine = false; // composant fermé, ou code déjà lu

	/** Arrête la caméra (sans erreur si elle n'a jamais démarré). */
	async function arreterCamera() {
		const l = lecteur;
		lecteur = null;
		if (!l) return;
		try {
			if (l.isScanning) await l.stop();
			l.clear();
		} catch {
			// La caméra est peut-être déjà arrêtée : rien à faire.
		}
	}

	/** Message compréhensible selon la cause de l'échec. */
	function messageCamera(/** @type {unknown} */ e) {
		const texte = String(/** @type {{ name?: string }} */ (e)?.name ?? '') + ' ' + String(e);
		if (!window.isSecureContext || !navigator.mediaDevices) {
			return "La caméra n'est disponible qu'en connexion sécurisée (https). Saisis le code-barres à la main.";
		}
		if (/NotAllowed|Permission/i.test(texte)) {
			return "L'accès à la caméra a été refusé. Autorise-le dans les réglages du navigateur, ou saisis le code-barres à la main.";
		}
		if (/NotFound|Overconstrained|no camera/i.test(texte)) {
			return 'Aucune caméra trouvée sur cet appareil. Saisis le code-barres à la main.';
		}
		if (/NotReadable|in use/i.test(texte)) {
			return 'La caméra est déjà utilisée par une autre application.';
		}
		return 'Impossible de démarrer la caméra. Saisis le code-barres à la main.';
	}

	onMount(() => {
		(async () => {
			try {
				if (!window.isSecureContext || !navigator.mediaDevices) throw new Error('contexte non sécurisé');

				const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode');
				if (termine) return;

				lecteur = new Html5Qrcode(ID_ZONE, {
					// Seulement les codes des produits alimentaires : lecture plus rapide.
					formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E],
					useBarCodeDetectorIfSupported: true,
					verbose: false
				});

				await lecteur.start(
					{ facingMode: 'environment' }, // caméra arrière
					{
						fps: 10,
						// Cadre de visée large et bas, adapté à un code-barres.
						qrbox: (largeur, hauteur) => ({
							width: Math.max(50, Math.floor(largeur * 0.85)),
							height: Math.max(50, Math.floor(Math.min(hauteur, largeur) * 0.45))
						})
					},
					(code) => {
						if (termine) return; // la bibliothèque peut appeler plusieurs fois
						termine = true;
						navigator.vibrate?.(80); // petit retour tactile, si disponible
						arreterCamera();
						onDetection(code);
					},
					() => {
						// Appelé à chaque image sans code lisible : normal, on ignore.
					}
				);

				// Fermé pendant le démarrage de la caméra : on l'éteint aussitôt.
				if (termine) await arreterCamera();
				else etat = 'actif';
			} catch (e) {
				await arreterCamera();
				if (termine) return;
				erreur = messageCamera(e);
				etat = 'erreur';
			}
		})();

		// Nettoyage : la caméra s'éteint quand le composant disparaît.
		return () => {
			termine = true;
			arreterCamera();
		};
	});
</script>

<section class="scanner" aria-labelledby="titre-scanner">
	<h2 id="titre-scanner" class="visuellement-cache">Scanner un code-barres</h2>

	<!-- html5-qrcode insère ici la vidéo de la caméra -->
	<div id={ID_ZONE} class="video" aria-hidden="true" hidden={etat === 'erreur'}></div>

	<p class="consigne" role="status">
		{#if etat === 'demarrage'}
			Démarrage de la caméra…
		{:else if etat === 'actif'}
			Place le code-barres dans le cadre.
		{/if}
	</p>

	{#if etat === 'erreur'}
		<p class="message-erreur" role="alert">{erreur}</p>
	{/if}

	<button type="button" class="secondaire" onclick={onFermer}>Fermer le scanner</button>
</section>

<style>
	.scanner {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.video {
		width: 100%;
		min-height: 12rem;
		border-radius: var(--rayon);
		overflow: hidden;
		background: #000;
	}
	/* La vidéo insérée par la bibliothèque occupe toute la largeur. */
	.video :global(video) {
		display: block;
		width: 100% !important;
		height: auto !important;
	}
	.consigne {
		margin: 0;
		text-align: center;
		color: var(--couleur-texte-doux);
	}
	.consigne:empty {
		display: none;
	}
</style>
