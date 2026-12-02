import type { Routes } from '@angular/router';
export const actionsRoutes: Routes = [
  {
    path: '',
    title: 'Nos actions | Buby Solidale',
    loadComponent: () =>
      import('./pages/actions-page/actions-page.component').then((m) => m.ActionsPageComponent),
  },
];
