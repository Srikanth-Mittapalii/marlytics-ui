import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../core/api.service';
import { Post } from '../core/models';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'mx-calendar',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, DatePipe],
  template: `
  <div class="page-head">
    <div><h1>Calendar</h1><p class="sub">Scheduled and published posts, in your local time.</p></div>
    <div class="page-actions">
      <button class="btn btn-icon" (click)="move(-1)" aria-label="Previous month"><lucide-icon name="chevron-left" [size]="16"></lucide-icon></button>
      <strong style="min-width:140px;text-align:center">{{ month() | date: 'MMMM yyyy' }}</strong>
      <button class="btn btn-icon" (click)="move(1)" aria-label="Next month"><lucide-icon name="chevron-right" [size]="16"></lucide-icon></button>
      <button class="btn" (click)="today()">Today</button>
    </div>
  </div>
  <div class="cal-grid" role="grid" aria-label="Month calendar">
    @for (d of dows; track d) { <div class="dow" role="columnheader">{{ d }}</div> }
    @for (c of cells(); track c.key) {
      <div class="cal-cell" role="gridcell" [class.out]="!c.inMonth" [class.today]="c.isToday">
        <span class="d">{{ c.date.getDate() }}</span>
        @for (p of c.posts; track p._id) { <a class="cal-ev {{ p.status }}" [routerLink]="['/app/studio', p._id]" [title]="p.title + ' · ' + p.status">{{ p.scheduledAt | date: 'h:mm a' }} {{ p.title }}</a> }
      </div>
    }
  </div>`
})
export class CalendarPage implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  posts = signal<Post[]>([]);

  private start = computed(() => { const m = this.month(); const s = new Date(m); s.setDate(1 - ((m.getDay() + 6) % 7)); return s; });
  cells = computed(() => {
    const out = []; const s = this.start(); const todayKey = new Date().toDateString();
    for (let i = 0; i < 42; i++) {
      const date = new Date(s); date.setDate(s.getDate() + i);
      out.push({ key: date.toDateString(), date, inMonth: date.getMonth() === this.month().getMonth(), isToday: date.toDateString() === todayKey,
        posts: this.posts().filter((p) => p.scheduledAt && new Date(p.scheduledAt).toDateString() === date.toDateString()) });
    }
    return out;
  });

  ngOnInit() { void this.load(); }
  move(n: number) { const m = this.month(); this.month.set(new Date(m.getFullYear(), m.getMonth() + n, 1)); void this.load(); }
  today() { this.month.set(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); void this.load(); }
  async load() {
    const from = this.start(); const to = new Date(from); to.setDate(from.getDate() + 42);
    try { this.posts.set(await this.api.calendar(from.toISOString(), to.toISOString())); } catch (e) { this.toast.error(e); }
  }
}
