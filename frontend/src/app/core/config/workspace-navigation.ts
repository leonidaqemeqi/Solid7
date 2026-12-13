import type { Role } from '../services/account.service';
import { accountPaths } from './site-paths';
import { coreText, tCore } from '../i18n';

/** Icon names must exist in shared/ui/app-icon/icon-registry.ts. */
export type WorkspaceIcon =
  | 'community'
  | 'donation-boxes'
  | 'food-collection'
  | 'volunteers'
  | 'contact'
  | 'chat'
  | 'charity'
  | 'warehouses'
  | 'location'
  | 'distribution'
  | 'sustainability'
  | 'recycling'
  | 'settings'
  | 'lock'
  | 'families'
  | 'companies';

export interface WorkspaceLink {
  /** Translated menu text (reads the active language). */
  readonly label: string;
  readonly path: string;
  readonly icon: WorkspaceIcon;
  readonly permission?: string;
  readonly roles: readonly Role[];
  /** Heading shown above the first link of a group (administrator menu). */
  readonly section?: string;
}

type NavKey = keyof typeof coreText.it.nav;
type SectionKey = keyof typeof coreText.it.sections;
type LinkSpec = Omit<WorkspaceLink, 'label' | 'section'> & { readonly label: NavKey; readonly section?: SectionKey };

/** A menu link whose label and section are read from the dictionary each time: they follow the language. */
function link({ label, section, ...rest }: LinkSpec): WorkspaceLink {
  return {
    ...rest,
    get label() {
      return tCore(`nav.${label}`);
    },
    get section() {
      return section && tCore(`sections.${section}`);
    },
  };
}

const everyone: readonly Role[] = ['administrator','coordinator', 'donor', 'volunteer'];

/** Administrator menu, grouped by what the person manages rather than by database table. */
function adminLinks(): WorkspaceLink[] {
  const admin = ['administrator'] as const;
  const area = (key: string) => `${accountPaths.adminArea}/${key}`;
  return [
    link({section: 'steering', label: 'overview', path: accountPaths.admin, permission: 'users.read', icon: 'community', roles: admin}),
    link({section: 'people', label: 'users', path: accountPaths.adminUsers, permission: 'users.read', icon: 'contact', roles: admin}),
    link({section: 'people', label: 'donors', path: area('donateurs'), permission: 'admin.data.read', icon: 'companies', roles: admin}),
    link({section: 'people', label: 'volunteers', path: area('benevoles'), permission: 'admin.data.read', icon: 'volunteers', roles: admin}),
    link({section: 'people', label: 'households', path: area('foyers'), permission: 'admin.data.read', icon: 'families', roles: admin}),
    link({section: 'activity', label: 'gifts', path: area('dons'), permission: 'admin.data.read', icon: 'donation-boxes', roles: admin}),
    link({section: 'activity', label: 'stocksPoints', path: area('stocks'), permission: 'admin.data.read', icon: 'warehouses', roles: admin}),
    link({section: 'activity', label: 'distributions', path: area('distributions'), permission: 'admin.data.read', icon: 'distribution', roles: admin}),
    link({section: 'system', label: 'roles', path: accountPaths.adminRoles, permission: 'roles.read', icon: 'lock', roles: admin}),
    link({section: 'system', label: 'audit', path: accountPaths.adminAudit, permission: 'audit.read', icon: 'sustainability', roles: admin}),
    link({section: 'system', label: 'database', path: accountPaths.adminData, permission: 'admin.data.read', icon: 'settings', roles: admin}),
  ];
}

// Navigation only. The API enforces role authorization independently.
export const workspaceLinks: readonly WorkspaceLink[] = [
  link({label: 'dashboard', path: accountPaths.coordinator, permission: 'donations.read_all', icon: 'community', roles: ['coordinator']}),
  link({label: 'donations', path: accountPaths.coordinatorDonations, permission: 'donations.read_all', icon: 'donation-boxes', roles: ['coordinator']}),
  link({label: 'stocks', path: accountPaths.coordinatorStocks, permission: 'points.read', icon: 'warehouses', roles: ['coordinator']}),
  link({label: 'points', path: accountPaths.coordinatorPoints, permission: 'points.read', icon: 'location', roles: ['coordinator']}),
  link({label: 'distributions', path: accountPaths.coordinatorDistributions, permission: 'distributions.read', icon: 'distribution', roles: ['coordinator']}),
  link({label: 'volunteers', path: accountPaths.coordinatorVolunteers, permission: 'volunteers.read', icon: 'volunteers', roles: ['coordinator']}),
  link({label: 'reports', path: accountPaths.coordinatorReports, permission: 'reports.read', icon: 'sustainability', roles: ['coordinator']}),
  link({label: 'antiWaste', path: accountPaths.coordinatorAntiWaste, permission: 'waste.read', icon: 'recycling', roles: ['coordinator']}),
  link({label: 'chat', path: accountPaths.coordinatorChat, permission: 'chat.manage', icon: 'chat', roles: ['coordinator']}),
  link({label: 'aiReview', path: accountPaths.coordinatorAiReview, permission: 'ai.read', icon: 'contact', roles: ['coordinator']}),
  link({label: 'settings', path: accountPaths.coordinatorSettings, permission: 'settings.manage', icon: 'settings', roles: ['coordinator']}),
  link({label: 'recordDonation', permission: 'donations.create', path: accountPaths.donor, icon: 'food-collection', roles: ['coordinator']}),
  link({label: 'dashboard', path: accountPaths.donorDashboard, icon: 'community', roles: ['donor']}),
  link({label: 'donate', permission: 'donations.create', path: accountPaths.donor, icon: 'food-collection', roles: ['donor']}),
  link({label: 'myDonations', path: accountPaths.myDonations, permission: 'donations.read_own', icon: 'donation-boxes', roles: ['donor']}),
  link({label: 'myImpact', path: accountPaths.donorImpact, permission: 'donations.read_own', icon: 'charity', roles: ['donor']}),
  link({label: 'writeToUs', path: accountPaths.donorChat, permission: 'chat.write', icon: 'chat', roles: ['donor']}),
  link({label: 'dashboard', permission: 'volunteer.dashboard.read', path: accountPaths.volunteer, icon: 'volunteers', roles: ['volunteer']}),
  link({label: 'missions', permission: 'missions.read', path: accountPaths.missions, icon: 'food-collection', roles: ['volunteer']}),
  link({label: 'bookings', permission: 'volunteer.dashboard.read', path: accountPaths.bookings, icon: 'donation-boxes', roles: ['volunteer']}),
  link({label: 'myImpact', permission: 'volunteer.dashboard.read', path: accountPaths.impact, icon: 'community', roles: ['volunteer']}),
  link({label: 'writeToUs', path: accountPaths.volunteerChat, permission: 'chat.write', icon: 'chat', roles: ['volunteer']}),
  ...adminLinks(),
  link({label: 'profile', permission: 'profile.read', path: accountPaths.profile, icon: 'contact', roles: everyone.filter((r) => r !== 'administrator')}),
  link({label: 'profile', permission: 'profile.read', path: accountPaths.profile, icon: 'contact', roles: ['administrator'], section: 'account'}),
];

/** Labels that follow the language: each property is read from the dictionary when it is displayed. */
function byRole(key: (role: Role) => string): Record<Role, string> {
  const roles: Role[] = ['administrator', 'coordinator', 'donor', 'volunteer'];
  return Object.defineProperties({}, Object.fromEntries(roles.map((r) => [r, { get: () => key(r), enumerable: true }]))) as Record<Role, string>;
}

export const spaceLabels = byRole((r) => tCore(`spaces.${r}`));

export const linksFor = (role: Role, permissions: readonly string[]) => workspaceLinks.filter((link) => link.roles.includes(role) && (!link.permission || permissions.includes(link.permission)));

/** Name of each role's workspace, first crumb of every breadcrumb. */
export const workspaceNames = byRole((r) => (r === 'administrator' ? tCore('spaces.backOffice') : tCore(`spaces.${r}`)));

export interface Crumb {
  readonly label: string;
  /** Absent for the current page and for menu sections. */
  readonly url?: string;
}

/**
 * Breadcrumb of a workspace page: workspace › menu section (when the menu has one) › page,
 * found from the menu link that matches the address best. `extra` adds deeper levels (a donation, a table…).
 */
export function crumbsFor(path: string, role: Role, links: readonly WorkspaceLink[], extra: readonly Crumb[] = []): Crumb[] {
  const clean = path.split(/[?#]/)[0].replace(/\/$/, '') || '/';
  const home = links[0]?.path;
  const link = [...links]
    .filter((l) => clean === l.path || clean.startsWith(l.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0];
  const crumbs: Crumb[] = [{ label: workspaceNames[role], url: home && home !== clean ? home : undefined }];
  if (link && link.path !== home) {
    if (link.section) crumbs.push({ label: link.section });
    crumbs.push({ label: link.label, url: extra.length || clean !== link.path ? link.path : undefined });
  }
  return [...crumbs, ...extra];
}
