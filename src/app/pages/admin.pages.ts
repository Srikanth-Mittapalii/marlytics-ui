import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { INDUSTRIES, ORG_TYPES, Organization, OrganizationDetail, PlatformAdmin, PlatformAuditEntry, PlatformOverview, PlatformUser, PlatformWorkspace } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState } from './shared';

const CUSTOMER_TYPES = ['Business', 'Agency', 'Marketing team', 'Creator', 'Personal brand'];
const ACTION_LABEL: Record<string, string> = {
  'admin.created': 'Admin created', 'admin.disabled': 'Admin disabled', 'admin.enabled': 'Admin enabled',
  'organization.created': 'Organization created', 'workspace.onboarded': 'Workspace onboarded'
};
const actionLabel = (a: string) => ACTION_LABEL[a] || a;
const typeName = (k: string) => ORG_TYPES.find((t) => t.key === k)?.name || k;
const industryName = (k: string) => INDUSTRIES.find((i) => i.key === k)?.name || k;

// ---------- Shell ----------

@Component({
  selector: 'mx-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
  <div class="app">
    <aside class="sidebar" aria-label="Platform navigation">
      <div class="sb-head">
        <a class="brand" routerLink="/admin"><span class="brand-mark"><lucide-icon name="shield-check" [size]="17"></lucide-icon></span><span class="brand-text">Marlytics</span></a>
      </div>
      <div class="ws-switch"><div class="ws-btn" style="cursor:default">
        <span class="ws-logo" [style.background]="isSuper() ? '#b45309' : '#4f46e5'"><lucide-icon [name]="isSuper() ? 'crown' : 'user-cog'" [size]="16"></lucide-icon></span>
        <span class="ws-text" style="min-width:0"><div class="ws-name">{{ isSuper() ? 'Super Admin' : 'Admin' }}</div><div class="ws-meta">Platform console</div></span>
      </div></div>
      <nav class="sb-nav">
        <div class="sb-group">
          <div class="sb-label">Platform</div>
          @for (it of items(); track it.path) {
            <a class="sb-link" [routerLink]="it.path" routerLinkActive #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null" (click)="mobileOpen.set(false)">
              <lucide-icon [name]="it.icon" [size]="18"></lucide-icon><span class="sb-text">{{ it.label }}</span>
            </a>
          }
        </div>
      </nav>
      <div class="sb-foot">
        <button class="sb-link" style="width:100%;border:0;background:none" (click)="auth.logout()"><lucide-icon name="log-out" [size]="18"></lucide-icon><span class="sb-text">Sign out</span></button>
      </div>
    </aside>
    <div class="sb-scrim" (click)="mobileOpen.set(false)"></div>
    <div class="main-col">
      <header class="topbar">
        <button class="btn btn-ghost btn-icon menu-btn" aria-label="Open menu" (click)="mobileOpen.set(true)"><lucide-icon name="menu" [size]="18"></lucide-icon></button>
        <div class="crumbs"><span>Platform</span><span class="sep">/</span><span aria-current="page">{{ isSuper() ? 'Super Admin' : 'Admin' }}</span></div>
        <div class="topbar-actions">
          <span class="badge badge-primary">{{ isSuper() ? 'Super Admin' : 'Admin' }}</span>
          <span class="avatar-btn" style="cursor:default"><span class="avatar avatar-sm">{{ initials() }}</span><span class="small">{{ session.user()?.name }}</span></span>
        </div>
      </header>
      <main class="content" id="main"><router-outlet></router-outlet></main>
    </div>
  </div>`
})
export class AdminShell {
  session = inject(SessionService);
  auth = inject(AuthService);
  mobileOpen = signal(false);
  isSuper = computed(() => this.session.platformRole() === 'superadmin');
  initials = computed(() => (this.session.user()?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  items = computed(() => [
    { path: '/admin/overview', label: 'Overview', icon: 'layout-dashboard', show: true },
    { path: '/admin/organizations', label: 'Organizations', icon: 'building-2', show: true },
    { path: '/admin/workspaces', label: 'Workspaces', icon: 'layers', show: true },
    { path: '/admin/admins', label: 'Admins', icon: 'user-cog', show: this.isSuper() },
    { path: '/admin/users', label: 'All users', icon: 'users', show: this.isSuper() },
    { path: '/admin/activity', label: 'Activity', icon: 'history', show: true }
  ].filter((i) => i.show));
}

// ---------- Overview ----------

@Component({
  selector: 'mx-admin-overview',
  standalone: true,
  imports: [DatePipe, RouterLink, EmptyState],
  template: `
  <div class="page-head"><div><h1>{{ ov()?.role === 'superadmin' ? 'Platform overview' : 'Your onboarding overview' }}</h1>
    <p class="sub">{{ ov()?.role === 'superadmin' ? 'Everything onboarded across the platform.' : 'Organizations and workspaces you have onboarded.' }}</p></div>
    <div class="page-actions"><a class="btn btn-primary" routerLink="/admin/organizations">Onboard an organization</a></div></div>
  <div class="grid g-kpi" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
    <div class="card kpi"><span class="k-label">Organizations</span><strong style="font-size:24px">{{ ov()?.organizations ?? '–' }}</strong></div>
    <div class="card kpi"><span class="k-label">Workspaces</span><strong style="font-size:24px">{{ ov()?.workspaces ?? '–' }}</strong></div>
    @if (ov()?.admins !== null && ov()?.admins !== undefined) { <div class="card kpi"><span class="k-label">Admins</span><strong style="font-size:24px">{{ ov()?.admins }}</strong></div> }
    @if (ov()?.users !== null && ov()?.users !== undefined) { <div class="card kpi"><span class="k-label">All users</span><strong style="font-size:24px">{{ ov()?.users }}</strong></div> }
  </div>
  <div class="grid g-2" style="margin-top:16px">
    <div class="card"><div class="card-h"><h2 class="h3">Organizations by type</h2></div><div class="card-b stack">
      @for (t of types(); track t[0]) { <div class="row" style="justify-content:space-between"><span>{{ t[0] }}</span><strong>{{ t[1] }}</strong></div> }
      @if (!types().length) { <mx-empty title="Nothing onboarded yet" text="Create an organization to get started."></mx-empty> }
    </div></div>
    <div class="card"><div class="card-h"><h2 class="h3">Recent activity</h2></div><div class="card-b stack">
      @for (r of ov()?.recent || []; track r._id) {
        <div class="small"><strong>{{ label(r.action) }}</strong> · {{ r.target }}<div class="muted">{{ r.actorName }} · {{ r.at | date: 'd MMM, h:mm a' }}</div></div>
      }
      @if (!(ov()?.recent || []).length) { <mx-empty title="No activity yet"></mx-empty> }
    </div></div>
  </div>`
})
export class AdminOverviewPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  ov = signal<PlatformOverview | null>(null);
  label = actionLabel;
  types = computed(() => Object.entries(this.ov()?.organizationsByType || {}).map(([k, n]) => [typeName(k), n] as [string, number]));
  async ngOnInit() { try { this.ov.set(await this.api.platformOverview()); } catch (e) { this.toast.error(e); } }
}

// ---------- Organizations ----------

@Component({
  selector: 'mx-admin-orgs',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, EmptyState],
  template: `
  <div class="page-head"><div><h1>Organizations</h1><p class="sub">Agencies, companies and individuals you onboard. Each can have one or more client workspaces.</p></div>
    <div class="page-actions"><button class="btn btn-primary" (click)="open.set(!open())">{{ open() ? 'Close' : 'New organization' }}</button></div></div>
  @if (open()) {
    <div class="card" style="margin-bottom:16px"><div class="card-b stack">
      <div class="form-grid">
        <div class="field"><label class="label" for="on">Name</label><input id="on" class="input" [(ngModel)]="f.name" placeholder="Sunrise Digital Agency"></div>
        <div class="field"><label class="label" for="ot">Type</label><select id="ot" class="select" [(ngModel)]="f.type">@for (t of types; track t.key) { <option [value]="t.key">{{ t.name }}</option> }</select></div>
        <div class="field"><label class="label" for="oc">Contact name</label><input id="oc" class="input" [(ngModel)]="f.contactName"></div>
        <div class="field"><label class="label" for="oe">Contact email</label><input id="oe" class="input" type="email" [(ngModel)]="f.contactEmail"></div>
      </div>
      <div class="field"><label class="label" for="oo">Notes</label><input id="oo" class="input" [(ngModel)]="f.notes" placeholder="Optional"></div>
      <div><button class="btn btn-primary" (click)="create()" [disabled]="f.name.trim().length < 2 || busy()">Create organization</button></div>
    </div></div>
  }
  <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Organization</th><th>Type</th><th>Contact</th><th>Workspaces</th><th>Onboarded by</th><th>Created</th></tr></thead><tbody>
    @for (o of orgs(); track o._id) {
      <tr><td><a [routerLink]="['/admin/organizations', o._id]"><strong>{{ o.name }}</strong></a></td><td>{{ typeName(o.type) }}</td>
        <td class="small">{{ o.contactName }}<div class="muted">{{ o.contactEmail }}</div></td><td>{{ o.workspaces }}</td><td class="small">{{ o.createdByName }}</td>
        <td class="small muted nowrap">{{ o.createdAt | date: 'd MMM yyyy' }}</td></tr>
    }
  </tbody></table>
  @if (loaded() && !orgs().length) { <mx-empty title="No organizations yet" text="Use New organization to onboard your first one."></mx-empty> }
  </div></div>`
})
export class AdminOrganizationsPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  types = ORG_TYPES; typeName = typeName;
  orgs = signal<Organization[]>([]); loaded = signal(false); open = signal(false); busy = signal(false);
  f = { name: '', type: 'agency', contactName: '', contactEmail: '', notes: '' };
  ngOnInit() { void this.load(); }
  async load() { try { this.orgs.set(await this.api.organizations()); } catch (e) { this.toast.error(e); } this.loaded.set(true); }
  async create() {
    this.busy.set(true);
    try {
      const body: Record<string, unknown> = { name: this.f.name.trim(), type: this.f.type };
      for (const k of ['contactName', 'contactEmail', 'notes'] as const) if (this.f[k].trim()) body[k] = this.f[k].trim();
      await this.api.createOrganization(body);
      this.toast.ok('Organization created');
      this.f = { name: '', type: 'agency', contactName: '', contactEmail: '', notes: '' }; this.open.set(false);
      await this.load();
    } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }
}

@Component({
  selector: 'mx-admin-org',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, EmptyState],
  template: `
  @if (org(); as o) {
    <div class="page-head"><div><a routerLink="/admin/organizations" class="small">← Organizations</a><h1>{{ o.name }}</h1>
      <p class="sub">{{ typeName(o.type) }} · onboarded by {{ o.createdByName }} on {{ o.createdAt | date: 'd MMM yyyy' }}@if (o.contactName) { · Contact {{ o.contactName }} }</p></div>
      <div class="page-actions"><button class="btn btn-primary" (click)="open.set(!open())">{{ open() ? 'Close' : 'Onboard a workspace' }}</button></div></div>

    @if (cred(); as c) {
      <div class="card" style="margin-bottom:16px;border-color:var(--primary)"><div class="card-b stack">
        <strong>Workspace "{{ c.name }}" is ready</strong>
        <div class="small">Owner sign-in email: <code>{{ c.email }}</code></div>
        @if (c.password) { <div class="small">Temporary password: <code style="user-select:all">{{ c.password }}</code></div>
          <div class="small muted">Copy this now and send it to the owner securely. It is not stored and cannot be shown again.</div> }
        @else { <div class="small muted">This person already had an account, so they keep their existing password.</div> }
        <div><button class="btn btn-sm" (click)="cred.set(null)">Done</button></div>
      </div></div>
    }

    @if (open()) {
      <div class="card" style="margin-bottom:16px"><div class="card-b stack">
        <h2 class="h3">New workspace for {{ o.name }}</h2>
        <div class="form-grid">
          <div class="field"><label class="label" for="wn">Workspace name</label><input id="wn" class="input" [(ngModel)]="f.name" placeholder="Client or brand name"></div>
          <div class="field"><label class="label" for="wc">Customer type</label><select id="wc" class="select" [(ngModel)]="f.customerType">@for (t of ctypes; track t) { <option [value]="t">{{ t }}</option> }</select></div>
          <div class="field"><label class="label" for="wi">Industry</label><select id="wi" class="select" [(ngModel)]="f.industry">@for (i of industries; track i.key) { <option [value]="i.key">{{ i.name }}</option> }</select></div>
          <div class="field"><label class="label" for="wy">Country</label><input id="wy" class="input" [(ngModel)]="f.country"></div>
          <div class="field"><label class="label" for="wt">Time zone</label><input id="wt" class="input" [(ngModel)]="f.timezone" placeholder="Asia/Kolkata"></div>
          <div class="field"><label class="label" for="wu">Currency</label><input id="wu" class="input" [(ngModel)]="f.currency" placeholder="INR"></div>
          <div class="field"><label class="label" for="won">Owner name</label><input id="won" class="input" [(ngModel)]="f.ownerName"></div>
          <div class="field"><label class="label" for="woe">Owner email</label><input id="woe" class="input" type="email" [(ngModel)]="f.ownerEmail"></div>
        </div>
        <div class="small muted">If the owner has no account yet, one is created with a one-time password shown here.</div>
        <div><button class="btn btn-primary" (click)="onboard()" [disabled]="!valid() || busy()">Create workspace</button></div>
      </div></div>
    }

    <div class="card"><div class="card-h"><h2 class="h3">Workspaces ({{ o.workspaces.length }})</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>Workspace</th><th>Industry</th><th>Owner</th><th>Team</th><th>Created</th></tr></thead><tbody>
      @for (w of o.workspaces; track w.id) {
        <tr><td><strong>{{ w.name }}</strong><div class="small muted">{{ w.customerType }} · {{ w.country }}</div></td><td>{{ industry(w.industry) }}</td>
          <td class="small">{{ w.owner?.name }}<div class="muted">{{ w.owner?.email }}</div></td><td>{{ w.members.length }}</td><td class="small muted nowrap">{{ w.createdAt | date: 'd MMM yyyy' }}</td></tr>
      }</tbody></table>
      @if (!o.workspaces.length) { <mx-empty title="No workspaces yet" text="Onboard the first workspace for this organization."></mx-empty> }
    </div></div>
  }`
})
export class AdminOrganizationPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  typeName = typeName; industry = industryName; industries = INDUSTRIES; ctypes = CUSTOMER_TYPES;
  org = signal<OrganizationDetail | null>(null); open = signal(false); busy = signal(false);
  cred = signal<{ name: string; email: string; password?: string } | null>(null);
  f = this.blank();
  private blank() { return { name: '', customerType: 'Business', industry: 'general', country: 'India', timezone: 'Asia/Kolkata', currency: 'INR', ownerName: '', ownerEmail: '' }; }
  valid() { return this.f.name.trim().length >= 2 && this.f.ownerName.trim().length >= 2 && this.f.ownerEmail.includes('.') && /^[A-Z]{3}$/.test(this.f.currency) && (this.f.timezone.includes('/') || this.f.timezone === 'UTC'); }
  ngOnInit() { void this.load(); }
  private get id() { return this.route.snapshot.paramMap.get('id')!; }
  async load() { try { this.org.set(await this.api.organization(this.id)); } catch (e) { this.toast.error(e); } }
  async onboard() {
    this.busy.set(true);
    try {
      const r = await this.api.onboardWorkspace(this.id, { ...this.f, name: this.f.name.trim(), ownerName: this.f.ownerName.trim(), ownerEmail: this.f.ownerEmail.trim() });
      this.cred.set({ name: r.name, email: r.owner.email, password: r.temporaryPassword });
      this.f = this.blank(); this.open.set(false);
      await this.load();
    } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }
}

// ---------- Workspaces ----------

@Component({
  selector: 'mx-admin-workspaces',
  standalone: true,
  imports: [DatePipe, RouterLink, EmptyState],
  template: `
  <div class="page-head"><div><h1>Workspaces</h1><p class="sub">{{ superRole() ? 'Every workspace on the platform, including ones people created themselves.' : 'Workspaces you onboarded.' }}</p></div></div>
  <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Workspace</th><th>Organization</th><th>Industry</th><th>Owner</th><th>Team</th><th>Created</th></tr></thead><tbody>
    @for (w of rows(); track w.id) {
      <tr><td><strong>{{ w.name }}</strong><div class="small muted">{{ w.customerType }} · {{ w.country }}</div></td>
        <td>@if (w.orgId) { <a [routerLink]="['/admin/organizations', w.orgId]">{{ w.organization }}</a> } @else { <span class="muted small">Self-created</span> }</td>
        <td>{{ industry(w.industry) }}</td><td class="small">{{ w.owner?.name }}<div class="muted">{{ w.owner?.email }}</div></td><td>{{ w.members.length }}</td>
        <td class="small muted nowrap">{{ w.createdAt | date: 'd MMM yyyy' }}</td></tr>
    }</tbody></table>
    @if (loaded() && !rows().length) { <mx-empty title="No workspaces yet"></mx-empty> }
  </div></div>`
})
export class AdminWorkspacesPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private session = inject(SessionService);
  industry = industryName;
  rows = signal<PlatformWorkspace[]>([]); loaded = signal(false);
  superRole() { return this.session.platformRole() === 'superadmin'; }
  async ngOnInit() { try { this.rows.set(await this.api.platformWorkspaces()); } catch (e) { this.toast.error(e); } this.loaded.set(true); }
}

// ---------- Admins (super admin) ----------

@Component({
  selector: 'mx-admin-admins',
  standalone: true,
  imports: [FormsModule, DatePipe, EmptyState],
  template: `
  <div class="page-head"><div><h1>Admins</h1><p class="sub">People who can onboard organizations and workspaces. Only a Super Admin can add or disable them.</p></div>
    <div class="page-actions"><button class="btn btn-primary" (click)="open.set(!open())">{{ open() ? 'Close' : 'Add an admin' }}</button></div></div>
  @if (cred(); as c) {
    <div class="card" style="margin-bottom:16px;border-color:var(--primary)"><div class="card-b stack">
      <strong>Admin account created</strong>
      <div class="small">Sign-in email: <code>{{ c.email }}</code></div>
      <div class="small">Temporary password: <code style="user-select:all">{{ c.password }}</code></div>
      <div class="small muted">Copy this now and send it securely. It is not stored and cannot be shown again.</div>
      <div><button class="btn btn-sm" (click)="cred.set(null)">I have copied it</button></div>
    </div></div>
  }
  @if (open()) {
    <div class="card" style="margin-bottom:16px"><div class="card-b stack">
      <div class="form-grid">
        <div class="field"><label class="label" for="an">Name</label><input id="an" class="input" [(ngModel)]="f.name"></div>
        <div class="field"><label class="label" for="ae">Email</label><input id="ae" class="input" type="email" [(ngModel)]="f.email"></div>
      </div>
      <div class="small muted">A one-time password is generated and shown once.</div>
      <div><button class="btn btn-primary" (click)="create()" [disabled]="f.name.trim().length < 2 || !f.email.includes('.') || busy()">Create admin</button></div>
    </div></div>
  }
  <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Organizations</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead><tbody>
    @for (a of rows(); track a.id) {
      <tr><td><strong>{{ a.name }}</strong>@if (a.id === session.user()?.id) { <span class="badge" style="margin-left:6px">You</span> }</td><td class="small">{{ a.email }}</td>
        <td>{{ a.role === 'superadmin' ? 'Super Admin' : 'Admin' }}</td><td>{{ a.organizations }}</td>
        <td class="small muted nowrap">@if (a.lastLoginAt) { {{ a.lastLoginAt | date: 'd MMM, h:mm a' }} } @else { Never }</td>
        <td><span class="badge" [class.badge-danger]="a.disabled">{{ a.disabled ? 'Disabled' : 'Active' }}</span></td>
        <td class="nowrap">@if (a.role === 'admin') { <button class="btn btn-sm btn-ghost" [class.btn-danger]="!a.disabled" (click)="toggle(a)">{{ a.disabled ? 'Enable' : 'Disable' }}</button> }</td></tr>
    }</tbody></table>
    @if (loaded() && !rows().length) { <mx-empty title="No admins yet"></mx-empty> }
  </div></div>`
})
export class AdminAdminsPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  session = inject(SessionService);
  rows = signal<PlatformAdmin[]>([]); loaded = signal(false); open = signal(false); busy = signal(false);
  cred = signal<{ email: string; password: string } | null>(null);
  f = { name: '', email: '' };
  ngOnInit() { void this.load(); }
  async load() { try { this.rows.set(await this.api.platformAdmins()); } catch (e) { this.toast.error(e); } this.loaded.set(true); }
  async create() {
    this.busy.set(true);
    try {
      const r = await this.api.createAdmin({ name: this.f.name.trim(), email: this.f.email.trim() });
      if (r.temporaryPassword) this.cred.set({ email: r.email, password: r.temporaryPassword });
      this.f = { name: '', email: '' }; this.open.set(false);
      await this.load();
    } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }
  async toggle(a: PlatformAdmin) {
    try { await this.api.setAdminDisabled(a.id, !a.disabled); this.toast.ok(a.disabled ? 'Admin enabled' : 'Admin disabled and signed out'); await this.load(); } catch (e) { this.toast.error(e); }
  }
}

// ---------- All users (super admin) ----------

@Component({
  selector: 'mx-admin-users',
  standalone: true,
  imports: [DatePipe, EmptyState],
  template: `
  <div class="page-head"><div><h1>All users</h1><p class="sub">Every account on the platform.</p></div></div>
  <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Platform role</th><th>Workspaces</th><th>Joined</th><th>Last sign-in</th></tr></thead><tbody>
    @for (u of rows(); track u.id) {
      <tr><td><strong>{{ u.name }}</strong></td><td class="small">{{ u.email }}</td>
        <td>@if (u.platformRole) { <span class="badge badge-primary">{{ u.platformRole === 'superadmin' ? 'Super Admin' : 'Admin' }}</span> } @else { <span class="muted small">None</span> }@if (u.disabled) { <span class="badge badge-danger" style="margin-left:6px">Disabled</span> }</td>
        <td>{{ u.workspaces }}</td><td class="small muted nowrap">{{ u.createdAt | date: 'd MMM yyyy' }}</td>
        <td class="small muted nowrap">@if (u.lastLoginAt) { {{ u.lastLoginAt | date: 'd MMM, h:mm a' }} } @else { Never }</td></tr>
    }</tbody></table>
    @if (loaded() && !rows().length) { <mx-empty title="No users"></mx-empty> }
  </div></div>`
})
export class AdminUsersPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  rows = signal<PlatformUser[]>([]); loaded = signal(false);
  async ngOnInit() { try { this.rows.set(await this.api.platformUsers()); } catch (e) { this.toast.error(e); } this.loaded.set(true); }
}

// ---------- Activity ----------

@Component({
  selector: 'mx-admin-activity',
  standalone: true,
  imports: [DatePipe, EmptyState],
  template: `
  <div class="page-head"><div><h1>Activity</h1><p class="sub">A record of platform actions: who did what, and when.</p></div></div>
  <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead><tbody>
    @for (r of rows(); track r._id) {
      <tr><td class="small muted nowrap">{{ r.at | date: 'd MMM yyyy, h:mm a' }}</td><td>{{ r.actorName }}</td><td>{{ label(r.action) }}</td><td>{{ r.target }}</td><td class="small muted">{{ r.detail }}</td></tr>
    }</tbody></table>
    @if (loaded() && !rows().length) { <mx-empty title="No activity yet"></mx-empty> }
  </div></div>`
})
export class AdminActivityPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  label = actionLabel;
  rows = signal<PlatformAuditEntry[]>([]); loaded = signal(false);
  async ngOnInit() { try { this.rows.set(await this.api.platformAudit()); } catch (e) { this.toast.error(e); } this.loaded.set(true); }
}
