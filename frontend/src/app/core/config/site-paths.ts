export const siteRoutePaths = { home: '', about: 'about', actions: 'actions' } as const;

export const sitePaths = {
  home: '/',
  actions: `/${siteRoutePaths.actions}`,
  about: `/${siteRoutePaths.about}`,
} as const;

export type SitePath = (typeof sitePaths)[keyof typeof sitePaths];

export const accountRoutePaths = {
  login: 'login',
  register: 'register',
  coordinator: 'coordinator',
  coordinatorDonations: 'coordinator/donations',
  coordinatorStocks: 'coordinator/stocks',
  coordinatorPoints: 'coordinator/points',
  coordinatorDistributions: 'coordinator/distributions',
  coordinatorVolunteers: 'coordinator/volunteers',
  coordinatorReports: 'coordinator/reports',
  coordinatorSettings: 'coordinator/settings',
  myDonations: 'donor/donations',
  donationJourney: 'donor/donations/:id',
  donorImpact: 'donor/impact',
  donorDashboard: 'donor',
  donor: 'donate',
  volunteer: 'volunteer',
  missions: 'volunteer/missions',
  bookings: 'volunteer/bookings',
  impact: 'volunteer/impact',
  profile: 'profile',
} as const;

export const accountPaths = {
  login: `/${accountRoutePaths.login}`,
  register: `/${accountRoutePaths.register}`,
  coordinator: `/${accountRoutePaths.coordinator}`,
  coordinatorDonations: `/${accountRoutePaths.coordinatorDonations}`,
  coordinatorStocks: `/${accountRoutePaths.coordinatorStocks}`,
  coordinatorPoints: `/${accountRoutePaths.coordinatorPoints}`,
  coordinatorDistributions: `/${accountRoutePaths.coordinatorDistributions}`,
  coordinatorVolunteers: `/${accountRoutePaths.coordinatorVolunteers}`,
  coordinatorReports: `/${accountRoutePaths.coordinatorReports}`,
  coordinatorSettings: `/${accountRoutePaths.coordinatorSettings}`,
  myDonations: `/${accountRoutePaths.myDonations}`,
  donorImpact: `/${accountRoutePaths.donorImpact}`,
  donorDashboard: `/${accountRoutePaths.donorDashboard}`,
  donor: `/${accountRoutePaths.donor}`,
  volunteer: `/${accountRoutePaths.volunteer}`,
  missions: `/${accountRoutePaths.missions}`,
  bookings: `/${accountRoutePaths.bookings}`,
  impact: `/${accountRoutePaths.impact}`,
  profile: `/${accountRoutePaths.profile}`,
} as const;
