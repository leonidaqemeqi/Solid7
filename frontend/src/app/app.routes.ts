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
        title: 'dashboard',
        loadComponent: () =>
          import('./features/coordinator/pages/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: accountRoutePaths.coordinatorDonations,
        canActivate: [roleGuard('coordinator')],
        title: 'donations',
        loadComponent: () =>
          import('./features/donations/coordinator-donations/coordinator-donations.component').then(
            (m) => m.CoordinatorDonationsComponent,
          ),
      },
      {
        path: accountRoutePaths.coordinatorStocks,
        canActivate: [roleGuard('coordinator')],
        title: 'stocks',
        loadComponent: () =>
          import('./features/coordinator/pages/stocks/stocks.component').then((m) => m.StocksComponent),
      },
      {
        path: accountRoutePaths.coordinatorPoints,
        canActivate: [roleGuard('coordinator')],
        title: 'points',
        loadComponent: () =>
          import('./features/coordinator/pages/points/points.component').then((m) => m.PointsComponent),
      },
      {
        path: accountRoutePaths.coordinatorDistributions,
        canActivate: [roleGuard('coordinator')],
        title: 'distributions',
        loadComponent: () =>
          import('./features/coordinator/pages/distributions/distributions.component').then((m) => m.DistributionsComponent),
      },
      {
        path: accountRoutePaths.coordinatorVolunteers,
        canActivate: [roleGuard('coordinator')],
        title: 'volunteers',
        loadComponent: () =>
          import('./features/coordinator/pages/volunteers/volunteers.component').then((m) => m.VolunteersComponent),
      },
      {
        path: accountRoutePaths.coordinatorReports,
        canActivate: [roleGuard('coordinator')],
        title: 'reports',
        loadComponent: () =>
          import('./features/coordinator/pages/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: accountRoutePaths.coordinatorAntiWaste,
        canActivate: [roleGuard('coordinator')],
        title: 'antiWaste',
        loadComponent: () =>
          import('./features/coordinator/pages/anti-waste/anti-waste.component').then((m) => m.AntiWasteComponent),
      },
      {
        path: accountRoutePaths.coordinatorChat,
        canActivate: [roleGuard('coordinator')],
        title: 'chat',
        loadComponent: () =>
          import('./features/chat/pages/coordinator-chat/coordinator-chat.component').then((m) => m.CoordinatorChatComponent),
      },
      {
        path: accountRoutePaths.donorChat,
        canActivate: [roleGuard('donor')],
        title: 'writeToUs',
        loadComponent: () => import('./features/chat/pages/member-chat/member-chat.component').then((m) => m.MemberChatComponent),
      },
      {
        path: accountRoutePaths.volunteerChat,
        canActivate: [roleGuard('volunteer')],
        title: 'writeToUs',
        loadComponent: () => import('./features/chat/pages/member-chat/member-chat.component').then((m) => m.MemberChatComponent),
      },
      {
        path: accountRoutePaths.coordinatorAiReview,
        canActivate: [roleGuard('coordinator')],
        title: 'aiReview',
        loadComponent: () =>
          import('./features/coordinator/pages/ai-review/ai-review.component').then((m) => m.AiReviewComponent),
      },
      {
        path: accountRoutePaths.admin,
        pathMatch: 'full',
        canActivate: [roleGuard('administrator')],
        title: 'backOffice',
        loadComponent: () => import('./features/admin/pages/overview/overview.component').then((m) => m.OverviewComponent),
      },
      {
        path: accountRoutePaths.adminUsers,
        canActivate: [roleGuard('administrator')],
        title: 'users',
        loadComponent: () => import('./features/admin/pages/users/users.component').then((m) => m.UsersComponent),
      },
      {
        path: accountRoutePaths.adminRoles,
        canActivate: [roleGuard('administrator')],
        title: 'roles',
        loadComponent: () => import('./features/admin/pages/roles/roles.component').then((m) => m.RolesComponent),
      },
      {
        path: accountRoutePaths.adminAudit,
        canActivate: [roleGuard('administrator')],
        title: 'audit',
        loadComponent: () => import('./features/admin/pages/audit/audit.component').then((m) => m.AuditComponent),
      },
      {
        path: accountRoutePaths.adminData,
        canActivate: [roleGuard('administrator')],
        title: 'database',
        loadComponent: () => import('./features/admin/pages/data/data.component').then((m) => m.DataComponent),
      },
      {
        path: accountRoutePaths.adminArea,
        canActivate: [roleGuard('administrator')],
        title: 'backOffice',
        loadComponent: () => import('./features/admin/pages/area/area.component').then((m) => m.AreaComponent),
      },
      {
        path: accountRoutePaths.adminTable,
        canActivate: [roleGuard('administrator')],
        title: 'database',
        loadComponent: () => import('./features/admin/pages/data/data.component').then((m) => m.DataComponent),
      },
      {
        path: accountRoutePaths.coordinatorSettings,
        canActivate: [roleGuard('coordinator')],
        title: 'settings',
        loadComponent: () =>
          import('./features/coordinator/pages/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: accountRoutePaths.myDonations,
        canActivate: [roleGuard('donor')],
        title: 'myDonations',
        loadComponent: () => import('./features/donor/pages/my-donations/my-donations.component').then(m=>m.MyDonationsComponent),
      },
      {
        path: accountRoutePaths.donationJourney,
        canActivate: [roleGuard('donor')],
        title: 'donationJourney',
        loadComponent: () =>
          import('./features/donor/pages/donation-journey/donation-journey.component').then((m) => m.DonationJourneyComponent),
      },
      {
        path: accountRoutePaths.donorImpact,
        canActivate: [roleGuard('donor')],
        title: 'myImpact',
        loadComponent: () => import('./features/donor/pages/impact/impact.component').then(m=>m.DonorImpactComponent),
      },
      {
        path: accountRoutePaths.donorDashboard,
        canActivate: [roleGuard('donor')],
        title: 'donorSpace',
        loadComponent: () => import('./features/donor/pages/dashboard/dashboard.component').then(m=>m.DonorDashboardComponent),
      },
      {
        path: accountRoutePaths.donor,
        canActivate: [roleGuard('donor', 'coordinator')],
        title: 'donate',
        loadComponent: () =>
          import('./features/donations/donation-page/donation-page.component').then(
            (m) => m.DonationPageComponent,
          ),
      },
      {
        path: accountRoutePaths.impact,
        canActivate: [roleGuard('volunteer')],
        title: 'myImpact',
        loadComponent: () => import('./features/volunteer/pages/impact/impact.component').then(m=>m.ImpactComponent),
      },
      {
        path: accountRoutePaths.bookings,
        canActivate: [roleGuard('volunteer')],
        title: 'bookings',
        loadComponent: () => import('./features/volunteer/pages/bookings/bookings.component').then(m=>m.BookingsComponent),
      },
      {
        path: accountRoutePaths.missions,
        canActivate: [roleGuard('volunteer')],
        title: 'missions',
        loadComponent: () => import('./features/volunteer/pages/missions/missions.component').then(m=>m.MissionsComponent),
      },
      {
        path: accountRoutePaths.volunteer,
        canActivate: [roleGuard('volunteer')],
        title: 'volunteerSpace',
        loadComponent: () =>
          import('./features/volunteer/pages/volunteer-home/volunteer-home.component').then(
            (m) => m.VolunteerHomeComponent,
          ),
      },
      {
        path: accountRoutePaths.profile,
        title: 'profile',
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
      { path: accountRoutePaths.login, title: 'login', loadComponent: accountPage },
      {
        path: accountRoutePaths.register,
        data: { register: true },
        title: 'register',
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
      {
        path: siteRoutePaths.volunteering,
        loadChildren: () => import('./features/volunteering/volunteering.routes').then((m) => m.volunteeringRoutes),
      },
      {
        path: siteRoutePaths.news,
        loadChildren: () => import('./features/news/news.routes').then((m) => m.newsRoutes),
      },
      {
        path: siteRoutePaths.contact,
        loadChildren: () => import('./features/contact/contact.routes').then((m) => m.contactRoutes),
      },
      {
        path: siteRoutePaths.demo,
        title: 'demo',
        loadComponent: () => import('./features/demo/demo-page/demo-page.component').then((m) => m.DemoPageComponent),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
