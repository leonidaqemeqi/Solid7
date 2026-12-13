import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../../core/i18n';
import { figures, missionCards, type VolunteeringStats } from './volunteering.logic';

const stats: VolunteeringStats = {
  volontari_attivi: 18, ore_ultimo_mese: 1234.5, punti_ritiro: 7, nuclei_aiutati: 91,
  mansioni: [
    { mansione: 'Tri des produits', ore_medie: 3, turni_aperti: 1 },
    { mansione: 'Inventaire', ore_medie: 2.5, turni_aperti: 4 },
    { mansione: 'Collecte alimentaire', ore_medie: 0, turni_aperti: 0 },
  ],
};

describe('volunteering page', () => {
  it('formats the four figures from the API', () => {
    expect(figures(stats).map((f) => f.value.replace(/\s/g, ' '))).toEqual(['18', '1 235', '7', '91']);
  });
  it('builds one card per task, with a fallback for unknown tasks', () => {
    const cards = missionCards(stats);
    expect(cards[0]).toMatchObject({ title: 'Tri des produits', image: 'images/warehouse.jpg', hours: '3 h en moyenne', open: '1 créneau libre sous 14 jours' });
    expect(cards[1]).toMatchObject({ image: 'images/packing.jpg', hours: '2,5 h en moyenne', open: '4 créneaux libres sous 14 jours' });
    expect(cards[2]).toMatchObject({ hours: 'Durée variable', open: 'Aucun créneau libre cette quinzaine' });
  });
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
