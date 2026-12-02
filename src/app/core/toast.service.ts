import { Component, inject, Injectable, signal } from '@angular/core';
import { problemOf } from './http';

export interface Toast { id: number; kind: 'success' | 'error' | 'info' | 'warning'; text: string }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private n = 0;
  show(kind: Toast['kind'], text: string, ms = 4500) {
    const t = { id: ++this.n, kind, text };
    this.toasts.update((l) => [...l, t]);
    setTimeout(() => this.toasts.update((l) => l.filter((x) => x.id !== t.id)), ms);
  }
  ok(text: string) { this.show('success', text); }
  error(err: unknown) { this.show('error', problemOf(err).detail, 7000); }
}

@Component({
  selector: 'mx-toasts',
  standalone: true,
  template: `<div class="toasts" role="status" aria-live="polite">
    @for (t of toasts.toasts(); track t.id) { <div class="toast toast-{{ t.kind }}">{{ t.text }}</div> }
  </div>`
})
export class ToastsComponent { toasts = inject(ToastService); }
