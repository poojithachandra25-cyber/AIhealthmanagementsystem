import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

/** Shown for any address that doesn't match a page. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <div class="page-shell">
      <section class="page-banner not-found">
        <span class="code" aria-hidden="true">404</span>
        <h1>Page not found</h1>
        <p>
          The page you're looking for doesn't exist or may have moved. Check the address, or try one
          of these.
        </p>
        <div class="links">
          <a mat-flat-button class="pill-button" routerLink="/"><mat-icon>home</mat-icon> Home</a>
          <a mat-stroked-button class="pill-button" routerLink="/departments">
            <mat-icon>apartment</mat-icon> Our Departments
          </a>
          <a mat-stroked-button class="pill-button" routerLink="/contact"
            ><mat-icon>mail</mat-icon> Contact</a
          >
        </div>
      </section>
    </div>
  `,
  styles: `
    .not-found {
      margin-top: 32px;
    }
    .code {
      display: block;
      color: var(--mp-blue, #1d4ed8);
      font-size: clamp(3.5rem, 12vw, 6rem);
      font-weight: 800;
      line-height: 1;
      letter-spacing: -0.04em;
    }
    h1 {
      margin: 12px 0 8px;
    }
    p {
      max-width: 520px;
      margin: 0 auto 22px;
      color: var(--mp-muted);
    }
    .links {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
    }
  `,
})
export class NotFound {}
