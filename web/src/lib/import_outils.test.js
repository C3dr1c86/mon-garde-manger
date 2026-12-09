// @ts-nocheck — test Node (createRequire) d'un fichier serveur, hors du typage du frontend.
// Tests du fichier serveur pocketbase/pb_hooks/import_outils.js
// (JavaScript sans dépendance à PocketBase, chargé ici avec require).
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
// Chemin dans une variable : la vérification de types du frontend ne suit pas
// ce fichier serveur (écrit pour le moteur JS de PocketBase, pas pour TypeScript).
const CHEMIN = '../../../pocketbase/pb_hooks/import_outils.js';
const { adresseAutorisee, extraireRecette } = require(CHEMIN);

describe('adresseAutorisee', () => {
	it('accepte les liens publics en http(s)', () => {
		expect(adresseAutorisee(' https://www.marmiton.org/recettes/recette_crepes_12372.aspx ')).toBe(
			'https://www.marmiton.org/recettes/recette_crepes_12372.aspx'
		);
		expect(adresseAutorisee('HTTP://Exemple.fr:443/a?b=1')).toBe('http://exemple.fr:443/a?b=1');
	});
	it('refuse tout ce qui viserait le réseau de la maison', () => {
		for (const url of [
			'http://192.168.1.37:5678/',
			'http://127.0.0.1/',
			'http://localhost/',
			'http://pocketbase:8090/api/',
			'http://nas.local/',
			'http://[::1]/',
			'http://exemple.fr:8090/',
			'http://user@exemple.fr/',
			'file:///etc/passwd',
			'ftp://exemple.fr/',
			'javascript:alert(1)',
			''
		]) {
			expect(adresseAutorisee(url), url).toBe('');
		}
	});
});

describe('extraireRecette', () => {
	const page = (jsonld) =>
		`<html><head><script type="application/ld+json">{"@type":"WebSite"}</script>
		<script type="application/ld+json">${JSON.stringify(jsonld)}</script></head><body>…</body></html>`;

	it('lit une recette schema.org (dans @graph, avec sections et entités)', () => {
		const r = extraireRecette(
			page({
				'@context': 'https://schema.org',
				'@graph': [
					{ '@type': 'Organization', name: 'Site' },
					{
						'@type': ['Recipe'],
						name: 'P&acirc;te &agrave; cr&ecirc;pes',
						recipeYield: ['4', '4 personnes'],
						recipeIngredient: ['250 g de farine', ' 4 &oelig;ufs ', '<b>50 cl</b> de lait', ''],
						recipeInstructions: [
							{ '@type': 'HowToSection', name: 'Pâte', itemListElement: [{ '@type': 'HowToStep', text: 'Mélanger.' }] },
							{ '@type': 'HowToStep', text: 'Laisser reposer 1&nbsp;h.' }
						]
					}
				]
			})
		);
		expect(r).toEqual({
			titre: 'Pâte à crêpes',
			portions: '4 personnes',
			ingredients: ['250 g de farine', '4 œufs', '50 cl de lait'],
			etapes: ['Mélanger.', 'Laisser reposer 1 h.']
		});
	});

	it('accepte des étapes en un seul texte et un nombre de portions', () => {
		const r = extraireRecette(
			page({ '@type': 'Recipe', name: 'Soupe', recipeYield: 6, recipeIngredient: ['1 poireau'], recipeInstructions: 'Couper.\nCuire.' })
		);
		expect(r).toMatchObject({ portions: '6 personnes', etapes: ['Couper.', 'Cuire.'] });
	});

	it('renvoie null sans recette utilisable', () => {
		expect(extraireRecette('<html>pas de recette</html>')).toBeNull();
		expect(extraireRecette(page({ '@type': 'Recipe', name: 'Vide', recipeIngredient: [] }))).toBeNull();
		expect(extraireRecette('<script type="application/ld+json">{ cassé</script>')).toBeNull();
	});
});
