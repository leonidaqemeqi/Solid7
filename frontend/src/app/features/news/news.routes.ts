import type { Routes } from '@angular/router';

export const newsRoutes: Routes = [
  {
    path: '',
    title: 'news',
    loadComponent: () => import('./pages/news-page/news-page.component').then((m) => m.NewsPageComponent),
  },
  {
    path: ':slug',
    title: 'news',
    loadComponent: () => import('./pages/news-article/news-article.component').then((m) => m.NewsArticleComponent),
  },
];
