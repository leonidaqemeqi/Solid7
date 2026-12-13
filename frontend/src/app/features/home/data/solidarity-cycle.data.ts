import { tHome } from '../home.i18n';
import type { Step } from '../models/solidarity-step.model';

export const solidarityCycle = [
  { icon: 'food-collection', get title() { return tHome('cy.t1'); }, get detail() { return tHome('cy.d1'); } },
  { icon: 'transportation', get title() { return tHome('cy.t2'); }, get detail() { return tHome('cy.d2'); } },
  { icon: 'distribution', get title() { return tHome('cy.t3'); }, get detail() { return tHome('cy.d3'); } },
  { icon: 'sustainability', get title() { return tHome('cy.t4'); }, get detail() { return tHome('cy.d4'); } },
] satisfies readonly Step[];
