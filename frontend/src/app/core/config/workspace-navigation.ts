import type { Role } from '../services/account.service';
import { accountPaths } from './site-paths';
import { coreText, tCore } from '../i18n';

import type { NavIcon } from './nav-icons';

/** Menu icons: PrimeIcons names from nav-icons.ts. */
export type WorkspaceIcon = NavIcon;

export interface WorkspaceLink {
  /** Translated menu text (reads the active language). */
  readonly label: string;
  readonly path: string;
  readonly icon: WorkspaceIcon;
  readonly permission?: string;
  readonly roles: readonly Role[];
  /** Breadcrumb level between the workspace and the page (administrator menu). */
  readonly section?: string;
  /** Menu heading shown above the first link of a group (the section, or a menu-only group). */
  readonly group?: string;
}

type NavKey = keyof typeof coreText.it.nav;
type SectionKey = keyof typeof coreText.it.sections;
type LinkSpec = Omit<WorkspaceLink, 'label' | 'section' | 'group'> & { readonly label: NavKey; readonly section?: SectionKey; readonly group?: SectionKey };

/** A menu link whose label and section are read from the dictionary each time: they follow the language. */
function link({ label, section, group, ...rest }: LinkSpec): WorkspaceLink {
  return {
    ...rest,
    get label() {
      return tCore(`nav.${label}`);
    },
    get section() {
      return section && tCore(`sections.${section}`);
    },
    get group() {
      const key = group ?? section;
      return key && tCore(`sections.${key}`);
    },
  };
}

const everyone: readonly Role[] = ['administrator','coordinator', 'donor', 'volunteer'];

/** Administrator menu, grouped by what the person manages rather than by database table. */
function adminLinks(): WorkspaceLink[] {
  const admin = ['administrator'] as const;
  const area = (key: string) => `${accountPaths.adminArea}/${key}`;
  return [
    link({section: 'steering', label: 'overview', path: accountPaths.admin, permission: 'users.read', icon: 'dashboard', roles: admin}),
    link({section: 'people', label: 'users', path: accountPaths.adminUsers, permission: 'users.read', icon: 'people', roles: admin}),
    link({section: 'people', label: 'donors', path: area('donateurs'), permission: 'admin.data.read', icon: 'donors', roles: admin}),
    link({section: 'people', label: 'volunteers', path: area('benevoles'), permission: 'admin.data.read', icon: 'volunteers', roles: admin}),
    link({section: 'people', label: 'households', path: area('foyers'), permission: 'admin.data.read', icon: 'households', roles: admin}),
    link({section: 'activity', label: 'gifts', path: area('dons'), permission: 'admin.data.read', icon: 'donations', roles: admin}),
    link({section: 'activity', label: 'stocksPoints', path: area('stocks'), permission: 'admin.data.read', icon: 'stock', roles: admin}),
    link({section: 'activity', label: 'distributions', path: area('distributions'), permission: 'admin.data.read', icon: 'distributions', roles: admin}),
    link({section: 'system', label: 'roles', path: accountPaths.adminRoles, permission: 'roles.read', icon: 'roles', roles: admin}),
    link({section: 'system', label: 'audit', path: accountPaths.adminAudit, permission: 'audit.read', icon: 'audit', roles: admin}),
    link({section: 'system', label: 'database', path: accountPaths.adminData, permission: 'admin.data.read', icon: 'database', roles: admin}),
  ];
}

// Navigation only. The API enforces role authorization independently.
export const workspaceLinks: readonly WorkspaceLink[] = [
  link({group: 'overview', label: 'dashboard', path: accountPaths.coordinator, permission: 'donations.read_all', icon: 'dashboard', roles: ['coordinator']}),
  link({group: 'operations', label: 'donations', path: accountPaths.coordinatorDonations, permission: 'donations.read_all', icon: 'donations', roles: ['coordinator']}),
  link({group: 'operations', label: 'stocks', path: accountPaths.coordinatorStocks, permission: 'points.read', icon: 'stock', roles: ['coordinator']}),
  link({group: 'operations', label: 'points', path: accountPaths.coordinatorPoints, permission: 'points.read', icon: 'points', roles: ['coordinator']}),
  link({group: 'operations', label: 'distributions', path: accountPaths.coordinatorDistributions, permission: 'distributions.read', icon: 'distributions', roles: ['coordinator']}),
  link({group: 'operations', label: 'volunteers', path: accountPaths.coordinatorVolunteers, permission: 'volunteers.read', icon: 'volunteers', roles: ['coordinator']}),
  link({group: 'analysis', label: 'reports', path: accountPaths.coordinatorReports, permission: 'reports.read', icon: 'reports', roles: ['coordinator']}),
  link({group: 'analysis', label: 'antiWaste', path: accountPaths.coordinatorAntiWaste, permission: 'waste.read', icon: 'waste', roles: ['coordinator']}),
  link({group: 'messages', label: 'chat', path: accountPaths.coordinatorChat, permission: 'chat.manage', icon: 'chat', roles: ['coordinator']}),
  link({group: 'messages', label: 'aiReview', path: accountPaths.coordinatorAiReview, permission: 'ai.read', icon: 'ai', roles: ['coordinator']}),
  link({group: 'account', label: 'settings', path: accountPaths.coordinatorSettings, permission: 'settings.manage', icon: 'settings', roles: ['coordinator']}),
  link({group: 'account', label: 'recordDonation', permission: 'donations.create', path: accountPaths.donor, icon: 'add', roles: ['coordinator']}),
  link({group: 'overview', label: 'dashboard', path: accountPaths.donorDashboard, icon: 'dashboard', roles: ['donor']}),
  link({group: 'overview', label: 'donate', permission: 'donations.create', path: accountPaths.donor, icon: 'add', roles: ['donor']}),
  link({group: 'overview', label: 'myDonations', path: accountPaths.myDonations, permission: 'donations.read_own', icon: 'donations', roles: ['donor']}),
  link({group: 'overview', label: 'myImpact', path: accountPaths.donorImpact, permission: 'donations.read_own', icon: 'impact', roles: ['donor']}),
  link({group: 'messages', label: 'writeToUs', path: accountPaths.donorChat, permission: 'chat.write', icon: 'chat', roles: ['donor']}),
  link({group: 'overview', label: 'dashboard', permission: 'volunteer.dashboard.read', path: accountPaths.volunteer, icon: 'dashboard', roles: ['volunteer']}),
  link({group: 'overview', label: 'missions', permission: 'missions.read', path: accountPaths.missions, icon: 'missions', roles: ['volunteer']}),
  link({group: 'overview', label: 'bookings', permission: 'volunteer.dashboard.read', path: accountPaths.bookings, icon: 'bookings', roles: ['volunteer']}),
  link({group: 'overview', label: 'myImpact', permission: 'volunteer.dashboard.read', path: accountPaths.impact, icon: 'impact', roles: ['volunteer']}),
  link({group: 'messages', label: 'writeToUs', path: accountPaths.volunteerChat, permission: 'chat.write', icon: 'chat', roles: ['volunteer']}),
  ...adminLinks(),
  link({group: 'account', label: 'profile', permission: 'profile.read', path: accountPaths.profile, icon: 'profile', roles: everyone.filter((r) => r !== 'administrator')}),
  link({label: 'profile', permission: 'profile.read', path: accountPaths.profile, icon: 'profile', roles: ['administrator'], section: 'account'}),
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
