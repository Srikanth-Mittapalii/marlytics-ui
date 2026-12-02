import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { AuthService } from '../core/auth.service';
import { problemOf } from '../core/http';

@Component({
  selector: 'mx-login',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  template: `
  <div class="auth-wrap">
    <div class="card auth-card"><div class="card-b stack" style="padding:32px">
      <a class="brand" routerLink="/login"><span class="brand-mark"><lucide-icon name="sparkles" [size]="17"></lucide-icon></span>Marlytics</a>
      <div><h1 style="font-size:24px">Sign in</h1><p class="muted">Welcome back. Pick up where your team left off.</p></div>
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
      <form class="stack" (ngSubmit)="submit()" #f="ngForm">
        <div class="field"><label class="label" for="email">Work email</label><input class="input" id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email"></div>
        <div class="field"><label class="label" for="pw">Password</label><input class="input" id="pw" name="pw" type="password" autocomplete="current-password" required [(ngModel)]="password"></div>
        <button class="btn btn-primary btn-lg" type="submit" [disabled]="busy() || f.invalid">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      </form>
      <p class="small muted">New to Marlytics? <a routerLink="/register">Create an account</a></p>
    </div></div>
  </div>`
})
export class LoginPage {
  private auth = inject(AuthService);
  email = ''; password = '';
  busy = signal(false); error = signal('');
  async submit() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.login(this.email, this.password); } catch (e) { this.error.set(problemOf(e).detail); } finally { this.busy.set(false); }
  }
}

@Component({
  selector: 'mx-register',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  template: `
  <div class="auth-wrap">
    <div class="card auth-card"><div class="card-b stack" style="padding:32px">
      <a class="brand" routerLink="/login"><span class="brand-mark"><lucide-icon name="sparkles" [size]="17"></lucide-icon></span>Marlytics</a>
      <div><h1 style="font-size:24px">Create your account</h1><p class="muted">Then set up a workspace for your business, brand or yourself.</p></div>
      @if (errors().length) { <div class="alert alert-danger" role="alert">@for (e of errors(); track e) { <div>{{ e }}</div> }</div> }
      <form class="stack" (ngSubmit)="submit()" #f="ngForm">
        <div class="field"><label class="label" for="name">Your name</label><input class="input" id="name" name="name" required minlength="2" autocomplete="name" [(ngModel)]="name"></div>
        <div class="field"><label class="label" for="email">Work email</label><input class="input" id="email" name="email" type="email" required autocomplete="email" [(ngModel)]="email"></div>
        <div class="field"><label class="label" for="pw">Password</label><input class="input" id="pw" name="pw" type="password" required minlength="10" autocomplete="new-password" [(ngModel)]="password">
          <div class="help">At least 10 characters, with a letter and a number.</div></div>
        <button class="btn btn-primary btn-lg" type="submit" [disabled]="busy() || f.invalid">{{ busy() ? 'Creating…' : 'Create account' }}</button>
      </form>
      <p class="small muted">Already have an account? <a routerLink="/login">Sign in</a></p>
    </div></div>
  </div>`
})
export class RegisterPage {
  private auth = inject(AuthService);
  name = ''; email = ''; password = '';
  busy = signal(false); errors = signal<string[]>([]);
  async submit() {
    this.busy.set(true); this.errors.set([]);
    try { await this.auth.register(this.name, this.email, this.password); }
    catch (e) { const p = problemOf(e); this.errors.set(p.errors?.length ? p.errors : [p.detail]); }
    finally { this.busy.set(false); }
  }
}
