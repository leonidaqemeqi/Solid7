import type { Routes } from '@angular/router';

export const aboutRoutes: Routes = [
  {
    path: '',
    title: 'about',
    loadComponent: () =>
      import('./pages/about-page/about-page.component').then((m) => m.AboutPageComponent),
  },
];
