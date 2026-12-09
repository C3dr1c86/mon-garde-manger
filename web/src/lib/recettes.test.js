import { describe, expect, it } from 'vitest';
import { formaterDuree, texteUrgence } from './recettes.js';

describe('texteUrgence', () => {
	it('signale les produits qui périment bientôt', () => {
		expect(texteUrgence(0)).toBe("périme aujourd'hui");
		expect(texteUrgence(1)).toBe('périme demain');
		expect(texteUrgence(4)).toBe('périme dans 4 j');
	});
	it('ne dit rien quand ce n’est pas urgent', () => {
		expect(texteUrgence(7)).toBe('');
		expect(texteUrgence(null)).toBe('');
	});
});

describe('formaterDuree', () => {
	it('écrit les durées à la française', () => {
		expect(formaterDuree(25)).toBe('25 min');
		expect(formaterDuree(60)).toBe('1 h');
		expect(formaterDuree(75)).toBe('1 h 15');
		expect(formaterDuree(null)).toBe('');
	});
});
