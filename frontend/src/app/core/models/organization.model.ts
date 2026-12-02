export type SocialNetwork = 'facebook' | 'instagram' | 'linkedin' | 'youtube';

export interface OrganizationConfig {
  name: string;
  city: string;
  email: string;
  phone: string;
  phoneHref: string;
  social: ReadonlyArray<{ label: string; icon: SocialNetwork; url: string }>;
}
