import { locale } from '../../../core/i18n';
import { tDonor } from '../donor.i18n';
import type { IconName } from '../../../shared/ui/app-icon/icon-registry';
import { categoryLabel } from '../../donations/data-access/coordinator-donations.logic';
import type { DonationJourney, JourneyStep } from './journey.model';

const kg = (v: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(v) + ' kg';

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
    date: new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }).format(d),
    time: exact ? new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d) : null,
  };
}

/** Up to two initials for the avatar next to a step. */
export function initials(name: string | null): string {
  return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}

/** Words, icon and colour for each step of the journey. */
export function stepViews(j: DonationJourney): StepView[] {
  const what = `${j.descrizione_prodotto || categoryLabel(j.categoria)} · ${kg(j.quantita_kg)}`;
  const point = j.punto ? `${j.punto.nome} (${j.punto.quartiere})` : tDonor('jr.aPoint');
  const i = j.impatto;
  return j.steps.map((s) => {
    const base = { key: s.key, state: s.state, by: s.by, ...when(s.at, s.approx) };
    const todo = s.state !== 'done' && !s.partial;
    switch (s.key) {
      case 'offered':
        return { ...base, title: tDonor('jr.offered'), body: tDonor('jr.offeredBody', { what }), icon: 'donation-boxes', tone: 'blue' };
      case 'accepted':
        return { ...base, title: tDonor('jr.accepted'), icon: 'partnerships', tone: 'green',
          body: todo ? tDonor('jr.acceptedTodo') : tDonor('jr.acceptedDone') };
      case 'assigned':
        return { ...base, title: tDonor('jr.point'), icon: 'location', tone: 'teal',
          body: todo ? tDonor('jr.pointTodo') : tDonor('jr.pointDone', { point }) };
      case 'collected':
        return { ...base, title: tDonor('jr.stock'), icon: 'transportation', tone: 'orange',
          body: todo ? tDonor('jr.stockTodo') : tDonor('jr.stockDone', { point }) };
      case 'distributed':
        return { ...base, icon: 'community', tone: 'lime',
          title: s.partial ? tDonor('jr.partial') : tDonor('jr.given'),
          body: s.partial
            ? tDonor(i.famiglie === 1 ? 'jr.partialBody1' : 'jr.partialBody', { given: kg(i.kg_distribuiti), n: i.famiglie, stock: kg(i.kg_in_stock) })
            : todo
              ? tDonor('jr.givenTodo')
              : tDonor(i.famiglie === 1 ? 'jr.givenDone1' : 'jr.givenDone', { n: i.famiglie, people: i.persone }) };
      case 'refused': {
        const why = j.rifiuto ? j.rifiuto.motivo.toLowerCase() + (j.rifiuto.nota ? ` (« ${j.rifiuto.nota} »)` : '') : '';
        return { ...base, title: tDonor('jr.refused'), icon: 'close', tone: 'red',
          body: why ? tDonor('jr.refusedWhy', { why }) : tDonor('jr.refusedBody') };
      }
      default:
        return { ...base, title: tDonor('jr.expired'), icon: 'close', tone: 'red',
          body: tDonor('jr.expiredBody') };
    }
  });
}

/** One line per household delivery, anonymous. */
export function deliveryLine(d: { kg: number; persone: number | null; quartiere: string | null }): string {
  const who = d.persone ? tDonor(d.persone === 1 ? 'jr.household1' : 'jr.household', { n: d.persone }) : tDonor('jr.aHousehold');
  return `${who}${d.quartiere ? ' · ' + d.quartiere : ''} — ${kg(d.kg)}`;
}
