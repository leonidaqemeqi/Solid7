import { tHome } from '../home.i18n';
import type { Metric } from '../models/metric.model';
import type { Step } from '../models/solidarity-step.model';

// Editorial examples transcribed from the supplied reference.
export const heroHighlights = [
  { icon: 'families', value: 5000, prefix: '+', get label() { return tHome('he.beneficiaries'); } },
  { icon: 'partnerships', value: 120, prefix: '+', get label() { return tHome('he.partners'); } },
  { icon: 'food-baskets', value: 3500, prefix: '+', suffix: ' kg', get label() { return tHome('he.saved'); } },
] satisfies readonly Metric[];

export const solidarityPillars = [
  { icon: 'food-collection', get title() { return tHome('pl.t1'); }, get detail() { return tHome('pl.d1'); } },
  { icon: 'recycling', get title() { return tHome('pl.t2'); }, get detail() { return tHome('pl.d2'); } },
  { icon: 'solidarity', get title() { return tHome('pl.t3'); }, get detail() { return tHome('pl.d3'); } },
] satisfies readonly Step[];
