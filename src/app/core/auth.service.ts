import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ApiService } from './api.service';
import { refreshSession } from './http';
import { PlatformRole, Session } from './models';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private session = inject(SessionService);
  private router = inject(Router);

  private restoring: Promise<boolean> | null = null;

  /**
   * On page load the in-memory access token is gone; restore the session from the refresh token.
   * Guards run in parallel, so every caller awaits the same promise.
   */
  restore(): Promise<boolean> {
    if (this.session.signedIn() && this.session.user()) return Promise.resolve(true);
    this.restoring ||= (async () => {
      try {
        if (!this.session.signedIn() && !(await refreshSession(this.session))) return false;
        await this.loadMe();
        return true;
      } catch { return false; } finally { setTimeout(() => (this.restoring = null), 0); }
    })();
    return this.restoring;
  }

  async loadMe() {
    const me = await this.api.me();
    this.session.user.set(me.user);
    this.session.workspaces.set(me.workspaces);
    const current = this.session.workspaceId();
    if (!me.workspaces.some((w) => w.id === current)) this.session.selectWorkspace(me.workspaces[0]?.id || null);
  }

  async login(email: string, password: string) { await this.start(await this.api.login(email, password)); }
  async register(name: string, email: string, password: string) { await this.start(await this.api.register(name, email, password)); }

  private async start(s: Session) {
    this.session.setSession(s);
    await this.loadMe();
    await this.router.navigateByUrl(this.session.platformRole() ? '/admin' : this.session.workspaces().length ? '/app/dashboard' : '/onboarding');
  }

  async logout() {
    const rt = this.session.refreshToken;
    if (rt) await this.api.logout(rt).catch(() => undefined);
    this.session.clear();
    await this.router.navigateByUrl('/login');
  }
}

// inject() must run before any await: after an await the guard is no longer in an injection context (NG0203).
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.restore()) ? true : router.parseUrl('/login');
};

export const workspaceGuard: CanActivateFn = async () => {
  const s = inject(SessionService);
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!(await auth.restore())) return router.parseUrl('/login');
  if (s.platformRole() && !s.workspaces().length) return router.parseUrl('/admin'); // platform accounts have no workspace of their own
  return s.workspaceId() && s.workspaces().length ? true : router.parseUrl('/onboarding');
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const s = inject(SessionService);
  return (await auth.restore()) ? router.parseUrl(s.platformRole() ? '/admin' : '/app/dashboard') : true;
};

/**
 * Platform pages. Anyone without the role is sent to their normal home as if the page did not exist.
 * This only hides pages; the API is what enforces access.
 */
export const platformGuard = (...roles: PlatformRole[]): CanActivateFn => async () => {
  const auth = inject(AuthService);
  const s = inject(SessionService);
  const router = inject(Router);
  if (!(await auth.restore())) return router.parseUrl('/login');
  const r = s.platformRole();
  if (r && roles.includes(r)) return true;
  return router.parseUrl(s.workspaces().length ? '/app/dashboard' : '/onboarding');
};
