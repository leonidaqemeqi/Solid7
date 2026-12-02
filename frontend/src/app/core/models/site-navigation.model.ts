import type { SitePath } from '../config/site-paths';

export type SiteDialog =
  'news' | 'contact' | 'donate' | 'volunteer' | 'partner' | 'privacy' | 'legal' | 'social';
export type SiteSection = 'accueil' | 'mission' | 'impact' | 'besoins' | 'participer';

export type Destination =
  | { label: string; section: SiteSection; dialog?: never; path?: never }
  | { label: string; dialog: SiteDialog; section?: never; path?: never }
  | { label: string; path: SitePath; section?: never; dialog?: never };

export type NavItem = Destination & { children?: readonly Destination[] };
