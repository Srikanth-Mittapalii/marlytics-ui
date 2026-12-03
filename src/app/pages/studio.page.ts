import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { problemOf } from '../core/http';
import { can, CATEGORIES, CHANNEL_NAMES, ChannelKey, Issue, Media, Post, PostInput } from '../core/models';
import { SessionService } from '../core/session.service';
import { ToastService } from '../core/toast.service';
import { EmptyState, relTime, StatusBadge } from './shared';

const EDITABLE = ['draft', 'changes_requested'];

@Component({
  selector: 'mx-studio',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, StatusBadge, DatePipe, EmptyState],
  template: `
  <div class="page-head">
    <div><h1>Content Studio</h1><p class="sub">Write once, adapt per channel, check every network's rules before you submit.</p></div>
    <div class="page-actions"><button class="btn btn-primary" (click)="newPost()"><lucide-icon name="plus" [size]="15"></lucide-icon> New post</button></div>
  </div>
  <div class="split" style="display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:16px;align-items:start">
    <div class="card"><div class="card-h"><h2 class="h3">Posts</h2>
      <select class="select select-sm" style="width:auto" [(ngModel)]="filter" (ngModelChange)="loadList()" aria-label="Filter posts">
        <option value="">All</option><option value="draft,changes_requested">Drafts</option><option value="in_review">In review</option><option value="approved,scheduled">Ready / scheduled</option><option value="published,partially_published,failed">Published</option>
      </select></div>
      <div class="card-b list" style="max-height:70vh;overflow:auto">
        @for (p of list(); track p._id) {
          <a class="list-item list-btn" [routerLink]="['/app/studio', p._id]" [attr.aria-current]="p._id === id() ? 'true' : null" style="display:block;text-decoration:none;color:inherit" [style.background]="p._id === id() ? 'var(--primary-soft)' : ''">
            <div class="row"><strong style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ p.title || 'Untitled' }}</strong><mx-status [status]="p.status"></mx-status></div>
            <div class="small muted">{{ p.channels.join(' · ') }} · {{ rel(p.updatedAt) }}</div>
          </a>
        } @empty { <mx-empty title="No posts yet" text="Create your first post."></mx-empty> }
      </div>
    </div>

    <div class="card"><div class="card-b stack">
      @if (post(); as p) { <div class="row"><mx-status [status]="p.status"></mx-status><span class="small muted">v{{ p.version }} · by {{ p.createdByName }}</span>
        @if (p.scheduledAt) { <span class="small muted">· {{ p.status === 'scheduled' ? 'Scheduled' : 'Planned' }} {{ p.scheduledAt | date: 'EEE d MMM, h:mm a' }}</span> }</div>
        @if (p.approval?.note) { <div class="alert" [class.alert-warning]="p.status === 'changes_requested'" [class.alert-info]="p.status !== 'changes_requested'"><strong>{{ p.approval!.decidedByName }}:</strong> {{ p.approval!.note }}</div> }
      }
      <fieldset [disabled]="!editable()" style="border:0;padding:0;margin:0" class="stack">
        <div class="field"><label class="label" for="t">Title</label><input id="t" class="input" [(ngModel)]="form.title" (ngModelChange)="changed()" maxlength="300"></div>
        <div class="form-grid">
          <div class="field"><label class="label" for="cat">Category</label><select id="cat" class="select" [(ngModel)]="form.category" (ngModelChange)="changed()">@for (c of categories(); track c) { <option>{{ c }}</option> }</select></div>
          <div class="field"><label class="label" for="lnk">Link (optional)</label><input id="lnk" class="input" type="url" [(ngModel)]="form.link" (ngModelChange)="changed()" placeholder="https://"></div>
        </div>
        <div class="field"><span class="label">Channels</span>
          <div class="row">@for (ch of channelKeys; track ch) { <label class="chip" style="cursor:pointer"><input type="checkbox" [checked]="form.channels.includes(ch)" (change)="toggleChannel(ch)"> {{ names[ch] }}</label> }</div></div>
        <div class="field"><label class="label" for="cap">Caption <span class="help">({{ form.caption.length }} characters)</span></label><textarea id="cap" class="textarea" rows="5" [(ngModel)]="form.caption" (ngModelChange)="changed()"></textarea></div>
        @for (ch of form.channels; track ch) {
          <details [open]="!!variant(ch)"><summary class="small">Different caption for {{ names[ch] }}</summary>
            <textarea class="textarea" rows="3" [ngModel]="variant(ch)" (ngModelChange)="setVariant(ch, $event)" [attr.aria-label]="'Caption for ' + names[ch]"></textarea></details>
        }
        <div class="field"><span class="label">Media</span>
          @for (m of form.media; track $index) { <div class="panel row small">
            @if (m.mediaId) { <img [src]="'/api/media/files/' + m.mediaId" alt="" width="48" height="48" style="object-fit:cover;border-radius:6px"> }
            <span>{{ m.type }} · {{ m.name }} · {{ m.ratio }} · {{ m.sizeMB }} MB</span><span class="spacer"></span><button class="btn btn-sm btn-ghost" type="button" (click)="removeMedia($index)" aria-label="Remove media"><lucide-icon name="x" [size]="14"></lucide-icon></button></div> }
          @if (editable()) {
            <div class="row"><label class="btn btn-sm btn-primary" style="cursor:pointer">{{ uploading() ? 'Uploading…' : 'Upload image' }}
              <input type="file" accept="image/jpeg,image/png" style="display:none" [disabled]="uploading()" (change)="upload($event)" aria-label="Upload image"></label>
              <span class="help">JPEG or PNG, up to 8 MB. Instagram publishes JPEG only.</span></div>
          }
          <div class="row"><select class="select select-sm" style="width:auto" [(ngModel)]="newMedia.type" aria-label="Media type"><option value="image">Image</option><option value="video">Video</option></select>
            <select class="select select-sm" style="width:auto" [(ngModel)]="newMedia.ratio" aria-label="Aspect ratio">@for (r of ratios; track r) { <option>{{ r }}</option> }</select>
            <input class="input input-sm" style="width:90px" type="number" min="0" step="0.5" [(ngModel)]="newMedia.sizeMB" aria-label="Size in MB">
            <button class="btn btn-sm" type="button" (click)="addMedia()">Add media</button></div>
          <div class="help">Images are uploaded and published. Videos are not uploaded in this release; they are described by type, ratio and size so channel rules can be checked.</div></div>
      </fieldset>

      <div class="panel stack" aria-live="polite">
        <strong class="small">Channel checks</strong>
        @for (i of issues(); track i.channel + i.code) { <div class="small issue-{{ i.level }}"><lucide-icon [name]="i.level === 'error' ? 'triangle-alert' : 'check'" [size]="13"></lucide-icon> {{ i.channel === 'post' ? 'Post' : chName(i.channel) }}: {{ i.message }}</div> }
        @empty { <div class="small" style="color:var(--success)"><lucide-icon name="check" [size]="13"></lucide-icon> Ready for every selected channel.</div> }
      </div>

      @if (post()?.channelStatus && hasChannelStatus()) {
        <div class="panel stack"><strong class="small">Publishing</strong>
          @for (e of channelStates(); track e[0]) { <div class="small row"><span style="min-width:90px">{{ chName(e[0]) }}</span><mx-status [status]="e[1].state"></mx-status><span class="muted">{{ e[1].error }}</span></div> }
          <a class="small" routerLink="/app/queue">Open publishing queue</a></div>
      }

      <div class="row">
        @if (editable()) {
          <button class="btn" (click)="save()" [disabled]="busy() || !form.title.trim()">Save draft</button>
          @if (post()) { <button class="btn btn-primary" (click)="submit()" [disabled]="busy() || hasErrors()">{{ approvalNeeded() ? 'Submit for approval' : 'Mark ready' }}</button> }
          @if (post()) { <button class="btn btn-ghost btn-danger" (click)="remove()" [disabled]="busy()"><lucide-icon name="trash-2" [size]="15"></lucide-icon> Delete</button> }
        }
        @if (post()?.status === 'approved' || post()?.status === 'scheduled') {
          <input class="input" style="width:auto" type="datetime-local" [(ngModel)]="when" aria-label="Publish time">
          <button class="btn btn-primary" (click)="schedule()" [disabled]="busy()"><lucide-icon name="clock" [size]="15"></lucide-icon> {{ when ? 'Schedule' : 'Publish now' }}</button>
          @if (post()?.status === 'scheduled') { <button class="btn" (click)="unschedule()" [disabled]="busy()">Unschedule</button> }
        }
      </div>
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    </div></div>
  </div>`
})
export class StudioPage implements OnDestroy {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  session = inject(SessionService);
  id = input<string>();
  names = CHANNEL_NAMES; channelKeys: ChannelKey[] = ['instagram', 'facebook', 'linkedin', 'youtube']; ratios = ['1:1', '4:5', '16:9', '9:16', '1.91:1'];
  list = signal<Post[]>([]); post = signal<Post | null>(null); issues = signal<Issue[]>([]); busy = signal(false); error = signal('');
  filter = ''; when = '';
  form: PostInput = this.blank();
  newMedia: Media = { type: 'image', name: '', ratio: '1:1', sizeMB: 2 };
  private timer?: ReturnType<typeof setTimeout>;

  categories = computed(() => CATEGORIES[this.session.workspace()?.industry || 'general'] || CATEGORIES['general']);
  editable = computed(() => !this.post() || EDITABLE.includes(this.post()!.status));
  approvalNeeded = computed(() => !can(this.session.role(), 'content.publishWithoutApproval'));

  private poll = setInterval(() => this.watch(), 2500);
  ngOnDestroy() { clearInterval(this.poll); clearTimeout(this.timer); }

  /** While a post is publishing (or its time has come), refresh it so per-channel results appear without a reload. */
  private async watch() {
    const p = this.post();
    const due = p?.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt).getTime() <= Date.now() + 5000;
    if (!p || (p.status !== 'publishing' && !due) || this.busy()) return;
    try { const fresh = await this.api.post_(p._id); if (fresh.version !== p.version) { this.post.set(fresh); void this.loadList(); } } catch { /* next tick */ }
  }

  constructor() {
    void this.loadList();
    effect(() => { const id = this.id(); void this.open(id); }, { allowSignalWrites: true });
  }

  blank(): PostInput { return { title: '', caption: '', category: (CATEGORIES[this.session?.workspace()?.industry || 'general'] || ['Educational'])[0], channels: ['instagram', 'facebook'], variants: [], media: [], link: '' }; }
  rel = relTime;
  chName(k: string) { return (this.names as Record<string, string>)[k] || k; }
  hasErrors() { return this.issues().some((i) => i.level === 'error'); }
  hasChannelStatus() { return Object.keys(this.post()?.channelStatus || {}).length > 0; }
  channelStates() { return Object.entries(this.post()?.channelStatus || {}) as [string, any][]; }
  variant(ch: ChannelKey) { return this.form.variants?.find((v) => v.channel === ch)?.caption || ''; }

  async loadList() { try { this.list.set(await this.api.posts({ status: this.filter || undefined })); } catch (e) { this.toast.error(e); } }

  async open(id?: string) {
    this.error.set(''); this.when = '';
    if (!id) { this.post.set(null); this.form = this.blank(); this.validate(); return; }
    try {
      const p = await this.api.post_(id);
      this.post.set(p);
      this.form = { title: p.title, caption: p.caption, category: p.category, channels: [...p.channels], variants: [...(p.variants || [])], media: [...p.media], link: p.link || '' };
      this.issues.set(p.issues);
    } catch (e) { this.toast.error(e); void this.router.navigateByUrl('/app/studio'); }
  }

  newPost() { void this.router.navigateByUrl('/app/studio'); this.post.set(null); this.form = this.blank(); this.validate(); }
  toggleChannel(ch: ChannelKey) { this.form.channels = this.form.channels.includes(ch) ? this.form.channels.filter((c) => c !== ch) : [...this.form.channels, ch]; this.changed(); }
  setVariant(ch: ChannelKey, text: string) { this.form.variants = [...(this.form.variants || []).filter((v) => v.channel !== ch), ...(text ? [{ channel: ch, caption: text }] : [])]; this.changed(); }
  addMedia() { this.form.media = [...this.form.media, { ...this.newMedia, name: `${this.newMedia.type}-${this.form.media.length + 1}.${this.newMedia.type === 'image' ? 'jpg' : 'mp4'}`, sizeMB: Number(this.newMedia.sizeMB) || 1 }]; this.changed(); }
  uploading = signal(false);
  async upload(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { this.toast.error({ error: { detail: 'Choose a JPEG or PNG image.' } }); return; }
    if (file.size > 8 * 1024 * 1024) { this.toast.error({ error: { detail: 'Images can be at most 8 MB.' } }); return; }
    this.uploading.set(true);
    try {
      const m = await this.api.uploadImage(file);
      this.form.media = [...this.form.media, { type: 'image', name: m.name, ratio: m.ratio, sizeMB: m.sizeMB, mediaId: m.mediaId }];
      this.changed();
    } catch (e) { this.toast.error(e); } finally { this.uploading.set(false); }
  }
  removeMedia(i: number) { this.form.media = this.form.media.filter((_, j) => j !== i); this.changed(); }

  private payload(): PostInput { return { ...this.form, link: this.form.link?.trim() || undefined, title: this.form.title.trim() || 'Untitled' }; }

  /** Live rule checks while typing (debounced); the server re-validates on save and submit. */
  changed() { clearTimeout(this.timer); this.timer = setTimeout(() => this.validate(), 400); }
  async validate() {
    if (!this.form.channels.length) { this.issues.set([{ channel: 'post', level: 'error', code: 'channel_required', message: 'Choose at least one channel.' }]); return; }
    try { this.issues.set((await this.api.validate(this.payload())).issues); } catch { /* keep last result */ }
  }

  private async run(fn: () => Promise<Post | void>, ok: string) {
    this.busy.set(true); this.error.set('');
    try {
      const p = await fn();
      if (p) { this.post.set(p); this.issues.set(p.issues); if (p._id !== this.id()) void this.router.navigate(['/app/studio', p._id]); }
      await this.loadList();
      this.toast.ok(ok);
    } catch (e) {
      const pr = problemOf(e);
      this.error.set(pr.issues?.length ? `${pr.detail} ${pr.issues.map((i) => i.message).join(' ')}` : pr.errors?.join(' · ') || pr.detail);
      if (pr.code === 'version_conflict' && this.post()) void this.open(this.post()!._id);
    } finally { this.busy.set(false); }
  }

  save() {
    const p = this.post();
    return this.run(() => (p ? this.api.updatePost(p._id, { ...this.payload(), version: p.version }) : this.api.createPost(this.payload())), 'Draft saved');
  }
  submit() { const p = this.post()!; return this.run(() => this.api.action(p._id, 'submit', { version: p.version }), this.approvalNeeded() ? 'Sent for approval' : 'Ready to schedule'); }
  schedule() {
    const p = this.post()!;
    const scheduledAt = this.when ? new Date(this.when).toISOString() : undefined;
    return this.run(() => this.api.action(p._id, 'schedule', { version: p.version, scheduledAt }), scheduledAt ? 'Scheduled' : 'Publishing now');
  }
  unschedule() { const p = this.post()!; return this.run(() => this.api.action(p._id, 'unschedule', { version: p.version }), 'Unscheduled'); }
  async remove() {
    if (!confirm('Delete this post?')) return;
    await this.run(async () => { await this.api.deletePost(this.post()!._id); this.newPost(); }, 'Deleted');
  }
}
