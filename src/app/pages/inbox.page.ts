import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { problemOf } from '../core/http';
import { can, CHANNEL_NAMES, Comment, InboxSummary } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState, relTime, StatusBadge } from './shared';

@Component({
  selector: 'mx-inbox',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, StatusBadge, EmptyState],
  template: `
  <div class="page-head">
    <div><h1>Engagement inbox</h1><p class="sub">Comments from every channel, understood with your industry's intents. Nothing is sent without a person approving it.</p></div>
    <div class="page-actions">@if (canReply()) { <button class="btn" (click)="sync()" [disabled]="busy()"><lucide-icon name="refresh-cw" [size]="15"></lucide-icon> Check for new comments</button> }</div>
  </div>
  <div class="row" style="margin-bottom:12px">
    <div class="seg" role="tablist">
      @for (t of tabs; track t[0]) { <button role="tab" [attr.aria-selected]="tab() === t[0]" (click)="setTab(t[0])">{{ t[1] }}@if (count(t[0]) !== null) { <span class="badge" style="margin-left:6px">{{ count(t[0]) }}</span> }</button> }
    </div>
    <span class="spacer"></span>
    @if (summary(); as s) { <span class="small muted">{{ s.leadLabel }}: {{ s.leads }} · average reply {{ s.avgResponseMinutes === null ? 'not yet measured' : s.avgResponseMinutes + ' min' }}</span> }
  </div>
  <div style="display:grid;grid-template-columns:minmax(260px,380px) minmax(0,1fr);gap:16px;align-items:start" class="split">
    <div class="card"><div class="list" style="max-height:72vh;overflow:auto">
      @for (c of comments(); track c._id) {
        <button class="list-item list-btn" style="display:block;width:100%;text-align:left;border:0;background:none" [style.background]="c._id === sel()?._id ? 'var(--primary-soft)' : ''" (click)="select(c)">
          <div class="row small"><strong>{{ c.author }}</strong><span class="muted">{{ names[c.channel] }} · {{ rel(c.at) }}</span><span class="spacer"></span><mx-status [status]="c.status"></mx-status></div>
          <div style="margin:4px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ c.text }}</div>
          <div class="row small">
            <span class="badge" [class.badge-success]="c.lead">{{ c.intentLabel }}</span>
            @if (c.sensitive) { <span class="badge badge-danger"><lucide-icon name="shield-alert" [size]="12"></lucide-icon> Sensitive</span> }
            @if (c.urgent && c.status !== 'replied') { <span class="badge badge-warning">Urgent</span> }
          </div>
        </button>
      } @empty { <mx-empty title="No comments here" text="New comments arrive after your posts are published."></mx-empty> }
    </div></div>

    <div class="card">@if (sel(); as c) { <div class="card-b stack">
      <div class="row"><strong>{{ c.author }}</strong><span class="muted small">on "{{ c.postTitle }}" · {{ names[c.channel] }}</span></div>
      <blockquote class="panel" style="margin:0">{{ c.text }}</blockquote>
      <div class="small muted">Detected: <strong>{{ c.intentLabel }}</strong> ({{ (c.confidence * 100).toFixed(0) }}%) · sentiment {{ c.sentiment }}@if (c.matched.length) { · matched "{{ c.matched.join('", "') }}" }</div>
      @if (c.sensitive) { <div class="alert alert-danger"><lucide-icon name="shield-alert" [size]="15"></lucide-icon> Sensitive question. Automatic drafts are switched off. A person must write the reply, ideally inviting them to contact you privately.</div> }

      @if (c.status === 'replied') {
        <div class="alert alert-success"><strong>Replied by {{ c.reply?.sentBy }}</strong> after {{ c.reply?.responseMinutes }} min: {{ c.reply?.text }}</div>
      } @else if (c.status !== 'resolved') {
        @if (canReply()) {
          <div class="field"><label class="label" for="reply">Reply</label>
            <textarea id="reply" class="textarea" rows="4" [(ngModel)]="text" [placeholder]="c.sensitive ? 'Write the reply yourself' : 'Write a reply, or generate a draft from your business profile'"></textarea>
            @if (c.draft?.missingFacts?.length) { <div class="help issue-warning">Missing confirmed facts: {{ c.draft!.missingFacts.join(', ') }}. Add them in Settings → Business profile or edit the placeholders.</div> }</div>
          <div class="row">
            @if (!c.sensitive) { <button class="btn" (click)="draft()" [disabled]="busy()"><lucide-icon name="sparkles" [size]="15"></lucide-icon> Draft from profile</button> }
            <button class="btn" (click)="saveOwn()" [disabled]="busy() || text.trim().length < 2">Save my reply</button>
          </div>
        }
        @if (c.status === 'drafted') {
          <div class="panel small">Draft ({{ c.draft?.by === 'human' ? 'written by a person' : 'template' }}): {{ c.draft?.text }}</div>
          @if (canSend()) { <button class="btn btn-primary" (click)="send()" [disabled]="busy()"><lucide-icon name="send" [size]="15"></lucide-icon> Approve and send</button> }
          @else { <p class="small muted">An Approver, Admin or Owner sends replies.</p> }
        }
        @if (canReply()) {
          <div class="row small" style="border-top:1px solid var(--border);padding-top:12px">
            <label for="fix">Wrong label?</label>
            <select id="fix" class="select select-sm" style="width:auto" [(ngModel)]="fix"><option value="">Correct intent…</option>@for (i of intentOptions(); track i) { <option [value]="i">{{ i }}</option> }</select>
            <button class="btn btn-sm" [disabled]="!fix" (click)="correct()">Save</button>
            <span class="spacer"></span><button class="btn btn-sm btn-ghost" (click)="resolve()">Mark resolved</button>
          </div>
        }
      }
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    </div> } @else { <mx-empty title="Select a comment" text="Pick a comment on the left to read and reply."></mx-empty> }</div>
  </div>`
})
export class InboxPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private session = inject(SessionService);
  names = CHANNEL_NAMES; rel = relTime;
  tabs: [string, string][] = [['open', 'Open'], ['leads', 'Leads'], ['urgent', 'Urgent'], ['done', 'Done']];
  tab = signal('open'); comments = signal<Comment[]>([]); sel = signal<Comment | null>(null); summary = signal<InboxSummary | null>(null);
  busy = signal(false); error = signal(''); text = ''; fix = '';
  canReply = computed(() => can(this.session.role(), 'engagement.reply'));
  canSend = computed(() => can(this.session.role(), 'engagement.send'));
  intentOptions = computed(() => ['medical', 'appointment', 'service', 'insurance', 'info', 'purchase', 'price', 'product', 'delivery', 'returns', 'demo', 'pricing', 'support', 'admission', 'fees', 'reservation', 'allergy', 'visit', 'loan', 'collaboration', 'sponsorship', 'enquiry', 'complaint', 'praise', 'spam']);

  ngOnInit() { void this.load(); }
  setTab(t: string) { this.tab.set(t); this.sel.set(null); void this.load(); }
  count(t: string) { const s = this.summary(); if (!s) return null; return t === 'open' ? s.open : t === 'leads' ? s.leads : t === 'urgent' ? s.urgent : null; }

  async load() {
    const q = this.tab() === 'leads' ? { lead: 'true' } : this.tab() === 'urgent' ? { urgent: 'true', status: 'new,drafted' } : this.tab() === 'done' ? { status: 'replied,resolved' } : { status: 'new,drafted' };
    try {
      const [list, s] = await Promise.all([this.api.comments(q), this.api.inboxSummary()]);
      this.comments.set(list); this.summary.set(s);
      if (this.sel()) this.sel.set(list.find((c) => c._id === this.sel()!._id) || null);
    } catch (e) { this.toast.error(e); }
  }

  select(c: Comment) { this.sel.set(c); this.text = c.draft?.text || ''; this.error.set(''); this.fix = ''; }

  private async act(fn: () => Promise<Comment>, ok: string) {
    this.busy.set(true); this.error.set('');
    try { const c = await fn(); this.sel.set(c); this.text = c.draft?.text || this.text; this.toast.ok(ok); await this.load(); }
    catch (e) { const p = problemOf(e); this.error.set(p.detail + (p['missingFacts' as keyof typeof p] ? '' : '')); }
    finally { this.busy.set(false); }
  }

  draft() { return this.act(() => this.api.draft(this.sel()!._id), 'Draft ready. Review it before sending.'); }
  saveOwn() { return this.act(() => this.api.draft(this.sel()!._id, this.text.trim()), 'Reply saved for approval'); }
  send() { return this.act(() => this.api.send(this.sel()!._id, this.sel()!.version), 'Reply sent'); }
  resolve() { return this.act(() => this.api.triage(this.sel()!._id, { version: this.sel()!.version, resolved: true }), 'Marked resolved'); }
  correct() { return this.act(() => this.api.triage(this.sel()!._id, { version: this.sel()!.version, correctedIntent: this.fix }), 'Label corrected. Thanks, this helps future suggestions.'); }

  async sync() {
    this.busy.set(true);
    try { const r = await this.api.sync(); this.toast.ok(`${r.newComments} new comment(s)`); await this.load(); } catch (e) { this.toast.error(e); } finally { this.busy.set(false); }
  }
}
