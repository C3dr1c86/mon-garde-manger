import { describe, expect, it } from 'vitest';
import { comparerRecette, lignesEtapes, lignesIngredients, motsCles, produitsEnStock } from './correspondance.js';

/**
 * Article de stock minimal pour les tests.
 * @param {string} id  id du produit
 * @param {string} nom
 * @returns {import('./stock.js').Article}
 */
function article(id, nom, quantity = 1, jour = '') {
	const produit = { id, name: nom, brand: '', barcode: '', image_url: '', nutriscore: '', quantity_label: '' };
	return { id: 'a-' + id + jour, quantity, unit: '', jour, location: 'placard', notes: '', nom, produit };
}

describe('motsCles', () => {
	it('ignore accents, majuscules, pluriels, quantités et petits mots', () => {
		expect(motsCles("200 g d'Œufs frais")).toEqual(['oeuf']);
		expect(motsCles('Crème fraîche épaisse')).toEqual(['creme', 'epaisse']);
		expect(motsCles('3 Tomates')).toEqual(['tomate']);
	});
});

describe('comparerRecette', () => {
	const stock = produitsEnStock([
		article('farine', 'Farine T55'),
		article('oeuf', 'Œufs'),
		article('lait', 'Lait demi-écrémé', 0), // épuisé : ignoré
		article('creme', 'Crème fraîche', 1, '2000-01-01'), // périmé
		article('beurre', 'Beurre doux')
	]);

	it('associe les ingrédients aux produits du stock', () => {
		const r = comparerRecette(
			[
				{ texte: '250 g de farine' },
				{ texte: '3 œufs' },
				{ texte: '50 cl de lait' },
				{ texte: '20 cl de crème fraîche' },
				{ texte: '1 pincée de sel' },
				{ texte: '100 g de sucre' }
			],
			stock
		);
		expect(r.lignes.map((l) => l.statut)).toEqual(['ok', 'ok', 'manquant', 'perime', 'base', 'manquant']);
		expect(r.lignes[0].produit?.nom).toBe('Farine T55');
		expect(r).toMatchObject({ enStock: 2, total: 5 });
	});

	it('respecte les corrections faites à la main', () => {
		const r = comparerRecette(
			[
				{ texte: 'matière grasse', produit: 'beurre' }, // associé à la main
				{ texte: '250 g de farine', produit: '-' }, // forcé « à acheter »
				{ texte: 'lait', produit: 'lait' } // choisi mais épuisé
			],
			stock
		);
		expect(r.lignes.map((l) => [l.statut, l.manuel])).toEqual([
			['ok', true],
			['manquant', true],
			['manquant', true]
		]);
	});

	it('préfère le produit qui a le plus de mots en commun', () => {
		const s = produitsEnStock([article('l1', 'Lait'), article('l2', 'Lait de coco')]);
		expect(comparerRecette([{ texte: '40 cl de lait de coco' }], s).lignes[0].produit?.id).toBe('l2');
		expect(comparerRecette([{ texte: '1 l de lait' }], s).lignes[0].produit?.id).toBe('l1');
	});
});

describe('lignes collées', () => {
	it('découpe les ingrédients et retire les puces', () => {
		expect(lignesIngredients('- 200 g de farine\n\n• 2 œufs\n1. 1 citron\n 1.5 kg de pommes ')).toEqual([
			{ texte: '200 g de farine', produit: '' },
			{ texte: '2 œufs', produit: '' },
			{ texte: '1 citron', produit: '' },
			{ texte: '1.5 kg de pommes', produit: '' }
		]);
	});
	it('découpe les étapes et retire les numéros', () => {
		expect(lignesEtapes('1. Préchauffer le four\n2) Mélanger\n\nCuire 20 min')).toEqual([
			'Préchauffer le four',
			'Mélanger',
			'Cuire 20 min'
		]);
	});
});
