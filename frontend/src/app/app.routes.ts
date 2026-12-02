import type { Routes } from '@angular/router';
import { siteRoutePaths } from './core/config/site-paths';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';

export const routes: Routes = [
  {
    path: 'coordinateur',
    pathMatch: 'full',
    title: 'Tableau de bord | Buby Solidale',
    loadComponent: () =>
      import('./features/coordinator/pages/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent,
      ),
  },
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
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
      {
        path: 'faire-un-don',
        title: 'Faire un don | Buby Solidale',
        loadComponent: () =>
          import('./features/donations/donation-page/donation-page.component').then(
            (m) => m.DonationPageComponent,
          ),
      },
      {
        path: 'coordinateur/dons',
        title: 'Suivi des dons | Buby Solidale',
        loadComponent: () =>
          import('./features/donations/coordinator-donations/coordinator-donations.component').then(
            (m) => m.CoordinatorDonationsComponent,
          ),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
