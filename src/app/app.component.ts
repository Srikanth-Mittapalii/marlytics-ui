import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastsComponent } from './core/toast.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastsComponent],
  template: `<a class="skip-link" href="#main">Skip to content</a><router-outlet></router-outlet><mx-toasts></mx-toasts>`
})
export class AppComponent {}
