import { tDemo } from '../demo.i18n';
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

const IMAGES: Record<DemoRole, string> = {
  donor: 'images/produce-card.webp',
  volunteer: 'images/team.webp',
  coordinator: 'images/pantry-card.webp',
};
const ORDER: readonly DemoRole[] = ['donor', 'volunteer', 'coordinator'];

/** The three entry points, in the order a visitor discovers the platform, in the active language. */
export function demoCardsText(): DemoCard[] {
  return ORDER.map((role) => ({
    role,
    title: tDemo(`${role}.title`),
    text: tDemo(`${role}.text`),
    image: IMAGES[role],
    points: [tDemo(`${role}.p1`), tDemo(`${role}.p2`), tDemo(`${role}.p3`)],
  }));
}

/** Cards with the demo account behind each one; a role without an account stays visible but unavailable. */
export function demoCards(accounts: readonly DemoAccount[]) {
  return demoCardsText().map((card) => ({ ...card, account: accounts.find((a) => a.role === card.role) ?? null }));
}
