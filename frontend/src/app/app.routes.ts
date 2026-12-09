import type { Routes } from '@angular/router';
import { accountRoutePaths, siteRoutePaths } from './core/config/site-paths';
import { roleGuard } from './core/services/account.service';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { WorkspaceLayoutComponent } from './layouts/workspace-layout/workspace-layout.component';

const accountPage = () =>
  import('./features/account/account-page/account-page.component').then(
    (m) => m.AccountPageComponent,
  );
export const routes: Routes = [
  {
    // Authenticated workspace shared by every role. Each child restricts its own roles, and the
    // API enforces authorization independently of this navigation.
    path: '',
    component: WorkspaceLayoutComponent,
    // The bare domain always belongs to the public homepage, including for signed-in users.
    canMatch: [(_route, segments) => segments.length > 0],
    canActivate: [roleGuard('administrator', 'coordinator', 'donor', 'volunteer')],
    children: [
      {
        path: accountRoutePaths.coordinator,
        pathMatch: 'full',
        canActivate: [roleGuard('coordinator')],
        title: 'Tableau de bord | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: accountRoutePaths.coordinatorDonations,
        canActivate: [roleGuard('coordinator')],
        title: 'Dons et collectes | Buby Solidale',
        loadComponent: () =>
          import('./features/donations/coordinator-donations/coordinator-donations.component').then(
            (m) => m.CoordinatorDonationsComponent,
          ),
      },
      {
        path: accountRoutePaths.coordinatorStocks,
        canActivate: [roleGuard('coordinator')],
        title: 'Stocks et péremptions | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/stocks/stocks.component').then((m) => m.StocksComponent),
      },
      {
        path: accountRoutePaths.coordinatorPoints,
        canActivate: [roleGuard('coordinator')],
        title: 'Points de retrait | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/points/points.component').then((m) => m.PointsComponent),
      },
      {
        path: accountRoutePaths.coordinatorDistributions,
        canActivate: [roleGuard('coordinator')],
        title: 'Distributions | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/distributions/distributions.component').then((m) => m.DistributionsComponent),
      },
      {
        path: accountRoutePaths.coordinatorVolunteers,
        canActivate: [roleGuard('coordinator')],
        title: 'Bénévoles | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/volunteers/volunteers.component').then((m) => m.VolunteersComponent),
      },
      {
        path: accountRoutePaths.coordinatorReports,
        canActivate: [roleGuard('coordinator')],
        title: 'Rapport et impact | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: accountRoutePaths.coordinatorSettings,
        canActivate: [roleGuard('coordinator')],
        title: 'Paramètres | Buby Solidale',
        loadComponent: () =>
          import('./features/coordinator/pages/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: accountRoutePaths.myDonations,
        canActivate: [roleGuard('donor')],
        title: 'Mes dons | Buby Solidale',
        loadComponent: () => import('./features/donor/pages/my-donations/my-donations.component').then(m=>m.MyDonationsComponent),
      },
      {
        path: accountRoutePaths.donationJourney,
        canActivate: [roleGuard('donor')],
        title: 'Suivi de mon don | Buby Solidale',
        loadComponent: () =>
          import('./features/donor/pages/donation-journey/donation-journey.component').then((m) => m.DonationJourneyComponent),
      },
      {
        path: accountRoutePaths.donorImpact,
        canActivate: [roleGuard('donor')],
        title: 'Mon impact | Buby Solidale',
        loadComponent: () => import('./features/donor/pages/impact/impact.component').then(m=>m.DonorImpactComponent),
      },
      {
        path: accountRoutePaths.donorDashboard,
        canActivate: [roleGuard('donor')],
        title: 'Espace donateur | Buby Solidale',
        loadComponent: () => import('./features/donor/pages/dashboard/dashboard.component').then(m=>m.DonorDashboardComponent),
      },
      {
        path: accountRoutePaths.donor,
        canActivate: [roleGuard('donor', 'coordinator')],
        title: 'Faire un don | Buby Solidale',
        loadComponent: () =>
          import('./features/donations/donation-page/donation-page.component').then(
            (m) => m.DonationPageComponent,
          ),
      },
      {
        path: accountRoutePaths.impact,
        canActivate: [roleGuard('volunteer')],
        title: 'Mon impact | Buby Solidale',
        loadComponent: () => import('./features/volunteer/pages/impact/impact.component').then(m=>m.ImpactComponent),
      },
      {
        path: accountRoutePaths.bookings,
        canActivate: [roleGuard('volunteer')],
        title: 'Mes réservations | Buby Solidale',
        loadComponent: () => import('./features/volunteer/pages/bookings/bookings.component').then(m=>m.BookingsComponent),
      },
      {
        path: accountRoutePaths.missions,
        canActivate: [roleGuard('volunteer')],
        title: 'Missions disponibles | Buby Solidale',
        loadComponent: () => import('./features/volunteer/pages/missions/missions.component').then(m=>m.MissionsComponent),
      },
      {
        path: accountRoutePaths.volunteer,
        canActivate: [roleGuard('volunteer')],
        title: 'Espace bénévole | Buby Solidale',
        loadComponent: () =>
          import('./features/volunteer/pages/volunteer-home/volunteer-home.component').then(
            (m) => m.VolunteerHomeComponent,
          ),
      },
      {
        path: accountRoutePaths.profile,
        title: 'Mon profil | Buby Solidale',
        loadComponent: () =>
          import('./features/account/profile-page/profile-page.component').then(
            (m) => m.ProfilePageComponent,
          ),
      },
    ],
  },
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: accountRoutePaths.login, title: 'Connexion | Buby Solidale', loadComponent: accountPage },
      {
        path: accountRoutePaths.register,
        data: { register: true },
        title: 'Inscription | Buby Solidale',
        loadComponent: accountPage,
      },
      {
        path: siteRoutePaths.home,
        pathMatch: 'full',
        loadChildren: () => import('./features/home/home.routes').then((m) => m.homeRoutes),
      },
      {
        path: siteRoutePaths.about,
        loadChildren: () => import('./features/about/about.routes').then((m) => m.aboutRoutes),
      },
      {
        path: siteRoutePaths.actions,
        loadChildren: () =>
          import('./features/actions/actions.routes').then((m) => m.actionsRoutes),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
