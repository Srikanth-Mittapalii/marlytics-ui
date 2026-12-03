import { Routes } from '@angular/router';
import { authGuard, guestGuard, workspaceGuard } from './core/auth.service';
import { ShellComponent } from './shell/shell.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'app/dashboard' },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/auth.page').then((m) => m.LoginPage), title: 'Sign in · Marlytics' },
  { path: 'register', canActivate: [guestGuard], loadComponent: () => import('./pages/auth.page').then((m) => m.RegisterPage), title: 'Create account · Marlytics' },
  { path: 'onboarding', canActivate: [authGuard], loadComponent: () => import('./pages/onboarding.page').then((m) => m.OnboardingPage), title: 'Set up your workspace · Marlytics' },
  { path: 'oauth/consent/:channel', canActivate: [workspaceGuard], loadComponent: () => import('./pages/oauth.page').then((m) => m.OAuthConsentPage), title: 'Connect channel · Marlytics' },
  { path: 'oauth/callback', canActivate: [workspaceGuard], loadComponent: () => import('./pages/oauth.page').then((m) => m.OAuthCallbackPage), title: 'Connecting · Marlytics' },
  {
    path: 'app', component: ShellComponent, canActivate: [authGuard, workspaceGuard],
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard.page').then((m) => m.DashboardPage), title: 'Dashboard · Marlytics' },
      { path: 'studio', loadComponent: () => import('./pages/studio.page').then((m) => m.StudioPage), title: 'Content Studio · Marlytics' },
      { path: 'studio/:id', loadComponent: () => import('./pages/studio.page').then((m) => m.StudioPage), title: 'Content Studio · Marlytics' },
      { path: 'calendar', loadComponent: () => import('./pages/calendar.page').then((m) => m.CalendarPage), title: 'Calendar · Marlytics' },
      { path: 'queue', loadComponent: () => import('./pages/queue.page').then((m) => m.QueuePage), title: 'Publishing queue · Marlytics' },
      { path: 'approvals', loadComponent: () => import('./pages/approvals.page').then((m) => m.ApprovalsPage), title: 'Approvals · Marlytics' },
      { path: 'inbox', loadComponent: () => import('./pages/inbox.page').then((m) => m.InboxPage), title: 'Engagement inbox · Marlytics' },
      { path: 'intelligence', loadComponent: () => import('./pages/intelligence.page').then((m) => m.IntelligencePage), title: 'Intelligence · Marlytics' },
      { path: 'channels', loadComponent: () => import('./pages/channels.page').then((m) => m.ChannelsPage), title: 'Channels · Marlytics' },
      { path: 'settings', loadComponent: () => import('./pages/settings.page').then((m) => m.SettingsPage), title: 'Settings · Marlytics' },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '**', redirectTo: 'app/dashboard' }
];
