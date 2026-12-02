import type { AboutValue } from '../models/about-value.model';

export const aboutValues = [
  {
    title: 'Solidarité',
    detail: 'Être aux côtés de ceux qui en ont le plus besoin.',
    icon: 'charity',
  },
  {
    title: 'Responsabilité',
    detail: 'Agir pour une alimentation plus durable.',
    icon: 'sustainability',
  },
  {
    title: 'Engagement',
    detail: 'Mobiliser citoyens, entreprises et volontaires.',
    icon: 'community',
  },
  { title: 'Impact', detail: 'Mesurer et amplifier notre utilité sociale.', icon: 'environment' },
] as const satisfies readonly AboutValue[];

export const missionGoals = [
  { title: 'Réduire', detail: 'le gaspillage', icon: 'recycling' },
  { title: 'Soutenir', detail: 'les plus vulnérables', icon: 'solidarity' },
  { title: 'Construire', detail: 'une solidarité durable', icon: 'sustainability' },
] as const satisfies readonly AboutValue[];
