import type { IconName } from '../../../shared/ui/app-icon/icon-registry';
export const periods = [
  { label: 'Aujourd’hui', days: 1 },
  { label: '7 derniers jours', days: 7 },
];
export const locations = ['Torino Centro', 'Torino Nord'];
// Synthetic activity per site for the two reference periods.
export const activity = [
  { point: locations[0], today: [760, 1520, 180, 54], week: [1420, 4260, 186, 256] },
  { point: locations[1], today: [520, 1040, 140, 42], week: [920, 2760, 100, 172] },
];
export const metrics: readonly { label: string; icon: IconName; unit: string }[] = [
  { label: 'Aliments récupérés', icon: 'food-baskets', unit: ' kg' },
  { label: 'Repas équivalents', icon: 'meals', unit: '' },
  { label: 'Familles soutenues', icon: 'families', unit: '' },
  { label: 'Heures de bénévolat', icon: 'charity', unit: ' h' },
];
export const alerts: readonly {
  name: string;
  point: string;
  icon: IconName;
  qty: string;
  detail: string;
  expiry: boolean;
}[] = [
  {
    name: 'Pommes',
    point: locations[0],
    icon: 'fruits',
    qty: '45 kg',
    detail: 'Seuil : 100 kg',
    expiry: false,
  },
  {
    name: 'Lait UHT',
    point: locations[0],
    icon: 'milk',
    qty: '28 L',
    detail: 'Seuil : 60 L',
    expiry: false,
  },
  {
    name: 'Huile de graines',
    point: locations[1],
    icon: 'food-baskets',
    qty: '12 L',
    detail: 'Seuil : 30 L',
    expiry: false,
  },
  {
    name: 'Épinards frais',
    point: locations[1],
    icon: 'vegetables',
    qty: '12 kg',
    detail: 'Échéance sous 48 h',
    expiry: true,
  },
];
