import { expect, it } from 'vitest';
import { accountPaths } from './site-paths';
import { linksFor } from './workspace-navigation';

const paths = (role: Parameters<typeof linksFor>[0]) => linksFor(role,['volunteer.dashboard.read','missions.read','donations.create','donations.read_all','donations.read_own','profile.read','points.read','distributions.read','volunteers.read','reports.read','settings.manage']).map((link) => link.path);

it('shows each role only its own workspace links plus the profile', () => {
  expect(paths('coordinator')).toEqual([
    accountPaths.coordinator,
    accountPaths.coordinatorDonations,
    accountPaths.coordinatorStocks,
    accountPaths.coordinatorPoints,
    accountPaths.coordinatorDistributions,
    accountPaths.coordinatorVolunteers,
    accountPaths.coordinatorReports,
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
