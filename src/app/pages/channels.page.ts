import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { can, ChannelAccount, ChannelCapability, ChannelKey } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'mx-channels',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
  <div class="page-head"><div><h1>Channels</h1><p class="sub">Connect the networks you publish to. Access tokens are encrypted and never shown in the app.</p></div></div>
  @if (!canManage()) { <div class="alert alert-info" style="margin-bottom:16px">Only Owners and Admins can connect or disconnect channels.</div> }
  <div class="grid g-2">
    @for (c of caps(); track c.key) {
      <div class="card"><div class="card-b stack">
        <div class="row"><strong>{{ c.name }}</strong><span class="badge badge-primary">MVP</span><span class="spacer"></span>
          @if (account(c.key); as a) { <span class="badge badge-success"><lucide-icon name="check" [size]="12"></lucide-icon> Connected</span> }
          @else { <span class="badge badge-muted">Not connected</span> }
        </div>
        <div class="small muted">Publishing: {{ c.publish }}. {{ c.note }}</div>
        <div class="row small">@for (m of metricList(c); track m[0]) { <span class="chip" [class.na]="!m[1]" [title]="m[1] ? 'Provided' : 'Not provided by this channel'">{{ m[0] }}{{ m[1] ? '' : ' — n/a' }}</span> }</div>
        @if (account(c.key); as a) {
          <div class="panel row small"><span>{{ a.displayName }} · token renews in {{ a.tokenExpiresInDays }} days</span><span class="spacer"></span>
            @if (canManage()) { <button class="btn btn-sm btn-danger" (click)="disconnect(a)" [disabled]="busy()">Disconnect</button> }</div>
        } @else if (canManage()) {
          <button class="btn btn-primary" (click)="connect(c.key)" [disabled]="busy()">Connect {{ c.name.split(' ')[0] }}</button>
        }
      </div></div>
    }
  </div>
  <h2 class="h3" style="margin:24px 0 8px">Coming later</h2>
  <div class="row">@for (l of later(); track l.name) { <span class="badge badge-muted">{{ l.name }} · {{ l.phase }}</span> }</div>`
})
export class ChannelsPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private session = inject(SessionService);
  caps = signal<ChannelCapability[]>([]); later = signal<{ name: string; phase: string }[]>([]); accounts = signal<ChannelAccount[]>([]); busy = signal(false);
  canManage = computed(() => can(this.session.role(), 'channels.manage'));

  async ngOnInit() {
    try {
      const [c, a] = await Promise.all([this.api.capabilities(), this.api.accounts()]);
      this.caps.set(c.mvp); this.later.set(c.later); this.accounts.set(a);
    } catch (e) { this.toast.error(e); }
  }

  account(k: ChannelKey) { return this.accounts().find((a) => a.channel === k && a.status === 'connected'); }
  metricList(c: ChannelCapability) { return Object.entries(c.metrics).filter(([k]) => k !== 'demographics'); }

  async connect(ch: ChannelKey) {
    this.busy.set(true);
    try {
      const s = await this.api.startConnect(ch);
      // Instagram: send the browser to the sign-in and permission screen; it returns to /oauth/callback, which completes the connection.
      if (s.interactive) { window.location.assign(s.authorizeUrl); return; }
      await this.api.completeConnect(s.state, `sim_${crypto.randomUUID().slice(0, 12)}`);
      this.accounts.set(await this.api.accounts());
      this.toast.ok('Channel connected');
    } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }

  async disconnect(a: ChannelAccount) {
    if (!confirm(`Disconnect ${a.displayName}? Scheduled posts for this channel will fail until you reconnect.`)) return;
    this.busy.set(true);
    try { await this.api.disconnect(a._id); this.accounts.set(await this.api.accounts()); this.toast.ok('Disconnected'); }
    catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }
}
