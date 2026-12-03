import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { problemOf } from '../core/http';
import { ChannelKey, CHANNEL_NAMES, INDUSTRIES } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';

const CUSTOMER_TYPES = [
  { key: 'Business', hint: 'A company or local business (hospital, store, restaurant)' },
  { key: 'Marketing team', hint: 'An in-house team at a larger brand' },
  { key: 'Agency', hint: 'You manage marketing for clients' },
  { key: 'Creator', hint: 'Influencer or content creator' },
  { key: 'Personal brand', hint: 'Professional building an audience' }
];
const GOALS = ['More leads / enquiries', 'Brand awareness', 'Sales', 'Community engagement', 'Hiring', 'Event sign-ups'];
const PROFILE_FIELDS: [string, string, string][] = [
  ['about', 'What you do', 'Multi-speciality hospital with 24×7 emergency care'],
  ['audience', 'Who you want to reach', 'Families in Hyderabad, 25–55'],
  ['tone', 'Voice and tone', 'Warm, reassuring, no jargon'],
  ['contact', 'Contact (used in replies)', 'Call 040-0000-0000 or WhatsApp'],
  ['bookingLink', 'Booking or shop link', 'https://example.com/book'],
  ['hours', 'Opening hours', 'OPD 8am–8pm, emergency 24×7']
];

@Component({
  selector: 'mx-onboarding',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
  <div class="auth-wrap">
    <div class="card" style="width:min(720px,100%)"><div class="card-b" style="padding:32px">
      <div class="steps" aria-hidden="true">@for (s of [1,2,3,4]; track s) { <span [class.on]="step() >= s"></span> }</div>
      <p class="small muted">Step {{ step() }} of 4</p>

      @if (step() === 1) {
        <h1 style="font-size:22px">Tell us about your workspace</h1>
        <p class="muted">A workspace is one business, brand or personal profile. You can create more later.</p>
        <div class="stack" style="margin-top:16px">
          <div class="field"><label class="label" for="n">Workspace name</label><input id="n" class="input" [(ngModel)]="f.name" placeholder="e.g. ABC Hospital"></div>
          <div class="field"><span class="label">Which describes you best?</span>
            <div class="grid g-2">@for (c of customerTypes; track c.key) {
              <label class="card card-hover" style="padding:12px;cursor:pointer" [class.selected]="f.customerType === c.key">
                <input type="radio" name="ct" [value]="c.key" [(ngModel)]="f.customerType" class="sr-only"><strong>{{ c.key }}</strong><div class="small muted">{{ c.hint }}</div>
              </label>}
            </div>
          </div>
          <div class="field"><label class="label" for="ind">Industry</label>
            <select id="ind" class="select" [(ngModel)]="f.industry">@for (i of industries; track i.key) { <option [value]="i.key">{{ i.name }}</option> }</select>
            <div class="help">Sets your content categories, how comments are understood (e.g. appointment enquiries vs. purchase intent) and which questions always need a person.</div></div>
        </div>
      }

      @if (step() === 2) {
        <h1 style="font-size:22px">Region and goals</h1>
        <div class="form-grid" style="margin-top:16px">
          <div class="field"><label class="label" for="c">Country</label><input id="c" class="input" [(ngModel)]="f.country"></div>
          <div class="field"><label class="label" for="tz">Time zone</label><select id="tz" class="select" [(ngModel)]="f.timezone">@for (t of timezones; track t) { <option>{{ t }}</option> }</select></div>
          <div class="field"><label class="label" for="cur">Currency</label><select id="cur" class="select" [(ngModel)]="f.currency">@for (c of ['INR','USD','EUR','GBP','AED','SGD','AUD']; track c) { <option>{{ c }}</option> }</select></div>
          <div class="field"><label class="label" for="lang">Languages (comma separated)</label><input id="lang" class="input" [(ngModel)]="languages"></div>
        </div>
        <div class="field" style="margin-top:16px"><span class="label">Goals</span>
          <div class="row">@for (g of goals; track g) { <label class="chip" style="cursor:pointer"><input type="checkbox" [checked]="f.goals.includes(g)" (change)="toggleGoal(g)"> {{ g }}</label> }</div></div>
        <label class="switch" style="margin-top:16px"><input type="checkbox" [(ngModel)]="f.approvalRequired"><span class="track"></span>
          Posts need approval before publishing <span class="help">(recommended for teams and regulated industries)</span></label>
      }

      @if (step() === 3) {
        <h1 style="font-size:22px">Business profile</h1>
        <p class="muted">Reply drafts only use facts you confirm here. Nothing is invented. You can skip and fill this in later.</p>
        <div class="stack" style="margin-top:16px">
          @for (pf of profileFields; track pf[0]) {
            <div class="field"><label class="label" [for]="'pf-' + pf[0]">{{ pf[1] }}</label>
              <div class="row" style="flex-wrap:nowrap"><input class="input" [id]="'pf-' + pf[0]" [(ngModel)]="profile[pf[0]]" [placeholder]="pf[2]">
                <label class="check nowrap"><input type="checkbox" [(ngModel)]="confirmed[pf[0]]"> Confirmed</label></div></div>
          }
        </div>
      }

      @if (step() === 4) {
        <h1 style="font-size:22px">Connect your channels</h1>
        <p class="muted">Connect now or later from Channels. Development uses the simulated provider (no real posts are made).</p>
        <div class="grid g-2" style="margin-top:16px">
          @for (ch of channelKeys; track ch) {
            <div class="card" style="padding:14px"><div class="row"><strong>{{ names[ch] }}</strong><span class="spacer"></span>
              @if (connected().includes(ch)) { <span class="badge badge-success"><lucide-icon name="check" [size]="12"></lucide-icon> Connected</span> }
              @else { <button class="btn btn-sm" (click)="connect(ch)" [disabled]="busy()">Connect</button> }</div></div>
          }
        </div>
      }

      @if (error()) { <div class="alert alert-danger" role="alert" style="margin-top:16px">{{ error() }}</div> }
      <div class="row" style="margin-top:24px">
        @if (step() > 1 && step() < 4) { <button class="btn" (click)="step.set(step() - 1)">Back</button> }
        <span class="spacer"></span>
        @if (step() < 3) { <button class="btn btn-primary" [disabled]="!canNext()" (click)="step.set(step() + 1)">Continue</button> }
        @if (step() === 3) { <button class="btn btn-primary" [disabled]="busy()" (click)="create()">{{ busy() ? 'Creating…' : 'Create workspace' }}</button> }
        @if (step() === 4) { <button class="btn btn-primary" (click)="finish()">Go to dashboard</button> }
      </div>
    </div></div>
  </div>`
})
export class OnboardingPage {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private session = inject(SessionService);
  private router = inject(Router);
  private toast = inject(ToastService);
  customerTypes = CUSTOMER_TYPES; industries = INDUSTRIES; goals = GOALS; profileFields = PROFILE_FIELDS;
  channelKeys: ChannelKey[] = ['instagram', 'facebook', 'linkedin', 'youtube']; names = CHANNEL_NAMES;
  timezones = ['Asia/Kolkata', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney', 'UTC'];
  step = signal(1); busy = signal(false); error = signal(''); connected = signal<ChannelKey[]>([]);
  f = { name: '', customerType: 'Business', industry: 'healthcare', country: 'India', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', currency: 'INR', goals: [GOALS[0]] as string[], approvalRequired: true };
  languages = 'English';
  profile: Record<string, string> = {}; confirmed: Record<string, boolean> = {};

  constructor() { if (!this.timezones.includes(this.f.timezone)) this.timezones.unshift(this.f.timezone); }

  canNext() { return this.step() === 1 ? this.f.name.trim().length >= 2 : this.f.goals.length > 0 && !!this.f.country.trim(); }
  toggleGoal(g: string) { this.f.goals = this.f.goals.includes(g) ? this.f.goals.filter((x) => x !== g) : [...this.f.goals, g]; }

  async create() {
    this.busy.set(true); this.error.set('');
    try {
      const res = await this.api.createWorkspace({ ...this.f, languages: this.languages.split(',').map((s) => s.trim()).filter(Boolean) });
      this.session.setAccess(res.accessToken);
      this.session.selectWorkspace(res.workspace._id);
      await this.auth.loadMe();
      const fields = Object.fromEntries(Object.entries(this.profile).filter(([, v]) => v?.trim()));
      if (Object.keys(fields).length) await this.api.saveProfile({ version: 0, fields, confirmed: Object.fromEntries(Object.keys(fields).map((k) => [k, !!this.confirmed[k]])) });
      this.step.set(4);
    } catch (e) { const p = problemOf(e); this.error.set(p.errors?.join(' · ') || p.detail); } finally { this.busy.set(false); }
  }

  /** Simulated OAuth round trip: start (server issues single-use state) → consent (simulated) → complete. */
  async connect(ch: ChannelKey) {
    this.busy.set(true);
    try {
      const s = await this.api.startConnect(ch);
      if (s.interactive) { window.location.assign(s.authorizeUrl); return; }
      await this.api.completeConnect(s.state, `sim_${crypto.randomUUID().slice(0, 12)}`);
      this.connected.update((l) => [...l, ch]);
      this.toast.ok(`${this.names[ch]} connected`);
    } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }

  finish() { void this.router.navigateByUrl('/app/dashboard'); }
}
