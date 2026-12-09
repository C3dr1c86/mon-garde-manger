import { pb } from './pocketbase.js';
import { effacerStock } from './horsligne.js';
import { effacerRecettes } from './recettes.js';
import { effacerMesRecettes } from './mesrecettes.js';

/**
 * État de session réactif, partagé par toute l'application.
 *
 * Le fichier se termine par `.svelte.js` : cela permet d'utiliser les runes
 * de Svelte 5 (`$state`) en dehors d'un composant.
 *
 * PocketBase garde le jeton de connexion dans le localStorage du navigateur
 * (pb.authStore). On recopie ici l'utilisateur courant dans un `$state` pour
 * que l'interface se mette à jour toute seule à la connexion/déconnexion.
 */
export const session = $state({
	/** L'utilisateur connecté, ou null. */
	utilisateur: pb.authStore.isValid ? pb.authStore.record : null
});

// Appelé par le SDK à chaque connexion, rafraîchissement ou déconnexion.
pb.authStore.onChange(() => {
	session.utilisateur = pb.authStore.isValid ? pb.authStore.record : null;
	// Déconnexion (volontaire ou session révoquée) : on efface les copies locales
	// (stock, dernières idées de l'IA, mes recettes).
	if (!pb.authStore.token) {
		effacerStock();
		effacerRecettes();
		effacerMesRecettes();
	}
});

/** Le jeton est-il présent et non expiré ? (vérification locale, sans réseau) */
export function estConnecte() {
	return pb.authStore.isValid;
}

/**
 * Connexion par e-mail et mot de passe.
 * Lève une erreur avec un message en français si elle échoue.
 * @param {string} email
 * @param {string} motDePasse
 */
export async function connecter(email, motDePasse) {
	try {
		await pb.collection('users').authWithPassword(email, motDePasse);
	} catch (erreur) {
		throw new Error(messageErreurConnexion(erreur));
	}
}

/** Déconnexion : on efface simplement le jeton stocké localement. */
export function deconnecter() {
	pb.authStore.clear();
}

/**
 * Au démarrage de l'app : demande au serveur un jeton neuf.
 * Cela prolonge la session, et déconnecte si le compte a été supprimé
 * ou si le jeton a été révoqué entre-temps.
 * Si le serveur est injoignable (hors ligne), on garde la session telle quelle.
 *
 * @returns {Promise<boolean>} true si le serveur a révoqué la session.
 */
export async function rafraichirSession() {
	if (!pb.authStore.isValid) return false;
	try {
		await pb.collection('users').authRefresh();
		return false;
	} catch (erreur) {
		const statut = /** @type {{ status?: number }} */ (erreur).status;
		// 401 / 403 / 404 : le serveur refuse ce jeton, il ne sert plus à rien.
		// 0 : pas de réponse (réseau) : on ne déconnecte pas pour autant.
		if (statut === 401 || statut === 403 || statut === 404) {
			pb.authStore.clear();
			return true;
		}
		return false;
	}
}

/**
 * Traduit une erreur du SDK PocketBase en message compréhensible.
 * @param {unknown} erreur
 */
function messageErreurConnexion(erreur) {
	const statut = /** @type {{ status?: number }} */ (erreur).status;
	if (statut === 400) return 'E-mail ou mot de passe incorrect.';
	if (statut === 429) return 'Trop de tentatives. Patiente une minute puis réessaie.';
	if (statut === 0) return 'Serveur injoignable. Vérifie ta connexion Internet.';
	return 'La connexion a échoué. Réessaie dans un instant.';
}
