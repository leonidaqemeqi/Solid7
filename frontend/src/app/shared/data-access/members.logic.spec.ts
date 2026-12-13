import { expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../../core/i18n';
import { type MemberCard, memberFacts } from './members.logic';

const base: MemberCard = { id: 1, role: 'volunteer', nome: 'Lia', city: 'Torino', description: null, joined_at: '2026-04-06',
  foto: null, cover: null, entreprise: null, points: [], missions: 3, ore: 7.5 };

it('lists the useful facts of a member card', () => {
  expect(memberFacts(base).map((f) => f.text)).toEqual(['Torino', '3 missions · 7,5 h validées', 'Membre depuis avril 2026']);
  expect(memberFacts({ ...base, role: 'coordinator', points: ['Lingotto', 'Centro'], missions: 0 }).map((f) => f.text))
    .toEqual(['Lingotto · Centro', 'Membre depuis avril 2026']);
  expect(memberFacts({ ...base, role: 'donor', entreprise: 'Forno Rossi', missions: 0, joined_at: null }).map((f) => f.icon))
    .toEqual(['store', 'pin']);
});

// Assertions written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));
