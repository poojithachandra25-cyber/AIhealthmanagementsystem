import { Component, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';

/** EN | हिं switch in the dashboard top bar. The choice is saved on the signed-in user only. */
@Component({
  selector: 'app-lang-toggle',
  template: `
    <div class="toggle" role="group" aria-label="Language / भाषा">
      <button type="button" [class.on]="i18n.lang() === 'en'" [attr.aria-pressed]="i18n.lang() === 'en'"
        title="English" (click)="i18n.set('en')">EN</button>
      <button type="button" lang="hi" [class.on]="i18n.lang() === 'hi'" [attr.aria-pressed]="i18n.lang() === 'hi'"
        title="हिंदी" (click)="i18n.set('hi')">हिं</button>
    </div>
  `,
  styles: `
    .toggle {
      display: inline-flex;
      flex-shrink: 0;
      height: 34px;
      border: 1px solid #d7dce5;
      border-radius: 8px;
      background: #fff;
      overflow: hidden;
    }
    button {
      min-width: 40px;
      padding: 0 10px;
      border: 0;
      background: transparent;
      color: #1f2937;
      font: inherit;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;

      &:hover:not(.on) {
        background: #f1f3f9;
      }
      &:focus-visible {
        outline: 2px solid #4f46e5;
        outline-offset: -3px;
      }
      &.on {
        background: #4f46e5;
        color: #fff;
        font-weight: 800;
      }
    }
  `,
})
export class LangToggle {
  protected readonly i18n = inject(LanguageService);
}
