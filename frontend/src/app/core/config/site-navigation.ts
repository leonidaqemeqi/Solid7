import type { Destination, NavItem } from '../models/site-navigation.model';
import { sitePaths } from './site-paths';

export const navigation: readonly NavItem[] = [
  { label: 'Accueil', path: sitePaths.home },
  { label: 'À propos', path: sitePaths.about },
  {
    label: 'Nos actions',
    path: sitePaths.actions,
    children: [
      { label: 'Notre impact', section: 'impact' },
      { label: 'Nos besoins actuels', section: 'besoins' },
    ],
  },
  {
    label: 'S’impliquer',
    section: 'participer',
    children: [
      { label: 'Devenir volontaire', dialog: 'volunteer' },
      { label: 'Devenir partenaire', dialog: 'partner' },
    ],
  },
  { label: 'Actualités', dialog: 'news' },
  { label: 'Contact', dialog: 'contact' },
];

export const searchableDestinations: readonly (Destination & { keywords?: string })[] = [
  ...navigation,
  { label: 'Notre impact', section: 'impact', keywords: 'repas nourriture gaspillage résultats' },
  {
    label: 'Nos besoins actuels',
    section: 'besoins',
    keywords: 'collecte légumes produits aliments',
  },
  { label: 'Devenir volontaire', dialog: 'volunteer', keywords: 'bénévolat mission candidature' },
  { label: 'Devenir partenaire', dialog: 'partner', keywords: 'entreprise partenariat' },
  { label: 'Faire un don', dialog: 'donate' },
];
