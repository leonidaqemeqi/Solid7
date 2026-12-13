import { expect, it, afterEach, beforeEach } from 'vitest';
import { activeLang } from '../i18n';
import { accountPaths } from './site-paths';
import { linksFor } from './workspace-navigation';

const paths = (role: Parameters<typeof linksFor>[0]) => linksFor(role,['volunteer.dashboard.read','missions.read','donations.create','donations.read_all','donations.read_own','profile.read','points.read','distributions.read','volunteers.read','reports.read','waste.read','settings.manage']).map((link) => link.path);

it('shows each role only its own workspace links plus the profile', () => {
  expect(paths('coordinator')).toEqual([
    accountPaths.coordinator,
    accountPaths.coordinatorDonations,
    accountPaths.coordinatorStocks,
    accountPaths.coordinatorPoints,
    accountPaths.coordinatorDistributions,
    accountPaths.coordinatorVolunteers,
    accountPaths.coordinatorReports,
    accountPaths.coordinatorAntiWaste,
    accountPaths.coordinatorSettings,
    accountPaths.donor,
    accountPaths.profile,
  ]);
  expect(paths('donor')).toEqual([accountPaths.donorDashboard, accountPaths.donor, accountPaths.myDonations, accountPaths.donorImpact, accountPaths.profile]);
  expect(paths('volunteer')).toEqual([accountPaths.volunteer, accountPaths.missions, accountPaths.bookings, accountPaths.impact, accountPaths.profile]);
});

it('never offers coordinator pages to donors or volunteers', () => {
  for (const role of ['donor', 'volunteer'] as const) {
    expect(paths(role)).not.toContain(accountPaths.coordinator);
    expect(paths(role)).not.toContain(accountPaths.coordinatorDonations);
    expect(paths(role)).not.toContain(accountPaths.coordinatorStocks);
    expect(paths(role)).not.toContain(accountPaths.coordinatorPoints);
    expect(paths(role)).not.toContain(accountPaths.coordinatorDistributions);
    expect(paths(role)).not.toContain(accountPaths.coordinatorVolunteers);
    expect(paths(role)).not.toContain(accountPaths.coordinatorReports);
    expect(paths(role)).not.toContain(accountPaths.coordinatorSettings);
  }
});

it('groups the administrator menu into sections, with the profile last', () => {
  const links = linksFor('administrator', ['users.read', 'roles.read', 'audit.read', 'admin.data.read', 'profile.read']);
  const sections = [...new Set(links.map((l) => l.section))];
  expect(sections).toEqual(['Pilotage', 'Personnes', 'Activité', 'Système', 'Mon compte']);
  expect(links.filter((l) => l.path === accountPaths.profile)).toHaveLength(1);
  expect(linksFor('donor', ['profile.read']).every((l) => !l.section)).toBe(true);
});

it('builds the breadcrumb from the menu', async () => {
  const { crumbsFor } = await import('./workspace-navigation');
  const admin = linksFor('administrator', ['users.read', 'roles.read', 'audit.read', 'admin.data.read', 'profile.read']);
  expect(crumbsFor('/admin/gestion/dons?vue=donazioni', 'administrator', admin)).toEqual([
    { label: 'Back-office', url: accountPaths.admin }, { label: 'Activité' }, { label: 'Dons', url: undefined },
  ]);
  expect(crumbsFor('/admin/data/turni', 'administrator', admin)).toEqual([
    { label: 'Back-office', url: accountPaths.admin }, { label: 'Système' }, { label: 'Base de données', url: accountPaths.adminData },
  ]);
  expect(crumbsFor(accountPaths.admin, 'administrator', admin)).toEqual([{ label: 'Back-office', url: undefined }]);
  const coordinator = linksFor('coordinator', ['donations.read_all', 'points.read', 'profile.read']);
  expect(crumbsFor(accountPaths.coordinatorPoints, 'coordinator', coordinator, [{ label: 'Lingotto' }])).toEqual([
    { label: 'Espace coordinateur', url: accountPaths.coordinator }, { label: 'Points de retrait', url: accountPaths.coordinatorPoints },
    { label: 'Lingotto' },
  ]);
});

// The assertions above were written in French; the platform's main language is Italian.
beforeEach(() => activeLang.set('fr'));
afterEach(() => activeLang.set('it'));

it('names the menu in the active language', () => {
  activeLang.set('it');
  expect(linksFor('coordinator', ['waste.read']).map((l) => l.label)).toContain('Anti-spreco');
  activeLang.set('en');
  expect(linksFor('coordinator', ['waste.read']).map((l) => l.label)).toContain('Anti-waste');
});
