// Tests de la logique de péremption : c'est le cœur de l'app, et les dates
// sont un terrain à pièges. Lancement : `npm test` dans web/.
import { describe, expect, it } from 'vitest';
import {
	aujourdhui,
	comparerParPeremption,
	etatPeremption,
	formaterDate,
	jourCalendaire,
	joursRestants,
	versDatePocketBase
} from './peremption.js';

describe('conversion des dates', () => {
	it('extrait le jour calendaire d une date PocketBase', () => {
		expect(jourCalendaire('2027-01-15 00:00:00.000Z')).toBe('2027-01-15');
		expect(jourCalendaire('')).toBe('');
		expect(jourCalendaire(null)).toBe('');
	});

	it('convertit vers le format PocketBase', () => {
		expect(versDatePocketBase('2027-01-15')).toBe('2027-01-15 00:00:00.000Z');
		expect(versDatePocketBase('')).toBe('');
	});

	it('utilise la date locale pour « aujourd hui », même tard le soir', () => {
		// 23h30 heure locale : en UTC ce serait peut-être déjà le lendemain.
		expect(aujourdhui(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
	});

	it('formate en français', () => {
		expect(formaterDate('2027-01-05')).toBe('05/01/2027');
	});
});

describe('jours restants', () => {
	const ref = '2026-12-07';
	it('compte les jours entiers', () => {
		expect(joursRestants('2026-12-07', ref)).toBe(0);
		expect(joursRestants('2026-12-08', ref)).toBe(1);
		expect(joursRestants('2026-12-01', ref)).toBe(-6);
		expect(joursRestants('', ref)).toBe(null);
	});

	it('traverse les changements d heure et les fins de mois sans erreur', () => {
		expect(joursRestants('2027-04-01', '2027-03-01')).toBe(31); // passage à l'heure d'été
		expect(joursRestants('2027-03-01', '2027-02-28')).toBe(1);
		expect(joursRestants('2028-03-01', '2028-02-28')).toBe(2); // année bissextile
	});
});

describe('état de péremption (badges)', () => {
	const ref = '2026-12-07';
	it('rouge : périmé', () => {
		expect(etatPeremption('2026-12-06', ref)).toEqual({ statut: 'perime', texte: 'Périmé depuis 1 j' });
	});
	it('orange : moins de 7 jours, y compris aujourd hui', () => {
		expect(etatPeremption('2026-12-07', ref).statut).toBe('bientot');
		expect(etatPeremption('2026-12-07', ref).texte).toBe("Périme aujourd'hui");
		expect(etatPeremption('2026-12-08', ref).texte).toBe('Périme demain');
		expect(etatPeremption('2026-12-13', ref)).toEqual({ statut: 'bientot', texte: 'Périme dans 6 j' });
	});
	it('vert : 7 jours ou plus', () => {
		expect(etatPeremption('2026-12-14', ref)).toEqual({ statut: 'ok', texte: "Jusqu'au 14/12/2026" });
	});
	it('gris : pas de date', () => {
		expect(etatPeremption('', ref).statut).toBe('sans-date');
	});
});

describe('tri par péremption', () => {
	it('dates proches d abord, sans date à la fin, puis par nom', () => {
		const articles = [
			{ jour: '', nom: 'Sel' },
			{ jour: '2027-01-10', nom: 'Riz' },
			{ jour: '2026-12-01', nom: 'Yaourt' },
			{ jour: '2027-01-10', nom: 'Pâtes' },
			{ jour: '', nom: 'Farine' }
		];
		expect(articles.sort(comparerParPeremption).map((a) => a.nom)).toEqual([
			'Yaourt',
			'Pâtes',
			'Riz',
			'Farine',
			'Sel'
		]);
	});
});
