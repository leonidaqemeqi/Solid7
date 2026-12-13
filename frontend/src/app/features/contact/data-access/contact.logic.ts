import { tContact } from '../contact.i18n';
/** Contact page content and the e-mail draft built from the form (no server-side sending, see task 18). */
/** Subjects in the active language (a function, so the list follows a language change). */
export const subjects = () => [tContact('subjects.volunteer'), tContact('subjects.donation'), tContact('subjects.partnership'), tContact('subjects.foodAid'), tContact('subjects.press'), tContact('subjects.other')];

export interface ContactMessage {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
}

export function mailtoLink(to: string, m: ContactMessage) {
  const body = `${m.message.trim()}\n\n— ${m.name.trim()} (${m.email.trim()})`;
  return `mailto:${to}?subject=${encodeURIComponent(m.subject + ' — Buby Solidale')}&body=${encodeURIComponent(body)}`;
}

/** OpenStreetMap search for the organisation's city (no embedded map, so no third-party tracking on the page). */
export function mapLink(city: string) {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(city)}`;
}

export const faq = () => [
  {
    q: tContact('faqs.q1'),
    a: tContact('faqs.a1'),
  },
  {
    q: tContact('faqs.q2'),
    a: tContact('faqs.a2'),
  },
  {
    q: tContact('faqs.q3'),
    a: tContact('faqs.a3'),
  },
  {
    q: tContact('faqs.q4'),
    a: tContact('faqs.a4'),
  },
] as const;
