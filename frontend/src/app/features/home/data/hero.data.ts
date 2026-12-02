import type { Metric } from '../models/metric.model';
import type { Step } from '../models/solidarity-step.model';

// Editorial examples transcribed from the supplied reference.
export const heroHighlights = [
  { icon: 'families', value: 5000, prefix: '+', label: 'Bénéficiaires' },
  { icon: 'partnerships', value: 120, prefix: '+', label: 'Partenaires' },
  { icon: 'food-baskets', value: 3500, prefix: '+', suffix: ' kg', label: 'Aliments sauvés' },
] satisfies readonly Metric[];

export const solidarityPillars = [
  { icon: 'food-collection', title: 'Récupérer', detail: 'les surplus' },
  { icon: 'recycling', title: 'Réduire', detail: 'le gaspillage' },
  { icon: 'solidarity', title: 'Nourrir', detail: 'la solidarité' },
] satisfies readonly Step[];
