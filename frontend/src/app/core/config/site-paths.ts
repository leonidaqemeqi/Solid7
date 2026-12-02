export const siteRoutePaths = { home: '', about: 'a-propos', actions: 'nos-actions' } as const;

export const sitePaths = {
  home: '/',
  actions: `/${siteRoutePaths.actions}`,
  about: `/${siteRoutePaths.about}`,
} as const;

export type SitePath = (typeof sitePaths)[keyof typeof sitePaths];
