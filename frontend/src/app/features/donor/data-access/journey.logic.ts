import type { IconName } from '../../../shared/ui/app-icon/icon-registry';
import { categoryLabel } from '../../donations/data-access/coordinator-donations.logic';
import type { DonationJourney, JourneyStep } from './journey.model';

const kg = (v: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' kg';

export interface StepView {
  readonly key: string;
  readonly state: JourneyStep['state'];
  readonly title: string;
  readonly body: string;
  readonly icon: IconName;
  readonly tone: 'blue' | 'green' | 'orange' | 'teal' | 'lime' | 'red';
  readonly date: string | null;
  readonly time: string | null;
  readonly by: string | null;
}

/** Date and (when recorded) time in Turin; SQLite timestamps are UTC. */
export function when(at: string | null, approx = false): { date: string | null; time: string | null } {
  if (!at) return { date: null, time: null };
  const exact = at.length > 10 && !approx;
  const d = new Date(exact ? at.replace(' ', 'T') + 'Z' : at.slice(0, 10) + 'T12:00:00Z');
  const tz = exact ? 'Europe/Rome' : 'UTC';
  return {
    date: new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }).format(d),
    time: exact ? new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d) : null,
  };
}

/** Up to two initials for the avatar next to a step. */
export function initials(name: string | null): string {
  return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}

/** Words, icon and colour for each step of the journey. */
export function stepViews(j: DonationJourney): StepView[] {
  const what = `${j.descrizione_prodotto || categoryLabel(j.categoria)} · ${kg(j.quantita_kg)}`;
  const point = j.punto ? `${j.punto.nome} (${j.punto.quartiere})` : 'un point de retrait';
  const i = j.impatto;
  return j.steps.map((s) => {
    const base = { key: s.key, state: s.state, by: s.by, ...when(s.at, s.approx) };
    const todo = s.state !== 'done' && !s.partial;
    switch (s.key) {
      case 'offered':
        return { ...base, title: 'Don proposé', body: `Vous avez proposé ${what}.`, icon: 'donation-boxes', tone: 'blue' };
      case 'accepted':
        return { ...base, title: 'Don accepté', icon: 'partnerships', tone: 'green',
          body: todo ? 'Un coordinateur va examiner votre offre.' : 'Un coordinateur a validé votre offre. Merci !' };
      case 'assigned':
        return { ...base, title: 'Point de dépôt choisi', icon: 'location', tone: 'teal',
          body: todo ? 'Le point de dépôt sera choisi selon les besoins du quartier.' : `Votre don est attendu à ${point}.` };
      case 'collected':
        return { ...base, title: 'Arrivé en stock', icon: 'transportation', tone: 'orange',
          body: todo ? 'Le don sera stocké au point de retrait.' : `Votre don est stocké à ${point}, prêt à être distribué.` };
      case 'distributed':
        return { ...base, icon: 'community', tone: 'lime',
          title: s.partial ? 'Distribution en cours' : 'Remis aux familles',
          body: s.partial
            ? `${kg(i.kg_distribuiti)} déjà remis à ${i.famiglie} famille${i.famiglie > 1 ? 's' : ''} · ${kg(i.kg_in_stock)} encore en stock.`
            : todo
              ? 'Les familles accompagnées par le point recevront votre don.'
              : `Tout votre don a été remis à ${i.famiglie} famille${i.famiglie > 1 ? 's' : ''} (${i.persone} personnes).` };
      case 'refused': {
        const why = j.rifiuto ? j.rifiuto.motivo.toLowerCase() + (j.rifiuto.nota ? ` (« ${j.rifiuto.nota} »)` : '') : '';
        return { ...base, title: 'Offre non retenue', icon: 'close', tone: 'red',
          body: `Un coordinateur n’a pas pu accepter votre offre${why ? ' : ' + why : ''}. Merci pour votre générosité.` };
      }
      default:
        return { ...base, title: 'Don expiré', icon: 'close', tone: 'red',
          body: 'La date de péremption est passée avant la collecte. Merci pour votre générosité.' };
    }
  });
}

/** One line per household delivery, anonymous. */
export function deliveryLine(d: { kg: number; persone: number | null; quartiere: string | null }): string {
  const who = d.persone ? `Foyer de ${d.persone} personne${d.persone > 1 ? 's' : ''}` : 'Un foyer';
  return `${who}${d.quartiere ? ' · ' + d.quartiere : ''} — ${kg(d.kg)}`;
}
