import type { Role } from '../services/account.service';
import { accountPaths } from './site-paths';

/** Icon names must exist in shared/ui/app-icon/icon-registry.ts. */
export type WorkspaceIcon =
  | 'community'
  | 'donation-boxes'
  | 'food-collection'
  | 'volunteers'
  | 'contact'
  | 'charity'
  | 'warehouses'
  | 'location'
  | 'distribution'
  | 'sustainability'
  | 'settings'
  | 'lock'
  | 'families'
  | 'companies';

export interface WorkspaceLink {
  readonly label: string;
  readonly path: string;
  readonly icon: WorkspaceIcon;
  readonly permission?: string;
  readonly roles: readonly Role[];
  /** Heading shown above the first link of a group (administrator menu). */
  readonly section?: string;
}

const everyone: readonly Role[] = ['administrator','coordinator', 'donor', 'volunteer'];

/** Administrator menu, grouped by what the person manages rather than by database table. */
function adminLinks(): WorkspaceLink[] {
  const admin = ['administrator'] as const;
  const area = (key: string) => `${accountPaths.adminArea}/${key}`;
  return [
    { section: 'Pilotage', label: 'Vue d’ensemble', path: accountPaths.admin, permission: 'users.read', icon: 'community', roles: admin },
    { section: 'Personnes', label: 'Utilisateurs', path: accountPaths.adminUsers, permission: 'users.read', icon: 'contact', roles: admin },
    { section: 'Personnes', label: 'Donateurs', path: area('donateurs'), permission: 'admin.data.read', icon: 'companies', roles: admin },
    { section: 'Personnes', label: 'Bénévoles', path: area('benevoles'), permission: 'admin.data.read', icon: 'volunteers', roles: admin },
    { section: 'Personnes', label: 'Foyers aidés', path: area('foyers'), permission: 'admin.data.read', icon: 'families', roles: admin },
    { section: 'Activité', label: 'Dons', path: area('dons'), permission: 'admin.data.read', icon: 'donation-boxes', roles: admin },
    { section: 'Activité', label: 'Stocks et points', path: area('stocks'), permission: 'admin.data.read', icon: 'warehouses', roles: admin },
    { section: 'Activité', label: 'Distributions', path: area('distributions'), permission: 'admin.data.read', icon: 'distribution', roles: admin },
    { section: 'Système', label: 'Rôles et permissions', path: accountPaths.adminRoles, permission: 'roles.read', icon: 'lock', roles: admin },
    { section: 'Système', label: 'Journal d’audit', path: accountPaths.adminAudit, permission: 'audit.read', icon: 'sustainability', roles: admin },
    { section: 'Système', label: 'Base de données', path: accountPaths.adminData, permission: 'admin.data.read', icon: 'settings', roles: admin },
  ];
}

// Navigation only. The API enforces role authorization independently.
export const workspaceLinks: readonly WorkspaceLink[] = [
  { label: 'Tableau de bord', path: accountPaths.coordinator, permission: 'donations.read_all', icon: 'community', roles: ['coordinator'] },
  { label: 'Dons et collectes', path: accountPaths.coordinatorDonations, permission: 'donations.read_all', icon: 'donation-boxes', roles: ['coordinator'] },
  { label: 'Stocks et péremptions', path: accountPaths.coordinatorStocks, permission: 'points.read', icon: 'warehouses', roles: ['coordinator'] },
  { label: 'Points de retrait', path: accountPaths.coordinatorPoints, permission: 'points.read', icon: 'location', roles: ['coordinator'] },
  { label: 'Distributions', path: accountPaths.coordinatorDistributions, permission: 'distributions.read', icon: 'distribution', roles: ['coordinator'] },
  { label: 'Bénévoles', path: accountPaths.coordinatorVolunteers, permission: 'volunteers.read', icon: 'volunteers', roles: ['coordinator'] },
  { label: 'Rapport et impact', path: accountPaths.coordinatorReports, permission: 'reports.read', icon: 'sustainability', roles: ['coordinator'] },
  { label: 'Paramètres', path: accountPaths.coordinatorSettings, permission: 'settings.manage', icon: 'settings', roles: ['coordinator'] },
  { label: 'Enregistrer un don', permission: 'donations.create', path: accountPaths.donor, icon: 'food-collection', roles: ['coordinator'] },
  { label: 'Tableau de bord', path: accountPaths.donorDashboard, icon: 'community', roles: ['donor'] },
  { label: 'Faire un don', permission: 'donations.create', path: accountPaths.donor, icon: 'food-collection', roles: ['donor'] },
  { label: 'Mes dons', path: accountPaths.myDonations, permission: 'donations.read_own', icon: 'donation-boxes', roles: ['donor'] },
  { label: 'Mon impact', path: accountPaths.donorImpact, permission: 'donations.read_own', icon: 'charity', roles: ['donor'] },
  { label: 'Tableau de bord', permission: 'volunteer.dashboard.read', path: accountPaths.volunteer, icon: 'volunteers', roles: ['volunteer'] },
  { label: 'Missions disponibles', permission: 'missions.read', path: accountPaths.missions, icon: 'food-collection', roles: ['volunteer'] },
  { label: 'Mes réservations', permission: 'volunteer.dashboard.read', path: accountPaths.bookings, icon: 'donation-boxes', roles: ['volunteer'] },
  { label: 'Mon impact', permission: 'volunteer.dashboard.read', path: accountPaths.impact, icon: 'community', roles: ['volunteer'] },
  ...adminLinks(),
  { label: 'Mon profil', permission: 'profile.read', path: accountPaths.profile, icon: 'contact', roles: everyone.filter((r) => r !== 'administrator') },
  { label: 'Mon profil', permission: 'profile.read', path: accountPaths.profile, icon: 'contact', roles: ['administrator'], section: 'Mon compte' },
];

export const spaceLabels: Record<Role, string> = {
  administrator: 'Espace administrateur',
  coordinator: 'Espace coordinateur',
  donor: 'Espace donateur',
  volunteer: 'Espace bénévole',
};

export const linksFor = (role: Role, permissions: readonly string[]) => workspaceLinks.filter((link) => link.roles.includes(role) && (!link.permission || permissions.includes(link.permission)));

/** Name of each role's workspace, first crumb of every breadcrumb. */
export const workspaceNames: Record<Role, string> = {
  administrator: 'Back-office',
  coordinator: 'Espace coordinateur',
  donor: 'Espace donateur',
  volunteer: 'Espace bénévole',
};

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
