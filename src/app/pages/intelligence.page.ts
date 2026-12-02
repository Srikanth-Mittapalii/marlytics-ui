import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { CHANNEL_NAMES, Heatmap, Recommendations, TopPost } from '../core/models';
import { ToastService } from '../core/toast.service';
import { EmptyState, MetricPipe } from './shared';

@Component({
  selector: 'mx-intelligence',
  standalone: true,
  imports: [FormsModule, DatePipe, MetricPipe, EmptyState],
  template: `
  <div class="page-head">
    <div><h1>Intelligence</h1><p class="sub">What is working, with the evidence behind every suggestion.</p></div>
    <div class="page-actions"><select class="select" style="width:auto" [(ngModel)]="days" (ngModelChange)="load()" aria-label="Period"><option [ngValue]="7">Last 7 days</option><option [ngValue]="30">Last 30 days</option><option [ngValue]="90">Last 90 days</option></select></div>
  </div>

  <div class="card"><div class="card-h"><h2 class="h3">Recommendations</h2></div><div class="card-b stack">
    @if (recs()?.status === 'insufficient_data') { <div class="alert alert-info">{{ recs()!.message }}</div> }
    @for (r of recs()?.items || []; track r.kind) {
      <div class="panel">
        <div class="row"><strong>{{ r.title }}</strong><span class="spacer"></span><span class="badge" [class.badge-success]="r.confidence === 'high'" [class.badge-warning]="r.confidence === 'low'">{{ r.confidence }} confidence</span></div>
        <div class="small">{{ r.detail }}</div>
        <div class="evidence small muted" style="margin-top:6px">Evidence: {{ r.evidence.sampleSize }} of {{ r.evidence.totalPosts }} posts · {{ r.evidence.value }}% vs baseline {{ r.evidence.baseline }}% (+{{ r.evidence.liftPercent }}%) · last {{ r.evidence.periodDays }} days</div>
      </div>
    }
  </div></div>

  <div class="card" style="margin-top:16px"><div class="card-h"><div><h2 class="h3">When your audience engages</h2><div class="sub">Average engagement rate by day and hour ({{ heat()?.timezone }}). Darker = better. Empty = no posts at that time.</div></div></div>
    <div class="card-b" style="overflow-x:auto">
      <div class="heat-grid" style="min-width:640px" role="table" aria-label="Engagement heatmap">
        <span></span>@for (h of hours; track h) { <span class="muted" style="text-align:center">{{ h % 3 === 0 ? h : '' }}</span> }
        @for (d of dows; track d) {
          <span class="muted">{{ d }}</span>
          @for (h of hours; track h) { <span class="hc" [style.background]="cellColor(d, h)" [title]="cellTitle(d, h)"></span> }
        }
      </div>
    </div></div>

  <div class="card" style="margin-top:16px"><div class="card-h"><h2 class="h3">Posts by engagement rate</h2></div>
    @if (top().length) {
      <div class="table-wrap"><table class="table"><thead><tr><th>Post</th><th>Channel</th><th>Category</th><th>Published</th><th>Reach</th><th>Views</th><th>Interactions</th><th>Eng. rate</th></tr></thead><tbody>
        @for (p of top(); track p.postId + p.channel) {
          <tr><td>{{ p.title }}</td><td>{{ names[p.channel] }}</td><td>{{ p.category }}</td><td class="nowrap">{{ p.publishedAt | date: 'd MMM' }}</td>
            <td [class.na]="p.metrics['reach'] === null">{{ p.metrics['reach'] | metric }}</td><td>{{ p.metrics['views'] | metric }}</td><td>{{ p.engagement | metric }}</td><td>{{ p.engagementRate | metric: 'pct' }}</td></tr>
        }</tbody></table></div>
    } @else { <mx-empty title="No data yet" text="Publish posts to see what performs best."></mx-empty> }
  </div>`
})
export class IntelligencePage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  names = CHANNEL_NAMES; days = 30;
  dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']; hours = Array.from({ length: 24 }, (_, i) => i);
  recs = signal<Recommendations | null>(null); heat = signal<Heatmap | null>(null); top = signal<TopPost[]>([]);
  private max = 1;

  ngOnInit() { void this.load(); }
  async load() {
    const r = await Promise.allSettled([this.api.recommendations(this.days), this.api.heatmap(this.days), this.api.topPosts(this.days)]);
    if (r[0].status === 'fulfilled') this.recs.set(r[0].value);
    if (r[1].status === 'fulfilled') { this.heat.set(r[1].value); this.max = Math.max(1, ...r[1].value.cells.map((c) => c.avgEngagementRate)); }
    if (r[2].status === 'fulfilled') this.top.set(r[2].value);
    if (r.some((x) => x.status === 'rejected')) this.toast.show('warning', 'Some insights could not load.');
  }
  private cell(d: string, h: number) { return this.heat()?.cells.find((c) => c.day === d && c.hour === h); }
  cellColor(d: string, h: number) { const c = this.cell(d, h); return c ? `color-mix(in srgb, var(--primary) ${Math.round(15 + 85 * (c.avgEngagementRate / this.max))}%, var(--surface-2))` : ''; }
  cellTitle(d: string, h: number) { const c = this.cell(d, h); return c ? `${d} ${h}:00 · ${c.avgEngagementRate}% avg · ${c.posts} post(s)` : `${d} ${h}:00 · no posts`; }
}
