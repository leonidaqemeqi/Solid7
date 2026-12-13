import type { Routes } from '@angular/router';
export const actionsRoutes: Routes = [
  {
    path: '',
    title: 'actions',
    loadComponent: () =>
      import('./pages/actions-page/actions-page.component').then((m) => m.ActionsPageComponent),
  },
];
