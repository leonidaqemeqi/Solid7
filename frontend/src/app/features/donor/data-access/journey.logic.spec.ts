import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { deliveryLine, initials, stepViews, when } from './journey.logic';
import type { DonationJourney } from './journey.model';

const journey = (over: Partial<DonationJourney> = {}): DonationJourney => ({
  id_donazione: 7, descrizione_prodotto: 'Pasta', categoria: 'Pasta e Cereali', quantita_kg: 20, stato: 'RITIRATA_STOCCATA',
  data_scadenza: null, punto: { nome: 'Torino Sud', quartiere: 'Lingotto' },
  steps: [
    { key: 'offered', state: 'done', at: '2026-12-01', approx: false, by: 'Dora Donatrice' },
    { key: 'accepted', state: 'done', at: '2026-12-01 09:30:00', approx: false, by: 'Chiara Bianchi' },
    { key: 'assigned', state: 'done', at: '2026-12-01 09:30:00', approx: true, by: null },
    { key: 'collected', state: 'done', at: '2026-12-02 10:00:00', approx: false, by: null },
    { key: 'distributed', state: 'current', at: '2026-12-03', approx: false, by: null, partial: true },
  ],
  impatto: { kg_distribuiti: 13, kg_in_stock: 7, famiglie: 2, persone: 5, pasti: 26 },
  distribuzioni: [],
  ...over,
});

describe('when', () => {
  it('shows Turin time for recorded timestamps and only the date otherwise', () => {
    expect(when('2026-12-01 09:30:00')).toEqual({ date: '1 déc. 2026', time: '10:30' });
    expect(when('2026-12-01 09:30:00', true)).toEqual({ date: '1 déc. 2026', time: null });
    expect(when('2026-12-03')).toEqual({ date: '3 déc. 2026', time: null });
    expect(when(null)).toEqual({ date: null, time: null });
  });
});

describe('stepViews', () => {
  it('tells the story of a partly distributed donation', () => {
    const v = stepViews(journey());
    expect(v.map((s) => s.title)).toEqual(['Don proposé', 'Don accepté', 'Point de dépôt choisi', 'Arrivé en stock', 'Distribution en cours']);
    expect(v[0].body).toBe('Vous avez proposé Pasta · 20 kg.');
    expect(v[2].body).toBe('Votre don est attendu à Torino Sud (Lingotto).');
    expect(v[4].body).toBe('13 kg déjà remis à 2 familles · 7 kg encore en stock.');
  });

  it('uses future wording for steps still to come', () => {
    const v = stepViews(journey({ punto: null, steps: [
      { key: 'offered', state: 'done', at: '2026-12-01', approx: false, by: null },
      { key: 'accepted', state: 'current', at: null, approx: false, by: null },
      { key: 'distributed', state: 'todo', at: null, approx: false, by: null },
    ] }));
    expect(v[1].body).toBe('Un coordinateur va examiner votre offre.');
    expect(v[2].title).toBe('Remis aux familles');
    expect(v[2].date).toBeNull();
  });
});

describe('refusal', () => {
  it('gives the coordinator’s reason to the donor', () => {
    const v = stepViews(journey({ stato: 'RIFIUTATA', rifiuto: { motivo: 'Quantité trop faible', nota: 'Merci quand même' }, steps: [
      { key: 'offered', state: 'done', at: '2026-12-01', approx: false, by: null },
      { key: 'refused', state: 'done', at: '2026-12-02 08:00:00', approx: false, by: 'Chiara Bianchi' },
    ] }));
    expect(v[1].title).toBe('Offre non retenue');
    expect(v[1].body).toBe('Un coordinateur n’a pas pu accepter votre offre : quantité trop faible (« Merci quand même »). Merci pour votre générosité.');
  });
});

describe('helpers', () => {
  it('builds initials and anonymous delivery lines', () => {
    expect([initials('Chiara Bianchi'), initials('panetteria'), initials(null)]).toEqual(['CB', 'P', '']);
    expect(deliveryLine({ kg: 3.5, persone: 4, quartiere: 'Aurora' })).toBe('Foyer de 4 personnes · Aurora — 3,5 kg');
    expect(deliveryLine({ kg: 1, persone: null, quartiere: null })).toBe('Un foyer — 1 kg');
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
