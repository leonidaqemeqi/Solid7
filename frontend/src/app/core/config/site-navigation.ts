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
      { label: 'Nos besoins actuels', section: 'needs' },
    ],
  },
  {
    label: 'S’impliquer',
    path: sitePaths.volunteering,
    children: [
      { label: 'Devenir volontaire', path: sitePaths.volunteering },
      { label: 'Devenir partenaire', dialog: 'partner' },
    ],
  },
  { label: 'Actualités', path: sitePaths.news },
  { label: 'Contact', path: sitePaths.contact },
];

export const searchableDestinations: readonly (Destination & { keywords?: string })[] = [
  ...navigation,
  { label: 'Notre impact', section: 'impact', keywords: 'repas nourriture gaspillage résultats' },
  {
    label: 'Nos besoins actuels',
    section: 'needs',
    keywords: 'collecte légumes produits aliments',
  },
  { label: 'Devenir volontaire', path: sitePaths.volunteering, keywords: 'bénévolat mission candidature' },
  { label: 'Espace démo', path: sitePaths.demo, keywords: 'démonstration essayer rôle' },
  { label: 'Devenir partenaire', dialog: 'partner', keywords: 'entreprise partenariat' },
  { label: 'Faire un don', dialog: 'donate' },
];
