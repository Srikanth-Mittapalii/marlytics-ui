import { Component, computed, effect, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { can, INDUSTRIES } from '../core/models';
import { SessionService } from '../core/session.service';
import { ApiService } from '../core/api.service';

interface NavItem { path: string; label: string; icon: string; perm?: string; phase?: string }

@Component({
  selector: 'mx-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
  <div class="app">
    <aside class="sidebar" aria-label="Main navigation">
      <div class="sb-head">
        <a class="brand" routerLink="/app/dashboard"><span class="brand-mark"><lucide-icon name="sparkles" [size]="17"></lucide-icon></span><span class="brand-text">Marlytics</span></a>
      </div>
      <div class="ws-switch">
        <button class="ws-btn" (click)="wsOpen.set(!wsOpen())" [attr.aria-expanded]="wsOpen()" aria-haspopup="menu">
          <span class="ws-logo" [style.background]="color()">{{ initials() }}</span>
          <span class="ws-text" style="min-width:0">
            <div class="ws-name">{{ session.workspace()?.name }}</div>
            <div class="ws-meta">{{ industryName() }} · {{ session.role() }}</div>
          </span>
          <lucide-icon class="chev" name="chevron-down" [size]="16" style="margin-left:auto"></lucide-icon>
        </button>
        @if (wsOpen()) {
          <div class="menu" role="menu" style="position:absolute;left:12px;right:12px;top:56px;z-index:60">
            <div class="menu-label">Your workspaces</div>
            @for (w of session.workspaces(); track w.id) {
              <button class="menu-item" role="menuitem" (click)="switchTo(w.id)">{{ w.name }} <span class="badge" style="margin-left:auto">{{ w.role }}</span></button>
            }
            <div class="menu-sep"></div>
            <button class="menu-item" role="menuitem" (click)="newWorkspace()"><lucide-icon name="plus" [size]="15"></lucide-icon> New workspace</button>
          </div>
        }
      </div>
      <nav class="sb-nav">
        @for (g of groups; track g.label) {
          <div class="sb-group">
            <div class="sb-label">{{ g.label }}</div>
            @for (it of g.items; track it.path) {
              <a class="sb-link" [routerLink]="it.path" routerLinkActive #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null" [title]="it.label" (click)="mobileOpen.set(false)">
                <lucide-icon [name]="it.icon" [size]="18"></lucide-icon><span class="sb-text">{{ it.label }}</span>
                @if (it.path === '/app/approvals' && approvalsCount()) { <span class="count">{{ approvalsCount() }}</span> }
              </a>
            }
          </div>
        }
      </nav>
      <div class="sb-foot">
        <button class="sb-link" style="width:100%;border:0;background:none" (click)="auth.logout()"><lucide-icon name="log-out" [size]="18"></lucide-icon><span class="sb-text">Sign out</span></button>
      </div>
    </aside>
    <div class="sb-scrim" (click)="mobileOpen.set(false)"></div>
    <div class="main-col">
      <header class="topbar">
        <button class="btn btn-ghost btn-icon menu-btn" aria-label="Open menu" (click)="mobileOpen.set(true)"><lucide-icon name="menu" [size]="18"></lucide-icon></button>
        <div class="crumbs"><span>{{ session.workspace()?.name }}</span><span class="sep">/</span><span aria-current="page">{{ title() }}</span></div>
        <div class="topbar-actions">
          <span class="badge badge-primary" title="Your role in this workspace">{{ session.role() }}</span>
          <span class="avatar-btn" style="cursor:default"><span class="avatar avatar-sm">{{ userInitials() }}</span><span class="small">{{ session.user()?.name }}</span></span>
        </div>
      </header>
      <main class="content" id="main"><router-outlet></router-outlet></main>
    </div>
  </div>`
})
export class ShellComponent {
  session = inject(SessionService);
  auth = inject(AuthService);
  private router = inject(Router);
  private api = inject(ApiService);
  wsOpen = signal(false);
  mobileOpen = signal(false);
  title = signal('Dashboard');
  approvalsCount = signal(0);

  private all: { label: string; items: NavItem[] }[] = [
    { label: 'Work', items: [
      { path: '/app/dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
      { path: '/app/studio', label: 'Content Studio', icon: 'pen-line', perm: 'content.write' },
      { path: '/app/calendar', label: 'Calendar', icon: 'calendar-days' },
      { path: '/app/queue', label: 'Publishing queue', icon: 'list-checks' },
      { path: '/app/approvals', label: 'Approvals', icon: 'badge-check' },
      { path: '/app/inbox', label: 'Engagement inbox', icon: 'inbox' }
    ] },
    { label: 'Insights', items: [{ path: '/app/intelligence', label: 'Intelligence', icon: 'lightbulb' }] },
    { label: 'Setup', items: [
      { path: '/app/channels', label: 'Channels', icon: 'plug' },
      { path: '/app/settings', label: 'Settings & team', icon: 'settings' }
    ] }
  ];
  get groups() { return this.all.map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can(this.session.role(), i.perm)) })); }

  initials = computed(() => (this.session.workspace()?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  userInitials = computed(() => (this.session.user()?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  industryName = computed(() => INDUSTRIES.find((i) => i.key === this.session.workspace()?.industry)?.name || '');
  color = computed(() => ['#4f46e5', '#0e7490', '#b45309', '#be185d', '#15803d'][(this.session.workspace()?.name.length || 0) % 5]);

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.updateTitle());
    this.updateTitle();
    effect(() => { document.documentElement.classList.toggle('sb-open', this.mobileOpen()); });
    effect(() => { if (this.session.workspaceId()) void this.loadCounts(); });
  }

  private updateTitle() {
    const item = this.all.flatMap((g) => g.items).find((i) => this.router.url.startsWith(i.path));
    this.title.set(item?.label || 'Marlytics');
  }

  async loadCounts() { try { this.approvalsCount.set((await this.api.approvals()).length); } catch { this.approvalsCount.set(0); } }

  async switchTo(id: string) {
    this.wsOpen.set(false);
    this.session.selectWorkspace(id);
    await this.router.navigateByUrl('/app/dashboard');
    location.reload(); // drop every cached view of the previous workspace
  }

  newWorkspace() { this.wsOpen.set(false); void this.router.navigateByUrl('/onboarding'); }

  @HostListener('document:keydown.escape') esc() { this.wsOpen.set(false); this.mobileOpen.set(false); }
}
