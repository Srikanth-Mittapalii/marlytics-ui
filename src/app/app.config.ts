import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import {
  BadgeCheck, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Facebook, Inbox, Instagram, LayoutDashboard, Lightbulb, ListChecks, Linkedin, LogOut, LucideAngularModule,
  Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, Sparkles, Trash2, TriangleAlert, Users, X, Youtube
} from 'lucide-angular';
import { routes } from './app.routes';
import { apiInterceptor } from './core/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([apiInterceptor])),
    importProvidersFrom(LucideAngularModule.pick({
      BadgeCheck, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Inbox, Instagram, LayoutDashboard, Lightbulb, ListChecks, LogOut,
      Facebook, Linkedin, Youtube, Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, Sparkles, Trash2, TriangleAlert, Users, X
    }))
  ]
};
