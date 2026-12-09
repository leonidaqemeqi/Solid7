import type { Role } from '../../../core/services/account.service';

export type DemoRole = Extract<Role, 'donor' | 'volunteer' | 'coordinator'>;

export interface DemoAccount {
  readonly role: DemoRole;
  readonly label: string;
  readonly name: string;
  readonly photo: string | null;
}

export interface DemoCard {
  readonly role: DemoRole;
  readonly title: string;
  readonly text: string;
  readonly image: string;
  readonly points: readonly string[];
}

/** The three entry points, in the order a visitor discovers the platform. */
export const DEMO_CARDS: readonly DemoCard[] = [
  {
    role: 'donor',
    title: 'Donateur',
    text: 'Proposez un don et suivez-le jusqu’aux familles.',
    image: 'images/produce-card.webp',
    points: ['Faire un don en plusieurs produits', 'Suivi de chaque don', 'Mon impact en repas et CO2e'],
  },
  {
    role: 'volunteer',
    title: 'Bénévole',
    text: 'Réservez une mission et retrouvez vos heures vérifiées.',
    image: 'images/team.webp',
    points: ['Missions ouvertes près de chez vous', 'Mes réservations', 'Historique et heures'],
  },
  {
    role: 'coordinator',
    title: 'Coordinateur',
    text: 'Acceptez les dons, gérez les stocks et planifiez les équipes.',
    image: 'images/pantry-card.webp',
    points: ['Tableau de bord en direct', 'Stocks et péremptions', 'Distributions et rapport'],
  },
];

/** Cards with the demo account behind each one; a role without an account stays visible but unavailable. */
export function demoCards(accounts: readonly DemoAccount[]) {
  return DEMO_CARDS.map((card) => ({ ...card, account: accounts.find((a) => a.role === card.role) ?? null }));
}
