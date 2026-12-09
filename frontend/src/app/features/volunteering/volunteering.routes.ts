import type { Routes } from '@angular/router';

export const volunteeringRoutes: Routes = [
  {
    path: '',
    title: 'Bénévoles | Buby Solidale',
    loadComponent: () =>
      import('./pages/volunteering-page/volunteering-page.component').then((m) => m.VolunteeringPageComponent),
  },
];
