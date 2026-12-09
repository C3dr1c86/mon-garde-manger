import { describe, expect, it } from 'vitest';
import { estErreurReseau, formaterDateCopie } from './horsligne.js';

describe('formaterDateCopie', () => {
	const maintenant = new Date(2026, 11, 9, 18, 0); // 9 décembre 2026, 18 h (heure locale)

	it('dit « aujourd’hui » pour une copie du jour même', () => {
		const iso = new Date(2026, 11, 9, 10, 32).toISOString();
		expect(formaterDateCopie(iso, maintenant)).toBe('aujourd’hui à 10:32');
	});

	it('donne la date pour une copie plus ancienne', () => {
		const iso = new Date(2026, 11, 7, 8, 5).toISOString();
		expect(formaterDateCopie(iso, maintenant)).toBe('le 7 décembre à 08:05');
	});

	it('ne plante pas sur une date illisible', () => {
		expect(formaterDateCopie('n’importe quoi', maintenant)).toBe('à une date inconnue');
	});
});

describe('estErreurReseau', () => {
	it('reconnaît le statut 0 du SDK PocketBase (aucune réponse)', () => {
		expect(estErreurReseau({ status: 0 })).toBe(true);
	});
	it('ignore les refus du serveur', () => {
		expect(estErreurReseau({ status: 401 })).toBe(false);
		expect(estErreurReseau(new Error('x'))).toBe(false);
	});
});
