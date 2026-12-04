// The navbar's pop-up menus: the signed-in user menu and the phone/tablet navigation menu.
// They live in their own components so app.html can load them with @defer: Material's menu
// and overlay code then stays out of the first download (app.html shows look-alike buttons
// until they arrive, which happens as soon as the browser is idle).
import { TitleCasePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { User } from '../../core/auth.service';
import { DepartmentsStore } from '../../core/departments.store';

@Component({
  selector: 'app-user-menu',
  imports: [RouterLink, TitleCasePipe, MatDividerModule, MatIconModule, MatMenuModule],
  template: `
    <button type="button" class="nav-btn user-button" [matMenuTriggerFor]="userMenu">
      <mat-icon>account_circle</mat-icon>
      <span class="user-name">{{ user().name }}</span>
    </button>
    <mat-menu #userMenu="matMenu" xPosition="before">
      <div class="menu-header">
        <strong>{{ user().name }}</strong>
        <small>{{ user().role | titlecase }}</small>
      </div>
      <mat-divider />
      <a mat-menu-item routerLink="/dashboard"><mat-icon>dashboard</mat-icon>Dashboard</a>
      <button mat-menu-item (click)="logout.emit()"><mat-icon>logout</mat-icon>Log out</button>
    </mat-menu>
  `,
  host: { style: 'display: contents' },
})
export class UserMenu {
  readonly user = input.required<User>();
  readonly logout = output();
}

@Component({
  selector: 'app-mobile-menu',
  imports: [RouterLink, MatDividerModule, MatIconModule, MatMenuModule],
  template: `
    <button
      type="button"
      class="nav-btn menu-toggle"
      [matMenuTriggerFor]="mobileMenu"
      aria-label="Open navigation menu"
    >
      <mat-icon>menu</mat-icon>
    </button>
    <mat-menu #mobileMenu="matMenu" xPosition="before">
      <a mat-menu-item routerLink="/"><mat-icon>home</mat-icon>Home</a>
      <button mat-menu-item [matMenuTriggerFor]="mobileDeptMenu">
        <mat-icon>apartment</mat-icon>Our Departments
      </button>
      <a mat-menu-item routerLink="/contact"><mat-icon>mail</mat-icon>Contact</a>
    </mat-menu>
    <mat-menu #mobileDeptMenu="matMenu">
      <a mat-menu-item routerLink="/departments"><mat-icon>view_list</mat-icon>All departments</a>
      <mat-divider />
      @for (dept of departments(); track dept.slug) {
        <a mat-menu-item [routerLink]="['/departments', dept.slug]">
          <mat-icon>{{ dept.icon }}</mat-icon>{{ dept.title }}
        </a>
      }
    </mat-menu>
  `,
  host: { style: 'display: contents' },
})
export class MobileMenu {
  protected readonly departments = inject(DepartmentsStore).departments;
}
