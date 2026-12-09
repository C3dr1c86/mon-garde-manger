/**
 * Outils pour l'import d'une recette depuis un lien (utilisés par import.pb.js).
 *
 * Presque tous les sites de recettes (Marmiton, 750g, Cuisine AZ, Journal des
 * Femmes…) décrivent leurs recettes pour les moteurs de recherche dans un bloc
 * <script type="application/ld+json"> au format « schema.org/Recipe » :
 * titre, ingrédients, étapes, portions. On lit ce bloc, sans IA.
 *
 * Fichier sans dépendance à PocketBase : testé aussi par Vitest
 * (web/src/lib/import_outils.test.js).
 */

const MAX_TITRE = 200;
const MAX_LIGNE = 300;
const MAX_INGREDIENTS = 80;
const MAX_ETAPES = 80;
const MAX_ETAPE = 2000;

/**
 * Vérifie l'adresse donnée par l'utilisateur, AVANT que le serveur ne l'ouvre.
 *
 * Le serveur est sur le réseau de la maison : on refuse tout ce qui pourrait
 * viser le NAS ou une autre machine locale (« SSRF ») : adresses IP écrites
 * en chiffres, localhost, noms sans point, domaines locaux, ports non standard.
 *
 * @param {string} brute
 * @returns {string} l'adresse normalisée, ou '' si elle est refusée
 */
function adresseAutorisee(brute) {
	const texte = typeof brute === 'string' ? brute.trim() : '';
	if (texte.length > 2000) return '';
	const m = /^(https?):\/\/([^\/?#@\s]+)([\/?#][^\s]*)?$/i.exec(texte);
	if (!m) return '';
	const hote = m[2].toLowerCase();
	// Port explicite : seulement 80 et 443.
	const avecPort = /^(.*):(\d+)$/.exec(hote);
	const nom = avecPort ? avecPort[1] : hote;
	if (avecPort && avecPort[2] !== '80' && avecPort[2] !== '443') return '';
	if (nom.indexOf('.') < 0) return ''; // « localhost », « nas », « pocketbase »…
	if (/^[0-9.]+$/.test(nom) || nom.indexOf('[') === 0 || nom.indexOf(':') >= 0) return ''; // IP en chiffres
	if (/\.(local|lan|home|internal|localhost|intranet|corp|test|invalid)$/.test(nom)) return '';
	if (!/^[a-z0-9.-]+$/.test(nom)) return '';
	return m[1].toLowerCase() + '://' + hote + (m[3] || '');
}

/** Quelques entités HTML courantes dans les recettes (« &eacute; », « &#39; »…). */
const ENTITES = {
	amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è',
	ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', icirc: 'î', iuml: 'ï',
	ocirc: 'ô', ouml: 'ö', ugrave: 'ù', ucirc: 'û', uuml: 'ü', oelig: 'œ', Eacute: 'É',
	Egrave: 'È', Agrave: 'À', Ccedil: 'Ç', OElig: 'Œ', deg: '°', frac12: '½', frac14: '¼',
	frac34: '¾', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
	hellip: '…', ndash: '–', mdash: '—', times: '×'
};

/** Texte lisible : entités décodées, balises HTML retirées, espaces nettoyés. */
function nettoyer(valeur, max) {
	if (typeof valeur === 'number') valeur = String(valeur);
	if (typeof valeur !== 'string') return '';
	let t = valeur.replace(/<[^>]*>/g, ' ');
	// Deux passes : certains sites encodent deux fois (« &amp;eacute; »).
	for (let i = 0; i < 2; i++) {
		t = t.replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (tout, code) => {
			if (code[0] === '#') {
				const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
				return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
			}
			return Object.prototype.hasOwnProperty.call(ENTITES, code) ? ENTITES[code] : tout;
		});
	}
	return t.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Le type schema.org d'un objet contient-il « Recipe » ? */
function estRecette(objet) {
	const type = objet && objet['@type'];
	if (typeof type === 'string') return type === 'Recipe' || type.slice(-7) === '/Recipe';
	return Array.isArray(type) && type.some((t) => t === 'Recipe');
}

/** Cherche le premier objet « Recipe » dans un JSON-LD (tableaux, @graph, imbrications). */
function trouverRecette(donnees, profondeur) {
	if (!donnees || typeof donnees !== 'object' || profondeur > 6) return null;
	if (estRecette(donnees)) return donnees;
	const enfants = Array.isArray(donnees) ? donnees : [donnees['@graph'], donnees.mainEntity, donnees.mainEntityOfPage];
	for (const e of enfants) {
		const r = trouverRecette(e, profondeur + 1);
		if (r) return r;
	}
	return null;
}

/** Les étapes peuvent être un texte, une liste de textes, de HowToStep ou de HowToSection. */
function lireEtapes(valeur, resultat, profondeur) {
	if (resultat.length >= MAX_ETAPES || profondeur > 4 || valeur == null) return resultat;
	if (typeof valeur === 'string') {
		// Un seul bloc de texte : une étape par ligne (ou par paragraphe HTML).
		valeur
			.split(/<\/p>|<br\s*\/?>|\n/i)
			.map((l) => nettoyer(l, MAX_ETAPE))
			.filter(Boolean)
			.forEach((l) => resultat.length < MAX_ETAPES && resultat.push(l));
		return resultat;
	}
	if (Array.isArray(valeur)) {
		valeur.forEach((v) => lireEtapes(v, resultat, profondeur + 1));
		return resultat;
	}
	if (typeof valeur === 'object') {
		if (valeur.itemListElement) return lireEtapes(valeur.itemListElement, resultat, profondeur + 1);
		const texte = nettoyer(valeur.text || valeur.name || '', MAX_ETAPE);
		if (texte) resultat.push(texte);
	}
	return resultat;
}

/** « 4 », [« 4 », « 4 personnes »], 4 → « 4 personnes ». */
function lirePortions(valeur) {
	if (Array.isArray(valeur)) {
		// On préfère la version la plus parlante (« 4 personnes » plutôt que « 4 »).
		const textes = valeur.map((v) => nettoyer(v, 50)).filter(Boolean);
		textes.sort((a, b) => b.length - a.length);
		valeur = textes[0] || '';
	}
	const t = nettoyer(valeur, 50);
	return /^\d+$/.test(t) ? t + ' personnes' : t;
}

/**
 * Extrait la recette d'une page HTML.
 * @param {string} html
 * @returns {{ titre: string, portions: string, ingredients: string[], etapes: string[] } | null}
 */
function extraireRecette(html) {
	if (typeof html !== 'string') return null;
	const blocs = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
	let m;
	while ((m = blocs.exec(html))) {
		let donnees;
		try {
			donnees = JSON.parse(m[1].trim());
		} catch (_) {
			continue; // bloc mal formé : on essaie le suivant
		}
		const r = trouverRecette(donnees, 0);
		if (!r) continue;

		const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [])
			.map((i) => nettoyer(i, MAX_LIGNE))
			.filter(Boolean)
			.slice(0, MAX_INGREDIENTS);
		const titre = nettoyer(r.name, MAX_TITRE);
		if (!titre || ingredients.length === 0) continue;

		return {
			titre,
			portions: lirePortions(r.recipeYield),
			ingredients,
			etapes: lireEtapes(r.recipeInstructions, [], 0)
		};
	}
	return null;
}

module.exports = { adresseAutorisee, extraireRecette, nettoyer };
