import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import {
  BadgeCheck, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Inbox, LayoutDashboard, Lightbulb, ListChecks, LogOut, LucideAngularModule,
  Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, Sparkles, Trash2, TriangleAlert, Users, X
} from 'lucide-angular';
import { routes } from './app.routes';
import { apiInterceptor } from './core/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([apiInterceptor])),
    importProvidersFrom(LucideAngularModule.pick({
      BadgeCheck, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Inbox, LayoutDashboard, Lightbulb, ListChecks, LogOut,
      Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, Sparkles, Trash2, TriangleAlert, Users, X
    }))
  ]
};
