import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { can, CHANNEL_NAMES, Job } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState, relTime, StatusBadge } from './shared';

@Component({
  selector: 'mx-queue',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, StatusBadge, EmptyState],
  template: `
  <div class="page-head">
    <div><h1>Publishing queue</h1><p class="sub">One job per post and channel. Temporary network errors retry automatically with backoff; permanent ones wait for you.</p></div>
    <div class="page-actions">
      <select class="select" style="width:auto" [(ngModel)]="state" (ngModelChange)="load()" aria-label="Filter by state"><option value="">All states</option><option value="queued">Queued</option><option value="running">Running</option><option value="failed">Failed</option><option value="published">Published</option></select>
      <button class="btn" (click)="load()"><lucide-icon name="refresh-cw" [size]="15"></lucide-icon> Refresh</button>
    </div>
  </div>
  <div class="card"><div class="table-wrap">
    <table class="table"><thead><tr><th>Post</th><th>Channel</th><th>State</th><th>Attempts</th><th>Detail</th><th>Updated</th><th></th></tr></thead><tbody>
      @for (j of jobs(); track j._id) {
        <tr>
          <td><a [routerLink]="['/app/studio', j.postId]">Open post</a></td>
          <td>{{ names[j.channel] }}</td>
          <td><mx-status [status]="j.state"></mx-status></td>
          <td>{{ j.attempts }}</td>
          <td class="small">@if (j.lastError) { <span [class.issue-error]="j.errorKind === 'permanent'">{{ j.errorKind === 'permanent' ? 'Rejected: ' : 'Retrying: ' }}{{ j.lastError }}</span> } @else if (j.state === 'queued' && j.attempts) { <span class="muted">next try {{ rel(j.nextAttemptAt) }}</span> }</td>
          <td class="small muted nowrap">{{ rel(j.updatedAt) }}</td>
          <td class="nowrap">@if (canWrite() && j.state === 'failed') { <button class="btn btn-sm" (click)="retry(j)">Retry</button> }
            @if (canWrite() && j.state === 'queued') { <button class="btn btn-sm btn-ghost" (click)="cancel(j)">Cancel</button> }</td>
        </tr>
      }
    </tbody></table>
    @if (!jobs().length) { <mx-empty title="Nothing in the queue" text="Jobs appear when a scheduled post's time arrives."></mx-empty> }
  </div></div>`
})
export class QueuePage implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private session = inject(SessionService);
  names = CHANNEL_NAMES; rel = relTime; state = '';
  jobs = signal<Job[]>([]);
  private timer?: ReturnType<typeof setInterval>;
  canWrite() { return can(this.session.role(), 'content.write'); }

  ngOnInit() { void this.load(); this.timer = setInterval(() => void this.load(true), 5000); }
  ngOnDestroy() { clearInterval(this.timer); }
  async load(quiet = false) { try { this.jobs.set(await this.api.jobs({ state: this.state || undefined })); } catch (e) { if (!quiet) this.toast.error(e); } }
  async retry(j: Job) { try { await this.api.retryJob(j._id); this.toast.ok('Retry queued'); await this.load(); } catch (e) { this.toast.error(e); } }
  async cancel(j: Job) { try { await this.api.cancelJob(j._id); this.toast.ok('Cancelled'); await this.load(); } catch (e) { this.toast.error(e); } }
}
