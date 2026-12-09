import { error as svelteKitError } from '@sveltejs/kit';

/**
 * Traduit une erreur du SDK PocketBase (ClientResponseError) en un message
 * lisible en français.
 *
 * PocketBase renvoie les erreurs de validation sous la forme :
 *   { status: 400, response: { data: { quantity: { code, message } } } }
 */

/** Noms des champs tels qu'ils sont affichés dans l'interface. */
const NOMS_CHAMPS = {
	name: 'Nom du produit',
	brand: 'Marque',
	barcode: 'Code-barres',
	product: 'Produit',
	quantity: 'Quantité',
	unit: 'Unité',
	expiry_date: 'Date de péremption',
	location: 'Emplacement',
	notes: 'Notes'
};

/** Messages pour les codes d'erreur PocketBase les plus courants. */
const MESSAGES_CODES = {
	validation_required: 'est obligatoire',
	validation_not_unique: 'existe déjà',
	validation_min_number_constraint: 'est trop petit',
	validation_max_text_constraint: 'est trop long',
	validation_invalid_format: "n'est pas au bon format",
	validation_invalid_value: "n'est pas une valeur autorisée"
};

/** @param {unknown} erreur */
export function messageErreur(erreur) {
	const e = /** @type {{ status?: number, response?: { data?: Record<string, { code: string }> } }} */ (
		erreur
	);

	if (e?.status === 0) return 'Serveur injoignable. Vérifie ta connexion Internet.';
	if (e?.status === 401 || e?.status === 403) return "Tu n'as pas accès à cette action. Reconnecte-toi.";
	if (e?.status === 404) return "Cet élément n'existe plus.";
	// Limite de débit du serveur (voir la migration « reglages_securite »).
	if (e?.status === 429) return 'Trop de demandes en peu de temps. Patiente une minute puis réessaie.';

	// Erreurs de validation champ par champ.
	const champs = e?.response?.data;
	if (champs && Object.keys(champs).length > 0) {
		return Object.entries(champs)
			.map(([champ, detail]) => {
				const nom = NOMS_CHAMPS[/** @type {keyof NOMS_CHAMPS} */ (champ)] ?? champ;
				const texte = MESSAGES_CODES[/** @type {keyof MESSAGES_CODES} */ (detail.code)] ?? 'est invalide';
				return `${nom} ${texte}.`;
			})
			.join(' ');
	}

	return erreur instanceof Error ? erreur.message : 'Une erreur est survenue. Réessaie.';
}

/**
 * À utiliser dans les fonctions `load` : transforme une erreur PocketBase en
 * erreur SvelteKit, qui affiche la page +error.svelte avec un message en français.
 * @param {unknown} erreur
 * @returns {never}
 */
export function echecChargement(erreur) {
	const statut = /** @type {{ status?: number }} */ (erreur)?.status;
	// 0 (réseau) n'est pas un code HTTP valide : on utilise 503 « service indisponible ».
	const code = statut && statut >= 400 ? statut : 503;
	svelteKitError(code, messageErreur(erreur));
}
