import { tCore } from '../i18n';

// Demonstration metrics from the supplied reference; labels follow the active language.
export const communityImpact = [
  { icon: 'donation-boxes', value: 12480, suffix: ' kg', get label() { return tCore('impact.food'); } },
  { icon: 'meals', value: 24960, get label() { return tCore('impact.meals'); } },
  { icon: 'volunteers', value: 86, get label() { return tCore('impact.volunteers'); } },
  { icon: 'location', value: 12, get label() { return tCore('impact.points'); } },
] as const;
