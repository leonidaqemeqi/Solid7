import { tVolunteering } from '../volunteering.i18n';
import { locale } from '../../../core/i18n';
/** Public volunteering figures (GET /api/v1/public/benevolat) turned into the page's tiles and mission cards. */
export interface VolunteeringStats {
  readonly volontari_attivi: number;
  readonly ore_ultimo_mese: number;
  readonly punti_ritiro: number;
  readonly nuclei_aiutati: number;
  readonly mansioni: readonly { mansione: string; ore_medie: number; turni_aperti: number }[];
}

export interface Figure {
  readonly icon: 'volunteers' | 'calendar' | 'location' | 'families';
  readonly value: string;
  readonly label: string;
}

export interface MissionCard {
  readonly title: string;
  readonly text: string;
  readonly image: string;
  readonly hours: string;
  readonly open: string;
}

const fr = { format: (n: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(n) };

export function figures(s: VolunteeringStats): Figure[] {
  return [
    { icon: 'volunteers', value: fr.format(s.volontari_attivi), label: tVolunteering('vg.active') },
    { icon: 'calendar', value: fr.format(s.ore_ultimo_mese), label: tVolunteering('vg.hours') },
    { icon: 'location', value: fr.format(s.punti_ritiro), label: tVolunteering('vg.points') },
    { icon: 'families', value: fr.format(s.nuclei_aiutati), label: tVolunteering('vg.families') },
  ];
}

const TASKS: Record<string, { text: string; image: string }> = {
  'Collecte alimentaire': { get text() { return tVolunteering('vg.collect'); }, image: 'images/van.jpg' },
  'Tri des produits': { get text() { return tVolunteering('vg.sort'); }, image: 'images/warehouse.jpg' },
  'Aide à la distribution': { get text() { return tVolunteering('vg.distribute'); }, image: 'images/distribution.webp' },
};
// The API names tasks in Italian (seed data); both spellings map to the same card.
TASKS['Logistica e Ritiro Furgone'] = TASKS['Collecte alimentaire'];
TASKS['Smistamento Alimenti'] = TASKS['Tri des produits'];
TASKS['Distribuzione al Banco'] = TASKS['Aide à la distribution'];
TASKS['Accoglienza Beneficiari'] = { get text() { return tVolunteering('vg.welcome'); }, image: 'images/team.webp' };
const OTHER = { get text() { return tVolunteering('vg.other'); }, image: 'images/packing.jpg' };

export function missionCards(s: VolunteeringStats): MissionCard[] {
  return s.mansioni.map((m) => {
    const known = TASKS[m.mansione] ?? OTHER;
    const hours = m.ore_medie ? tVolunteering('vg.avg', { h: m.ore_medie.toLocaleString(locale()) }) : tVolunteering('vg.variable');
    const open = m.turni_aperti === 0 ? tVolunteering('vg.none')
      : tVolunteering(m.turni_aperti > 1 ? 'vg.openN' : 'vg.open1', { n: m.turni_aperti });
    return { title: m.mansione, text: known.text, image: known.image, hours, open };
  });
}
