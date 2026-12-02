export interface CommunityEvent {
  title: string;
  date: string;
  dateLabel: string;
  hours: string;
  venue: string;
  summary: string;
  image: string;
}

export const communityEvents: readonly CommunityEvent[] = [
  {
    title: 'Grande collecte alimentaire',
    date: '2025-01-18',
    dateLabel: '18 janv. 2025',
    hours: '09:00 – 17:00',
    venue: 'Supermarché Solidaire, Torino',
    summary: 'Collecte de denrées essentielles auprès de nos partenaires commerçants.',
    image: 'packing-hero.webp',
  },
  {
    title: 'Journée de distribution solidaire',
    date: '2025-01-25',
    dateLabel: '25 janv. 2025',
    hours: '10:00 – 16:00',
    venue: 'Centre Social San Salvario',
    summary: 'Distribution de paniers alimentaires aux familles en situation de précarité.',
    image: 'distribution.webp',
  },
  {
    title: 'Atelier : Cuisine anti-gaspillage',
    date: '2025-02-01',
    dateLabel: '1 fév. 2025',
    hours: '14:00 – 16:00',
    venue: 'Maison de la Solidarité',
    summary: 'Des idées simples et savoureuses pour cuisiner les surplus alimentaires.',
    image: 'workshop.jpg',
  },
];
