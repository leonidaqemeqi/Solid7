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
  | 'settings';

export interface WorkspaceLink {
  readonly label: string;
  readonly path: string;
  readonly icon: WorkspaceIcon;
  readonly permission?: string;
  readonly roles: readonly Role[];
}

const everyone: readonly Role[] = ['administrator','coordinator', 'donor', 'volunteer'];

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
  { label: 'Mon profil', permission: 'profile.read', path: accountPaths.profile, icon: 'contact', roles: everyone },
];

export const spaceLabels: Record<Role, string> = {
  administrator: 'Espace administrateur',
  coordinator: 'Espace coordinateur',
  donor: 'Espace donateur',
  volunteer: 'Espace bénévole',
};

export const linksFor = (role: Role, permissions: readonly string[]) => workspaceLinks.filter((link) => link.roles.includes(role) && (!link.permission || permissions.includes(link.permission)));
