import type { Destination, NavItem } from '../models/site-navigation.model';
import { labelled } from '../i18n';
import { sitePaths } from './site-paths';

// Labels are dictionary keys (core.i18n.ts › site): they follow the active language.
export const navigation: readonly NavItem[] = [
  labelled('site.home', { path: sitePaths.home }),
  labelled('site.about', { path: sitePaths.about }),
  labelled('site.actions', {
    path: sitePaths.actions,
    children: [labelled('site.impact', { section: 'impact' }), labelled('site.needs', { section: 'needs' })],
  }),
  labelled('site.getInvolved', {
    path: sitePaths.volunteering,
    children: [labelled('site.becomeVolunteer', { path: sitePaths.volunteering }), labelled('site.becomePartner', { dialog: 'partner' })],
  }),
  labelled('site.news', { path: sitePaths.news }),
  labelled('site.contact', { path: sitePaths.contact }),
] as NavItem[];

/** Search matches the label in the active language and these keywords (Italian, French and English). */
export const searchableDestinations: readonly (Destination & { keywords?: string })[] = [
  ...navigation,
  labelled('site.impact', { section: 'impact', keywords: 'pasti cibo spreco risultati repas nourriture gaspillage résultats meals food waste results' }),
  labelled('site.needs', { section: 'needs', keywords: 'raccolta verdure prodotti alimenti collecte légumes produits aliments collection vegetables products' }),
  labelled('site.becomeVolunteer', { path: sitePaths.volunteering, keywords: 'volontariato missione candidatura bénévolat mission candidature volunteering application' }),
  labelled('site.demo', { path: sitePaths.demo, keywords: 'dimostrazione prova ruolo démonstration essayer rôle demonstration try role' }),
  labelled('site.becomePartner', { dialog: 'partner', keywords: 'azienda partnership entreprise partenariat company' }),
  labelled('site.donate', { dialog: 'donate' }),
] as (Destination & { keywords?: string })[];
