import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { problemOf } from '../core/http';
import { can, CHANNEL_NAMES, Post } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState, relTime } from './shared';

@Component({
  selector: 'mx-approvals',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, EmptyState],
  template: `
  <div class="page-head"><div><h1>Approvals</h1><p class="sub">Posts waiting for a decision. You cannot approve your own post; another approver must.</p></div></div>
  @if (!canDecide()) { <div class="alert alert-info" style="margin-bottom:16px">Your role ({{ session.role() }}) can view the queue but not decide.</div> }
  <div class="stack">
    @for (p of posts(); track p._id) {
      <div class="card"><div class="card-b stack">
        <div class="row"><strong>{{ p.title }}</strong><span class="badge">{{ p.category }}</span><span class="spacer"></span><span class="small muted">by {{ p.createdByName }} · {{ rel(p.updatedAt) }}</span></div>
        <p style="white-space:pre-wrap">{{ p.caption }}</p>
        <div class="row small">@for (c of p.channels; track c) { <span class="chip">{{ names[c] }}</span> } @for (m of p.media; track $index) { <span class="chip">{{ m.type }} {{ m.ratio }}</span> }</div>
        @for (v of p.variants; track v.channel) { <div class="panel small"><strong>{{ names[v.channel] }} caption:</strong> {{ v.caption }}</div> }
        @if (canDecide()) {
          <div class="field"><label class="label" [for]="'note-' + p._id">Note to the author</label><textarea class="textarea" rows="2" [id]="'note-' + p._id" [(ngModel)]="notes[p._id]" placeholder="Required when requesting changes"></textarea></div>
          <div class="row">
            <button class="btn btn-success" (click)="decide(p, 'approve')" [disabled]="busy() === p._id || isOwn(p)" [title]="isOwn(p) ? 'You cannot approve your own post' : ''"><lucide-icon name="check" [size]="15"></lucide-icon> Approve</button>
            <button class="btn btn-danger" (click)="decide(p, 'request-changes')" [disabled]="busy() === p._id">Request changes</button>
            @if (isOwn(p)) { <span class="small muted">This is your post.</span> }
          </div>
        }
      </div></div>
    } @empty { <div class="card"><mx-empty title="All caught up" text="Nothing is waiting for approval."></mx-empty></div> }
  </div>`
})
export class ApprovalsPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  session = inject(SessionService);
  names = CHANNEL_NAMES; rel = relTime; notes: Record<string, string> = {};
  posts = signal<Post[]>([]); busy = signal<string | null>(null);
  canDecide = computed(() => can(this.session.role(), 'approvals.decide'));
  isOwn(p: Post) { return p.createdBy === this.session.user()?.id && !can(this.session.role(), 'content.publishWithoutApproval'); }

  async ngOnInit() { await this.load(); }
  async load() { try { this.posts.set(await this.api.approvals()); } catch (e) { this.toast.error(e); } }
  async decide(p: Post, action: 'approve' | 'request-changes') {
    this.busy.set(p._id);
    try {
      await this.api.action(p._id, action, { version: p.version, note: this.notes[p._id]?.trim() || undefined });
      this.toast.ok(action === 'approve' ? 'Approved. The author can now schedule it.' : 'Sent back with your note.');
      await this.load();
    } catch (e) { this.toast.show('error', problemOf(e).detail); if (problemOf(e).code === 'version_conflict') await this.load(); }
    finally { this.busy.set(null); }
  }
}
