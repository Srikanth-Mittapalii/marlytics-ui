import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { can, InboxSummary, Overview, Post, Recommendations } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState, MetricPipe, StatusBadge } from './shared';

@Component({
  selector: 'mx-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, MetricPipe, StatusBadge, DatePipe, EmptyState],
  template: `
  <div class="page-head">
    <div><h1>Good to see you, {{ firstName() }}</h1><p class="sub">Last {{ days }} days for {{ session.workspace()?.name }} · times in {{ ov()?.timezone }}</p></div>
    <div class="page-actions">
      <button class="btn" (click)="refresh()" [disabled]="loading()"><lucide-icon name="refresh-cw" [size]="15"></lucide-icon> Refresh metrics</button>
      @if (canWrite()) { <a class="btn btn-primary" routerLink="/app/studio"><lucide-icon name="plus" [size]="15"></lucide-icon> New post</a> }
    </div>
  </div>

  <div class="grid g-kpi" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
    <div class="card kpi"><span class="k-label">Reach</span><strong style="font-size:24px">{{ ov()?.totals?.['reach'] | metric }}</strong><span class="k-foot">{{ ov()?.posts || 0 }} published posts</span></div>
    <div class="card kpi"><span class="k-label">Views</span><strong style="font-size:24px">{{ ov()?.totals?.['views'] | metric }}</strong></div>
    <div class="card kpi"><span class="k-label">Engagement rate</span><strong style="font-size:24px">{{ ov()?.totals?.['engagementRate'] | metric: 'pct' }}</strong><span class="k-foot">{{ ov()?.totals?.['engagement'] | metric }} interactions</span></div>
    <div class="card kpi"><span class="k-label">{{ inbox()?.leadLabel || 'Leads' }}</span><strong style="font-size:24px">{{ inbox()?.leads ?? 0 }}</strong><span class="k-foot">{{ inbox()?.open ?? 0 }} open in inbox</span></div>
    <div class="card kpi"><span class="k-label">Median reply time</span><strong style="font-size:24px">{{ ov()?.replies?.medianResponseMinutes | metric: 'min' }}</strong><span class="k-foot">{{ ov()?.replies?.count || 0 }} {{ ov()?.replies?.count === 1 ? 'reply' : 'replies' }} sent</span></div>
  </div>

  <div class="grid g-2" style="margin-top:16px">
    <div class="card">
      <div class="card-h"><div><h2 class="h3">By channel</h2><div class="sub">"Not provided" means the network does not report that metric.</div></div></div>
      <div class="card-b">
        @if (ov()?.byChannel?.length) {
          <div class="table-wrap"><table class="table"><thead><tr><th>Channel</th><th>Posts</th><th>Reach</th><th>Views</th><th>Saves</th><th>Link clicks</th><th>Eng. rate</th></tr></thead><tbody>
            @for (c of ov()!.byChannel; track c.channel) {
              <tr><td>{{ c.name }}</td><td>{{ c.posts }}</td><td [class.na]="c['reach'] === null">{{ c['reach'] | metric }}</td><td>{{ c['views'] | metric }}</td>
                <td [class.na]="c['saves'] === null">{{ c['saves'] | metric }}</td><td [class.na]="c['linkClicks'] === null">{{ c['linkClicks'] | metric }}</td><td>{{ c['engagementRate'] | metric: 'pct' }}</td></tr>
            }</tbody></table></div>
        } @else { <mx-empty title="No published posts yet" text="Metrics appear here after your first post goes live."></mx-empty> }
      </div>
    </div>

    <div class="card">
      <div class="card-h"><div><h2 class="h3">Recommendations</h2><div class="sub">Every suggestion shows its evidence.</div></div><a class="btn btn-sm btn-ghost" routerLink="/app/intelligence">Open Intelligence</a></div>
      <div class="card-b stack">
        @if (recs()?.status === 'insufficient_data') {
          <div class="alert alert-info">{{ recs()!.message }}</div>
          <div class="progress" role="progressbar" [attr.aria-valuenow]="recs()!.have" [attr.aria-valuemax]="recs()!.needed"><span [style.width.%]="(recs()!.have! / recs()!.needed!) * 100"></span></div>
        }
        @for (r of recs()?.items || []; track r.kind) {
          <div class="panel"><strong>{{ r.title }}</strong><div class="small muted">{{ r.detail }}</div>
            <div class="small" style="margin-top:4px"><span class="badge">{{ r.confidence }} confidence</span> n = {{ r.evidence.sampleSize }} of {{ r.evidence.totalPosts }} · +{{ r.evidence.liftPercent }}%</div></div>
        }
        @if (recs()?.status === 'ok' && !recs()!.items.length) { <p class="muted small">No pattern beats your average yet. Keep publishing.</p> }
      </div>
    </div>
  </div>

  <div class="grid g-2" style="margin-top:16px">
    <div class="card">
      <div class="card-h"><h2 class="h3">Needs attention</h2><a class="btn btn-sm btn-ghost" routerLink="/app/inbox">Open inbox</a></div>
      <div class="card-b">
        <div class="grid g-3">
          <div class="panel"><div class="small muted">Urgent</div><strong style="font-size:20px">{{ inbox()?.urgent ?? 0 }}</strong></div>
          <div class="panel"><div class="small muted">Sensitive</div><strong style="font-size:20px">{{ inbox()?.sensitive ?? 0 }}</strong></div>
          <div class="panel"><div class="small muted">Awaiting approval</div><strong style="font-size:20px">{{ pendingApprovals() }}</strong></div>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-h"><h2 class="h3">Coming up</h2><a class="btn btn-sm btn-ghost" routerLink="/app/calendar">Calendar</a></div>
      <div class="card-b">
        @for (p of upcoming(); track p._id) {
          <div class="list-item row"><span style="min-width:0;flex:1"><strong>{{ p.title }}</strong><div class="small muted">{{ p.scheduledAt | date: 'EEE d MMM, h:mm a' }} · {{ p.channels.join(', ') }}</div></span><mx-status [status]="p.status"></mx-status></div>
        } @empty { <mx-empty title="Nothing scheduled" text="Approved posts you schedule show up here."></mx-empty> }
      </div>
    </div>
  </div>`
})
export class DashboardPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  session = inject(SessionService);
  days = 30;
  ov = signal<Overview | null>(null); recs = signal<Recommendations | null>(null); inbox = signal<InboxSummary | null>(null);
  upcoming = signal<Post[]>([]); pendingApprovals = signal(0); loading = signal(false);

  firstName() { return (this.session.user()?.name || '').split(' ')[0]; }
  canWrite() { return can(this.session.role(), 'content.write'); }

  ngOnInit() { void this.load(); }

  async load() {
    this.loading.set(true);
    // Each panel loads independently: one slow or failing service does not blank the whole dashboard.
    const results = await Promise.allSettled([
      this.api.overview(this.days).then((v) => this.ov.set(v)),
      this.api.recommendations(this.days).then((v) => this.recs.set(v)),
      this.api.inboxSummary().then((v) => this.inbox.set(v)),
      this.api.posts({ status: 'scheduled' }).then((v) => this.upcoming.set(v.sort((a, b) => (a.scheduledAt || '').localeCompare(b.scheduledAt || '')).slice(0, 6))),
      this.api.approvals().then((v) => this.pendingApprovals.set(v.length))
    ]);
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed) this.toast.show('warning', `${failed} panel(s) could not load. Showing what is available.`);
    this.loading.set(false);
  }

  async refresh() {
    try { await this.api.refreshMetrics(); await this.load(); this.toast.ok('Metrics refreshed'); } catch (e) { this.toast.error(e); }
  }
}
