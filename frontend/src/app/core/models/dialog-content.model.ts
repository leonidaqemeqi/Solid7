import type { SiteSection } from './site-navigation.model';

export interface DialogLink {
  label: string;
  href?: string;
  section?: SiteSection;
}

export interface DialogContent {
  title: string;
  text: string;
  links?: readonly DialogLink[];
  video?: { source: string; poster: string; captions: string };
}
