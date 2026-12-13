import { tActions } from '../actions.i18n';
import type { IconName } from '../../../shared/ui/app-icon/icon-registry';
export interface SolidarityAction {
  category: string;
  readonly categoryLabel: string;
  icon: IconName;
  title: string;
  image: string;
  summary: string;
  detail: string;
}
export const actions: readonly SolidarityAction[] = [
  {
    category: 'Collecte',
    get categoryLabel() { return tActions('ct.collect'); },
    icon: 'transportation',
    get title() { return tActions('ac1.title'); },
    image: 'produce-card.webp',
    get summary() { return tActions('ac1.summary'); },
    get detail() { return tActions('ac1.detail'); },
  },
  {
    category: 'Valorisation',
    get categoryLabel() { return tActions('ct.value'); },
    icon: 'recycling',
    get title() { return tActions('ac2.title'); },
    image: 'warehouse.jpg',
    get summary() { return tActions('ac2.summary'); },
    get detail() { return tActions('ac2.detail'); },
  },
  {
    category: 'Distribution',
    get categoryLabel() { return tActions('ct.distribution'); },
    icon: 'distribution',
    get title() { return tActions('ac3.title'); },
    image: 'distribution.webp',
    get summary() { return tActions('ac3.summary'); },
    get detail() { return tActions('ac3.detail'); },
  },
  {
    category: 'Sensibilisation',
    get categoryLabel() { return tActions('ct.awareness'); },
    icon: 'community',
    get title() { return tActions('ac4.title'); },
    image: 'workshop.jpg',
    get summary() { return tActions('ac4.summary'); },
    get detail() { return tActions('ac4.detail'); },
  },
  {
    category: 'Bénévolat',
    get categoryLabel() { return tActions('ct.volunteering'); },
    icon: 'volunteers',
    get title() { return tActions('ac5.title'); },
    image: 'sunset-hero.webp',
    get summary() { return tActions('ac5.summary'); },
    get detail() { return tActions('ac5.detail'); },
  },
  {
    category: 'Impact',
    get categoryLabel() { return tActions('ct.impact'); },
    icon: 'sustainability',
    get title() { return tActions('ac6.title'); },
    image: 'seedling.jpg',
    get summary() { return tActions('ac6.summary'); },
    get detail() { return tActions('ac6.detail'); },
  },
];
export const processSteps = [
  { icon: 'transportation', get title() { return tActions('ps.t1'); }, get text() { return tActions('ps.x1'); } },
  { icon: 'search', get title() { return tActions('ps.t2'); }, get text() { return tActions('ps.x2'); } },
  { icon: 'donation-boxes', get title() { return tActions('ps.t3'); }, get text() { return tActions('ps.x3'); } },
  { icon: 'community', get title() { return tActions('ps.t4'); }, get text() { return tActions('ps.x4'); } },
  { icon: 'sustainability', get title() { return tActions('ps.t5'); }, get text() { return tActions('ps.x5'); } },
] satisfies { icon: IconName; title: string; text: string }[];
