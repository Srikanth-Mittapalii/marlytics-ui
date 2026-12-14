import { ApplicationConfig, importProvidersFrom, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import {
  BadgeCheck, Building2, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Crown, Facebook, History, Inbox, Instagram, Layers, LayoutDashboard, Lightbulb, ListChecks, Linkedin, LogOut, LucideAngularModule,
  Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, ShieldCheck, Sparkles, Trash2, TriangleAlert, UserCog, Users, X, Youtube
} from 'lucide-angular';
import { routes } from './app.routes';
import { apiInterceptor } from './core/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([apiInterceptor])),
    importProvidersFrom(LucideAngularModule.pick({
      BadgeCheck, Building2, CalendarDays, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Crown, History, Inbox, Instagram, Layers, LayoutDashboard, Lightbulb, ListChecks, LogOut,
      Facebook, Linkedin, Youtube, Menu, PenLine, Plug, Plus, RefreshCw, Send, Settings, ShieldAlert, ShieldCheck, Sparkles, Trash2, TriangleAlert, UserCog, Users, X
    }))
  ]
};
