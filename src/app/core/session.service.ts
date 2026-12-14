import { computed, Injectable, signal } from '@angular/core';
import { Role, Session, User, WorkspaceSummary } from './models';

const RT_KEY = 'mx.rt';
const WS_KEY = 'mx.ws';

function safeGet(store: Storage, k: string): string | null { try { return store.getItem(k); } catch { return null; } }
function safeSet(store: Storage, k: string, v: string | null) { try { v === null ? store.removeItem(k) : store.setItem(k, v); } catch { /* storage unavailable */ } }

/**
 * Session state.
 * - The access token lives only in memory (never in storage), so a page script cannot read it from storage.
 * - The refresh token is kept in sessionStorage (cleared when the tab closes) and rotated by the API on every use;
 *   reuse of an old one revokes the whole session server-side.
 * - Workspace roles come from the signed token claims; the API re-checks every request.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly accessToken = signal<string | null>(null);
  readonly user = signal<User | null>(null);
  readonly workspaces = signal<WorkspaceSummary[]>([]);
  readonly workspaceId = signal<string | null>(safeGet(localStorage, WS_KEY));
  private readonly claims = signal<Record<string, Role>>({});

  readonly workspace = computed(() => this.workspaces().find((w) => w.id === this.workspaceId()) || null);
  readonly role = computed<Role | null>(() => (this.workspaceId() ? this.claims()[this.workspaceId()!] || null : null));
  readonly signedIn = computed(() => !!this.accessToken());
  /** Display only: platform pages are hidden for everyone else, and the API refuses them regardless. */
  readonly platformRole = computed(() => this.user()?.platformRole || null);

  get refreshToken(): string | null { return safeGet(sessionStorage, RT_KEY); }

  setSession(s: Pick<Session, 'accessToken' | 'refreshToken'> & { user?: User }) {
    this.setAccess(s.accessToken);
    safeSet(sessionStorage, RT_KEY, s.refreshToken);
    if (s.user) this.user.set(s.user);
  }

  setAccess(token: string) {
    this.accessToken.set(token);
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      this.claims.set(payload.ws || {});
    } catch { this.claims.set({}); }
  }

  selectWorkspace(id: string | null) {
    this.workspaceId.set(id);
    safeSet(localStorage, WS_KEY, id);
  }

  clear() {
    this.accessToken.set(null);
    this.user.set(null);
    this.workspaces.set([]);
    this.claims.set({});
    safeSet(sessionStorage, RT_KEY, null);
  }
}
