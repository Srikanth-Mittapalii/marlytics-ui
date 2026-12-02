import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { Problem, Session } from './models';
import { SessionService } from './session.service';

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: parallel 401s wait for the same refresh instead of racing (which would trigger reuse detection). */
async function refresh(session: SessionService): Promise<boolean> {
  const rt = session.refreshToken;
  if (!rt) return false;
  refreshing ||= (async () => {
    try {
      const res = await fetch(`${environment.apiUrl}/auth/refresh`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) });
      if (!res.ok) return false;
      session.setSession((await res.json()) as Session);
      return true;
    } catch { return false; } finally { setTimeout(() => (refreshing = null), 0); }
  })();
  return refreshing;
}

const isApi = (url: string) => url.startsWith(environment.apiUrl);
const isAuth = (url: string) => /\/auth\/(login|register|refresh|logout)$/.test(url);

function decorate(req: HttpRequest<unknown>, session: SessionService): HttpRequest<unknown> {
  const headers: Record<string, string> = {};
  const token = session.accessToken();
  if (token && !isAuth(req.url)) headers['Authorization'] = `Bearer ${token}`;
  const ws = session.workspaceId();
  if (ws && !req.headers.has('X-Workspace-Id')) headers['X-Workspace-Id'] = ws;
  // Every unsafe request carries an Idempotency-Key, so a retry after a network blip can never create a duplicate.
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.headers.has('Idempotency-Key') && !isAuth(req.url)) headers['Idempotency-Key'] = crypto.randomUUID();
  return req.clone({ setHeaders: headers });
}

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApi(req.url)) return next(req);
  const session = inject(SessionService);
  const router = inject(Router);
  const first = decorate(req, session);
  return next(first).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuth(req.url)) {
        return from(refresh(session)).pipe(switchMap((ok) => {
          if (!ok) { session.clear(); void router.navigateByUrl('/login'); return throwError(() => err); }
          // Same Idempotency-Key on the retry, so the server can recognise it.
          return next(first.clone({ setHeaders: { Authorization: `Bearer ${session.accessToken()}` } }));
        }));
      }
      return throwError(() => err);
    })
  );
};

export { refresh as refreshSession };

/** Turns any HTTP error into a readable message. The API speaks RFC 7807 problem+json. */
export function problemOf(err: unknown): Problem {
  const e = err as HttpErrorResponse;
  const body = e?.error && typeof e.error === 'object' ? (e.error as Problem) : null;
  if (body?.detail) return body;
  if (e?.status === 0) return { status: 0, code: 'offline', detail: 'Cannot reach the server. Check your connection and try again.' };
  return { status: e?.status || 500, code: 'error', detail: 'Something went wrong. Please try again.' };
}
