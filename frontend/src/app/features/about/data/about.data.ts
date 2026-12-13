import { tAbout } from '../about.i18n';
import type { AboutValue } from '../models/about-value.model';

export const aboutValues = [
  {
    get title() { return tAbout('vl.t1'); },
    get detail() { return tAbout('vl.d1'); },
    icon: 'charity',
  },
  {
    get title() { return tAbout('vl.t2'); },
    get detail() { return tAbout('vl.d2'); },
    icon: 'sustainability',
  },
  {
    get title() { return tAbout('vl.t3'); },
    get detail() { return tAbout('vl.d3'); },
    icon: 'community',
  },
  { get title() { return tAbout('vl.t4'); }, get detail() { return tAbout('vl.d4'); }, icon: 'environment' },
] as const satisfies readonly AboutValue[];

export const missionGoals = [
  { get title() { return tAbout('gl.t1'); }, get detail() { return tAbout('gl.d1'); }, icon: 'recycling' },
  { get title() { return tAbout('gl.t2'); }, get detail() { return tAbout('gl.d2'); }, icon: 'solidarity' },
  { get title() { return tAbout('gl.t3'); }, get detail() { return tAbout('gl.d3'); }, icon: 'sustainability' },
] as const satisfies readonly AboutValue[];
