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

const fr = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function figures(s: VolunteeringStats): Figure[] {
  return [
    { icon: 'volunteers', value: fr.format(s.volontari_attivi), label: 'Volontaires actifs (90 jours)' },
    { icon: 'calendar', value: fr.format(s.ore_ultimo_mese), label: 'Heures vérifiées ce mois-ci' },
    { icon: 'location', value: fr.format(s.punti_ritiro), label: 'Points de retrait' },
    { icon: 'families', value: fr.format(s.nuclei_aiutati), label: 'Foyers aidés' },
  ];
}

const TASKS: Record<string, { text: string; image: string }> = {
  'Collecte alimentaire': { text: 'Récupérer les surplus auprès de nos partenaires commerçants.', image: 'images/van.jpg' },
  'Tri des produits': { text: 'Contrôler, trier et ranger les denrées en toute sécurité.', image: 'images/warehouse.jpg' },
  'Aide à la distribution': { text: 'Remettre les colis aux familles et les accueillir avec le sourire.', image: 'images/distribution.webp' },
};
const OTHER = { text: 'Une mission utile au réseau solidaire de Torino.', image: 'images/packing.jpg' };

export function missionCards(s: VolunteeringStats): MissionCard[] {
  return s.mansioni.map((m) => {
    const known = TASKS[m.mansione] ?? OTHER;
    const hours = m.ore_medie ? `${m.ore_medie.toLocaleString('fr-FR')} h en moyenne` : 'Durée variable';
    const open = m.turni_aperti === 0 ? 'Aucun créneau libre cette quinzaine'
      : `${m.turni_aperti} créneau${m.turni_aperti > 1 ? 'x' : ''} libre${m.turni_aperti > 1 ? 's' : ''} sous 14 jours`;
    return { title: m.mansione, ...known, hours, open };
  });
}
