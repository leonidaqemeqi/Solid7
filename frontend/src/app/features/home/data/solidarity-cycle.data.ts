import type { Step } from '../models/solidarity-step.model';

export const solidarityCycle = [
  { icon: 'food-collection', title: 'Collecte', detail: 'des surplus' },
  { icon: 'transportation', title: 'Transport', detail: 'sécurisé' },
  { icon: 'distribution', title: 'Distribution', detail: 'aux bénéficiaires' },
  { icon: 'sustainability', title: 'Impact', detail: 'positif' },
] satisfies readonly Step[];
