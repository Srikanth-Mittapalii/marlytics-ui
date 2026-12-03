import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { ChannelKey } from '../core/models';
import { problemOf } from '../core/http';
import { ToastService } from '../core/toast.service';

interface Brand { name: string; color: string; icon: string; login: string; demo: string; password: string; permissions: string[] }
const BRANDS: Record<string, Brand> = {
  instagram: {
    name: 'Instagram', color: 'linear-gradient(45deg,#f09433,#dc2743,#bc1888)', icon: 'instagram', login: 'Log in to Instagram',
    demo: 'abc_hospital, tones_tshirts or riya_creates', password: 'DemoInsta#1',
    permissions: ['View your profile and account details', 'Publish posts and media to your account', 'Read and reply to comments on your posts', 'View insights (reach, views, engagement)']
  },
  facebook: {
    name: 'Facebook', color: '#1877f2', icon: 'facebook', login: 'Log in to Facebook',
    demo: 'abc_hospital_page or tones_page', password: 'DemoSocial#1',
    permissions: ['See the Pages you manage', 'Publish posts to your Page', 'Read and reply to comments on your Page', 'View Page insights']
  },
  linkedin: {
    name: 'LinkedIn', color: '#0a66c2', icon: 'linkedin', login: 'Sign in to LinkedIn',
    demo: 'abc_hospital_co or tones_co', password: 'DemoSocial#1',
    permissions: ['See the Company Pages you administer', 'Publish posts on behalf of your Company Page', 'Read and reply to comments', 'View Page analytics']
  },
  youtube: {
    name: 'YouTube', color: '#ff0000', icon: 'youtube', login: 'Sign in with Google',
    demo: 'abc_hospital_tv or tones_channel', password: 'DemoSocial#1',
    permissions: ['See your YouTube channel', 'Upload videos and manage your uploads', 'Read and reply to comments on your videos', 'View channel analytics']
  }
};

/**
 * Simulated sign-in and permission screens for every channel. Shown when the API has no real developer app configured for
 * the channel (Instagram can use a real Meta app via INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET; then the browser goes to instagram.com).
 * Sign-in is validated by the API against demo accounts. Never enter a real password here.
 */
@Component({
  selector: 'mx-oauth-consent',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  template: `
  <div class="auth-wrap">
    <div class="card auth-card"><div class="card-b stack" style="padding:32px">
      <div class="brand"><span class="brand-mark" [style.background]="brand.color"><lucide-icon [name]="brand.icon" [size]="17"></lucide-icon></span>{{ brand.name }} <span class="badge badge-muted">Simulated</span></div>
      @if (step() === 1) {
        <div><h1 style="font-size:22px">{{ brand.login }}</h1><p class="muted small">to connect your account to Marlytics.</p></div>
        <div class="alert alert-info small"><div>Demo only. Use <strong>{{ brand.demo }}</strong> with password <strong>{{ brand.password }}</strong>. Never enter a real password.</div></div>
        @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
        <form class="stack" (ngSubmit)="signIn()" #f="ngForm">
          <div class="field"><label class="label" for="u">Username</label><input class="input" id="u" name="demo_handle" autocomplete="off" required [(ngModel)]="username"></div>
          <div class="field"><label class="label" for="p">Password</label><input class="input" id="p" name="demo_secret" type="password" autocomplete="new-password" required [(ngModel)]="password"></div>
          <button class="btn btn-primary btn-lg" type="submit" [disabled]="busy() || f.invalid">{{ busy() ? 'Checking…' : 'Continue' }}</button>
          <button class="btn" type="button" (click)="cancel()">Cancel</button>
        </form>
      } @else {
        <div><h1 style="font-size:22px">Allow Marlytics to access {{ username }}?</h1><p class="muted small">Marlytics is requesting these permissions:</p></div>
        <ul class="stack small" style="padding-left:18px;margin:0">
          @for (p of brand.permissions; track p) { <li>{{ p }}</li> }
        </ul>
        @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
        <button class="btn btn-primary btn-lg" (click)="decide(true)" [disabled]="busy()">{{ busy() ? 'Connecting…' : 'Allow' }}</button>
        <button class="btn" (click)="decide(false)" [disabled]="busy()">Deny</button>
      }
    </div></div>
  </div>`
})
export class OAuthConsentPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  channel: ChannelKey = 'instagram'; brand = BRANDS['instagram'];
  state = ''; username = ''; password = '';
  step = signal(1); busy = signal(false); error = signal('');

  ngOnInit() {
    const ch = this.route.snapshot.paramMap.get('channel') || '';
    this.state = this.route.snapshot.queryParamMap.get('state') || '';
    if (!BRANDS[ch] || !this.state) { void this.router.navigateByUrl('/app/channels'); return; }
    this.channel = ch as ChannelKey; this.brand = BRANDS[ch];
  }

  async signIn() {
    this.busy.set(true); this.error.set('');
    try { await this.api.simulatedConsent(this.channel, this.state, this.username, this.password, false); this.step.set(2); }
    catch (e) { this.error.set(problemOf(e).detail); } finally { this.busy.set(false); }
  }

  async decide(allow: boolean) {
    if (!allow) return this.cancel();
    this.busy.set(true); this.error.set('');
    try {
      const r = await this.api.simulatedConsent(this.channel, this.state, this.username, this.password, true);
      // Same shape as the real redirect back from the network.
      void this.router.navigate(['/oauth/callback'], { queryParams: { code: r.code, state: this.state } });
    } catch (e) { this.error.set(problemOf(e).detail); this.busy.set(false); }
  }

  cancel() { void this.router.navigate(['/oauth/callback'], { queryParams: { error: 'access_denied', state: this.state } }); }
}

/** Where the network (or the simulated screen) sends the browser back to. Completes the connection, then returns to Channels. */
@Component({
  selector: 'mx-oauth-callback',
  standalone: true,
  template: `<div class="auth-wrap"><div class="card auth-card"><div class="card-b stack" style="padding:32px">
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> <button class="btn btn-primary" (click)="back()">Back to Channels</button> }
    @else { <p class="muted">Finishing your connection…</p> }
  </div></div></div>`
})
export class OAuthCallbackPage implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  error = signal('');

  async ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    const code = q.get('code'), state = q.get('state');
    if (q.get('error')) { this.toast.error({ error: { detail: 'The connection was cancelled.' } }); return this.back(); }
    if (!code || !state) { this.error.set('This link is missing its authorisation details. Start again from Channels.'); return; }
    try {
      const acc = await this.api.completeConnect(state, code);
      this.toast.ok(`${acc.displayName} connected`);
      this.back();
    } catch (e) { this.error.set(problemOf(e).detail); }
  }

  back() { void this.router.navigateByUrl('/app/channels'); }
}
