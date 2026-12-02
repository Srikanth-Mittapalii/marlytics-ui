import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { problemOf } from '../core/http';
import { AuditEntry, can, INDUSTRIES, Member, Profile, Role, Workspace } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';

const ROLES: Role[] = ['Owner', 'Admin', 'Editor', 'Approver', 'Viewer'];
const ROLE_HELP: Record<Role, string> = {
  Owner: 'Everything, including data residency and other Owners',
  Admin: 'Manage team, channels and settings; publish without approval',
  Editor: 'Create content and draft replies',
  Approver: 'Approve posts and send replies',
  Viewer: 'Read-only'
};
const PROFILE_KEYS: [string, string][] = [['about', 'What you do'], ['audience', 'Who you want to reach'], ['tone', 'Voice and tone'], ['contact', 'Contact (used in replies)'], ['bookingLink', 'Booking or shop link'], ['hours', 'Opening hours'], ['offer', 'Current offer']];

@Component({
  selector: 'mx-settings',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
  <div class="page-head"><div><h1>Settings & team</h1><p class="sub">{{ ws()?.name }} · {{ industry() }} · {{ ws()?.customerType }}</p></div></div>
  <div class="seg" role="tablist" style="margin-bottom:16px">
    @for (t of tabs(); track t[0]) { <button role="tab" [attr.aria-selected]="tab() === t[0]" (click)="tab.set(t[0])">{{ t[1] }}</button> }
  </div>

  @if (tab() === 'workspace' && ws(); as w) {
    <div class="card"><div class="card-b stack">
      <fieldset [disabled]="!canSettings()" class="stack" style="border:0;padding:0;margin:0">
        <div class="form-grid">
          <div class="field"><label class="label" for="wn">Name</label><input id="wn" class="input" [(ngModel)]="edit.name"></div>
          <div class="field"><label class="label" for="wtz">Time zone</label><input id="wtz" class="input" [(ngModel)]="edit.timezone"></div>
        </div>
        <label class="switch"><input type="checkbox" [(ngModel)]="edit.approvalRequired"><span class="track"></span> Posts need approval before publishing</label>
        <div class="small muted">Industry, country and currency are set at onboarding. Data residency: {{ w.dataResidency }} (Owner only).</div>
      </fieldset>
      @if (canSettings()) { <div><button class="btn btn-primary" (click)="saveWs()">Save</button></div> } @else { <p class="small muted">Only Owners and Admins can change workspace settings.</p> }
    </div></div>
  }

  @if (tab() === 'team') {
    <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Since</th><th></th></tr></thead><tbody>
      @for (m of members(); track m.userId) {
        <tr><td>{{ m.name }}@if (m.userId === session.user()?.id) { <span class="badge" style="margin-left:6px">You</span> }</td><td class="small">{{ m.email }}</td>
          <td>@if (canMembers() && m.userId !== session.user()?.id) {
              <select class="select select-sm" style="width:auto" [ngModel]="m.role" (ngModelChange)="changeRole(m, $event)" [attr.aria-label]="'Role for ' + m.name">@for (r of roles; track r) { <option [value]="r">{{ r }}</option> }</select>
            } @else { {{ m.role }} }</td>
          <td class="small muted">{{ m.since | date: 'd MMM yyyy' }}</td>
          <td>@if (canMembers() && m.userId !== session.user()?.id) { <button class="btn btn-sm btn-ghost btn-danger" (click)="remove(m)">Remove</button> }</td></tr>
      }</tbody></table></div>
      <div class="card-f">{{ pending() }} pending invitation(s)</div></div>
    @if (canMembers()) {
      <div class="card" style="margin-top:16px"><div class="card-b stack"><h2 class="h3">Invite someone</h2>
        <div class="row"><input class="input" style="flex:1;min-width:220px" type="email" placeholder="colleague@company.com" [(ngModel)]="inviteEmail" aria-label="Email">
          <select class="select" style="width:auto" [(ngModel)]="inviteRole" aria-label="Role">@for (r of roles; track r) { <option [value]="r">{{ r }}</option> }</select>
          <button class="btn btn-primary" (click)="invite()" [disabled]="!inviteEmail.includes('@')">Invite</button></div>
        <div class="small muted">{{ roleHelp[inviteRole] }}. People who already have an account are added at once; others join when they sign up with this email.</div>
      </div></div>
    }
    <div class="card" style="margin-top:16px"><div class="card-b"><h2 class="h3">What each role can do</h2>
      @for (r of roles; track r) { <div class="small" style="margin-top:6px"><strong>{{ r }}</strong>: {{ roleHelp[r] }}</div> }</div></div>
  }

  @if (tab() === 'profile') {
    <div class="card"><div class="card-b stack">
      <p class="small muted">Reply drafts use only confirmed facts. Unconfirmed facts are never used.</p>
      @for (k of profileKeys; track k[0]) {
        <div class="field"><label class="label" [for]="'p-' + k[0]">{{ k[1] }}</label>
          <div class="row" style="flex-wrap:nowrap"><input class="input" [id]="'p-' + k[0]" [(ngModel)]="profile.fields[k[0]]" [disabled]="!canProfile()">
            <label class="check nowrap"><input type="checkbox" [(ngModel)]="profile.confirmed[k[0]]" [disabled]="!canProfile()"> Confirmed</label></div></div>
      }
      @if (canProfile()) { <div><button class="btn btn-primary" (click)="saveProfile()">Save profile</button></div> }
    </div></div>
  }

  @if (tab() === 'audit') {
    <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>Source</th></tr></thead><tbody>
      @for (a of audit(); track a._id) { <tr><td class="nowrap small">{{ a.at | date: 'd MMM, h:mm a' }}</td><td>{{ a.actorName || 'System' }}</td><td><code>{{ a.action }}</code></td><td class="small">{{ a.target }}@if (a.detail) { · {{ a.detail }} }</td><td class="small muted">{{ a.source }}</td></tr> }
    </tbody></table></div></div>
  }`
})
export class SettingsPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  session = inject(SessionService);
  roles = ROLES; roleHelp = ROLE_HELP; profileKeys = PROFILE_KEYS;
  tab = signal('workspace'); ws = signal<Workspace | null>(null); members = signal<Member[]>([]); pending = signal(0); audit = signal<AuditEntry[]>([]);
  edit: Partial<Workspace> = {}; profile: Profile = { version: 0, fields: {}, confirmed: {} };
  inviteEmail = ''; inviteRole: Role = 'Editor';
  canSettings = computed(() => can(this.session.role(), 'settings.write'));
  canMembers = computed(() => can(this.session.role(), 'members.manage'));
  canProfile = computed(() => can(this.session.role(), 'profile.write'));
  tabs = computed(() => [['workspace', 'Workspace'], ['team', 'Team & roles'], ['profile', 'Business profile'], ...(this.canMembers() ? [['audit', 'Audit log']] : [])] as [string, string][]);
  industry = computed(() => INDUSTRIES.find((i) => i.key === this.ws()?.industry)?.name);

  async ngOnInit() {
    try {
      const [w, m, p] = await Promise.all([this.api.workspace(), this.api.members(), this.api.profile()]);
      this.setWs(w); this.members.set(m.members); this.pending.set(m.pendingInvitations); this.profile = { version: p.version, fields: { ...p.fields }, confirmed: { ...p.confirmed } };
      if (this.canMembers()) this.audit.set(await this.api.audit());
    } catch (e) { this.toast.error(e); }
  }
  private setWs(w: Workspace) { this.ws.set(w); this.edit = { name: w.name, timezone: w.timezone, approvalRequired: w.approvalRequired }; }

  async saveWs() {
    try { this.setWs(await this.api.updateWorkspace({ ...this.edit, version: this.ws()!.version })); this.toast.ok('Saved'); }
    catch (e) { this.toast.error(e); if (problemOf(e).code === 'version_conflict') this.setWs(await this.api.workspace()); }
  }
  async refreshMembers() { const m = await this.api.members(); this.members.set(m.members); this.pending.set(m.pendingInvitations); }
  async invite() {
    try { const r = await this.api.invite(this.inviteEmail.trim(), this.inviteRole); this.toast.ok(r.status === 'added' ? 'Added to the workspace' : 'Invitation recorded'); this.inviteEmail = ''; await this.refreshMembers(); }
    catch (e) { this.toast.error(e); }
  }
  async changeRole(m: Member, role: Role) {
    try { await this.api.changeRole(m.userId, role); this.toast.ok(`${m.name} is now ${role}. It applies at their next sign-in refresh (within 15 minutes).`); }
    catch (e) { this.toast.error(e); }
    await this.refreshMembers();
  }
  async remove(m: Member) {
    if (!confirm(`Remove ${m.name} from this workspace?`)) return;
    try { await this.api.removeMember(m.userId); this.toast.ok('Removed'); await this.refreshMembers(); } catch (e) { this.toast.error(e); }
  }
  async saveProfile() {
    const fields = Object.fromEntries(Object.entries(this.profile.fields).filter(([, v]) => v?.trim()));
    const confirmed = Object.fromEntries(Object.keys(fields).map((k) => [k, !!this.profile.confirmed[k]]));
    try { const p = await this.api.saveProfile({ version: this.profile.version, fields, confirmed }); this.profile = { version: p.version, fields: { ...p.fields }, confirmed: { ...p.confirmed } }; this.toast.ok('Profile saved'); }
    catch (e) { this.toast.error(e); }
  }
}
