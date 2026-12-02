import { Component, input, Pipe, PipeTransform } from '@angular/core';
import { STATUS_LABEL } from '../core/models';

/** "Not provided" is shown for metrics a channel does not report; never a misleading zero. */
@Pipe({ name: 'metric', standalone: true })
export class MetricPipe implements PipeTransform {
  transform(v: number | null | undefined, kind: 'n' | 'pct' | 'min' = 'n'): string {
    if (v === null || v === undefined) return 'Not provided';
    if (kind === 'pct') return `${v.toFixed(1)}%`;
    if (kind === 'min') return v < 60 ? `${v} min` : `${(v / 60).toFixed(1)} h`;
    return v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 10_000 ? `${(v / 1000).toFixed(1)}K` : v.toLocaleString();
  }
}

@Component({
  selector: 'mx-status',
  standalone: true,
  template: `<span class="badge {{ cls() }}">{{ label() }}</span>`
})
export class StatusBadge {
  status = input.required<string>();
  label() { return STATUS_LABEL[this.status()]?.[0] || this.status(); }
  cls() { return STATUS_LABEL[this.status()]?.[1] || ''; }
}

@Component({
  selector: 'mx-empty',
  standalone: true,
  template: `<div class="empty" style="padding:32px;text-align:center"><strong>{{ title() }}</strong><p class="muted small" style="margin-top:4px">{{ text() }}</p><ng-content></ng-content></div>`
})
export class EmptyState { title = input.required<string>(); text = input(''); }

export const relTime = (iso?: string) => {
  if (!iso) return '';
  const d = (Date.now() - new Date(iso).getTime()) / 60_000;
  if (Math.abs(d) < 1) return 'just now';
  const f = (n: number, u: string) => `${Math.round(Math.abs(n))} ${u}${Math.round(Math.abs(n)) === 1 ? '' : 's'}`;
  const s = Math.abs(d) < 60 ? f(d, 'minute') : Math.abs(d) < 1440 ? f(d / 60, 'hour') : f(d / 1440, 'day');
  return d > 0 ? `${s} ago` : `in ${s}`;
};
