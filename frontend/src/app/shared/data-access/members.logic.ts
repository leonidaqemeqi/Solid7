import { locale } from '../../core/i18n';
import type { Role } from '../../core/services/account.service';

/** What any signed-in member may see about another one (GET /api/v1/members/:id). */
export interface MemberCard {
  readonly id: number;
  readonly role: Role;
  readonly nome: string;
  readonly city: string | null;
  readonly description: string | null;
  readonly joined_at: string | null;
  readonly foto: string | null;
  readonly cover: string | null;
  readonly entreprise: string | null;
  readonly points: readonly string[];
  readonly missions: number;
  readonly ore: number;
}

/** Default banner per role when the member has no cover image. */
export const ROLE_BANNERS: Record<Role, string> = {
  administrator: 'images/hero-small.webp',
  coordinator: 'images/office.jpg',
  donor: 'images/produce.webp',
  volunteer: 'images/team.webp',
};

export interface CardFact {
  readonly icon: 'pin' | 'calendar' | 'heart' | 'store' | 'mail';
  readonly text: string;
}

/** The short facts of a member card, most useful first. */
export function memberFacts(m: MemberCard): CardFact[] {
  const facts: CardFact[] = [];
  if (m.entreprise) facts.push({ icon: 'store', text: m.entreprise });
  if (m.points.length) facts.push({ icon: 'pin', text: m.points.join(' · ') });
  else if (m.city) facts.push({ icon: 'pin', text: m.city });
  if (m.role === 'volunteer' && m.missions)
    facts.push({ icon: 'heart', text: `${m.missions} mission${m.missions > 1 ? 's' : ''} · ${String(m.ore).replace('.', ',')} h validées` });
  if (m.joined_at) facts.push({ icon: 'calendar', text: `Membre depuis ${monthYear(m.joined_at)}` });
  return facts;
}

export const monthYear = (iso: string) =>
  new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

