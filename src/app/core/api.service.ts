import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuditEntry, ChannelAccount, ChannelCapability, ChannelKey, Comment, Heatmap, InboxSummary, Issue, Job, Member, Organization, OrganizationDetail, Overview,
  PlatformAdmin, PlatformAuditEntry, PlatformOverview, PlatformUser, PlatformWorkspace, Post, PostInput, Profile, Recommendations, Role, Session, TopPost, User, Workspace, WorkspaceSummary
} from './models';

/** Typed client for the gateway. Every method returns a promise; errors are problem+json (see problemOf). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  private get<T>(path: string, params?: Record<string, string | number | undefined>) {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== '') p = p.set(k, String(v));
    return firstValueFrom(this.http.get<T>(this.base + path, { params: p }));
  }
  private post<T>(path: string, body: unknown = {}) { return firstValueFrom(this.http.post<T>(this.base + path, body)); }
  private patch<T>(path: string, body: unknown) { return firstValueFrom(this.http.patch<T>(this.base + path, body)); }
  private put<T>(path: string, body: unknown) { return firstValueFrom(this.http.put<T>(this.base + path, body)); }
  private del(path: string) { return firstValueFrom(this.http.delete<void>(this.base + path)); }

  // Auth & identity
  register(name: string, email: string, password: string) { return this.post<Session>('/auth/register', { name, email, password }); }
  login(email: string, password: string) { return this.post<Session>('/auth/login', { email, password }); }
  logout(refreshToken: string) { return this.post<void>('/auth/logout', { refreshToken }); }
  me() { return this.get<{ user: User; workspaces: WorkspaceSummary[] }>('/me'); }
  createWorkspace(body: Record<string, unknown>) { return this.post<{ workspace: Workspace; accessToken: string }>('/workspaces', body); }
  workspace() { return this.get<Workspace>('/workspace'); }
  updateWorkspace(body: Partial<Workspace> & { version: number }) { return this.patch<Workspace>('/workspace', body); }
  members() { return this.get<{ members: Member[]; pendingInvitations: number }>('/workspace/members'); }
  invite(email: string, role: Role) { return this.post<{ status: string }>('/workspace/members', { email, role }); }
  changeRole(userId: string, role: Role) { return this.patch('/workspace/members/' + encodeURIComponent(userId), { role }); }
  removeMember(userId: string) { return this.del('/workspace/members/' + encodeURIComponent(userId)); }
  profile() { return this.get<Profile>('/workspace/profile'); }
  saveProfile(p: Profile) { return this.put<Profile>('/workspace/profile', p); }
  audit() { return this.get<AuditEntry[]>('/workspace/audit'); }

  // Platform administration (super admin / admin). The API answers 404 to everyone else.
  platformOverview() { return this.get<PlatformOverview>('/platform/overview'); }
  platformAdmins() { return this.get<PlatformAdmin[]>('/platform/admins'); }
  createAdmin(body: { name: string; email: string; password?: string }) { return this.post<{ id: string; name: string; email: string; temporaryPassword?: string }>('/platform/admins', body); }
  setAdminDisabled(id: string, disabled: boolean) { return this.patch<{ id: string; disabled: boolean }>('/platform/admins/' + encodeURIComponent(id), { disabled }); }
  platformUsers() { return this.get<PlatformUser[]>('/platform/users'); }
  organizations() { return this.get<Organization[]>('/platform/organizations'); }
  createOrganization(body: Record<string, unknown>) { return this.post<Organization>('/platform/organizations', body); }
  organization(id: string) { return this.get<OrganizationDetail>('/platform/organizations/' + encodeURIComponent(id)); }
  onboardWorkspace(orgId: string, body: Record<string, unknown>) {
    return this.post<{ workspaceId: string; name: string; organization: string; owner: { name: string; email: string; accountCreated: boolean }; temporaryPassword?: string }>(`/platform/organizations/${encodeURIComponent(orgId)}/workspaces`, body);
  }
  platformWorkspaces() { return this.get<PlatformWorkspace[]>('/platform/workspaces'); }
  platformAudit() { return this.get<PlatformAuditEntry[]>('/platform/audit'); }

  // Media: raw image bytes; the API checks the file and returns the reference to attach to a post.
  uploadImage(file: File) {
    return firstValueFrom(this.http.post<{ mediaId: string; type: 'image'; name: string; ratio: string; sizeMB: number }>(this.base + '/media', file, {
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) }
    }));
  }

  // Channels
  capabilities() { return this.get<{ mvp: ChannelCapability[]; later: { name: string; phase: string }[] }>('/channels/capabilities'); }
  accounts() { return this.get<ChannelAccount[]>('/channels/accounts'); }
  /**
   * The simulated sign-in screen is part of this app, so it always opens on the address the person is already using. The server's
   * configured address (UI_ORIGIN) may be a temporary tunnel that has expired. Real networks keep their own URL.
   */
  async startConnect(ch: ChannelKey) {
    const s = await this.post<{ state: string; authorizeUrl: string; simulated: boolean; interactive: boolean }>(`/channels/connect/${ch}/start`);
    if (s.simulated && s.interactive) { const u = new URL(s.authorizeUrl); return { ...s, authorizeUrl: u.pathname + u.search }; }
    return s;
  }
  simulatedConsent(ch: ChannelKey, state: string, username: string, password: string, allow: boolean) {
    return this.post<{ code?: string; denied?: boolean; username?: string }>(`/channels/connect/${ch}/simulated-consent`, { state, username, password, allow });
  }
  completeConnect(state: string, code: string) { return this.post<ChannelAccount>('/channels/connect/complete', { state, code }); }
  disconnect(id: string) { return this.del('/channels/accounts/' + encodeURIComponent(id)); }

  // Content
  posts(q: { status?: string; from?: string; to?: string } = {}) { return this.get<Post[]>('/posts', q); }
  post_(id: string) { return this.get<Post>('/posts/' + encodeURIComponent(id)); }
  validate(p: PostInput) { return this.post<{ issues: Issue[] }>('/posts/validate', p); }
  createPost(p: PostInput) { return this.post<Post>('/posts', p); }
  updatePost(id: string, p: PostInput & { version: number }) { return this.patch<Post>('/posts/' + encodeURIComponent(id), p); }
  deletePost(id: string) { return this.del('/posts/' + encodeURIComponent(id)); }
  action(id: string, action: 'submit' | 'approve' | 'request-changes' | 'schedule' | 'unschedule', body: Record<string, unknown>) {
    return this.post<Post>(`/posts/${encodeURIComponent(id)}/${action}`, body);
  }
  approvals() { return this.get<Post[]>('/approvals'); }
  calendar(from: string, to: string) { return this.get<Post[]>('/calendar', { from, to }); }
  jobs(q: { postId?: string; state?: string } = {}) { return this.get<Job[]>('/publishing/jobs', q); }
  retryJob(id: string) { return this.post<Job>(`/publishing/jobs/${encodeURIComponent(id)}/retry`); }
  cancelJob(id: string) { return this.post(`/publishing/jobs/${encodeURIComponent(id)}/cancel`); }

  // Engagement
  comments(q: { status?: string; lead?: string; urgent?: string } = {}) { return this.get<Comment[]>('/engagement/comments', q); }
  inboxSummary() { return this.get<InboxSummary>('/engagement/summary'); }
  sync() { return this.post<{ newComments: number }>('/engagement/sync'); }
  draft(id: string, text?: string) { return this.post<Comment>(`/engagement/comments/${id}/draft`, text ? { text } : {}); }
  send(id: string, version: number) { return this.post<Comment>(`/engagement/comments/${id}/send`, { version }); }
  triage(id: string, body: { version: number; resolved?: boolean; assignedTo?: string; correctedIntent?: string }) { return this.patch<Comment>(`/engagement/comments/${id}`, body); }

  // Analytics
  overview(days = 30) { return this.get<Overview>('/analytics/overview', { days }); }
  topPosts(days = 30) { return this.get<TopPost[]>('/analytics/posts', { days }); }
  heatmap(days = 30) { return this.get<Heatmap>('/analytics/heatmap', { days }); }
  recommendations(days = 30) { return this.get<Recommendations>('/analytics/recommendations', { days }); }
  refreshMetrics() { return this.post('/analytics/refresh'); }
}
