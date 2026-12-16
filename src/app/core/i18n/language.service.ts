import { effect, inject, Injectable, untracked } from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { api } from '../api';
import { AuthService } from '../auth.service';
import { NotifyService } from '../notify.service';
import { currentLang, Lang, t } from './i18n';

/**
 * The dashboard language. It belongs to the signed-in user (users.language), never to the
 * browser, so one user's choice never changes another user's dashboard on the same computer.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  private readonly dates = inject(DateAdapter, { optional: true });

  readonly lang = currentLang.asReadonly();
  private attached = false;

  constructor() {
    // Follow whoever is signed in: their saved language, or English when nobody is.
    effect(() => {
      const user = this.auth.user();
      const lang: Lang = user?.language === 'hi' ? 'hi' : 'en';
      untracked(() => this.apply(lang));
    });
  }

  /** Switches the screen at once, then saves the choice on the signed-in user's account. */
  async set(lang: Lang): Promise<void> {
    if (lang === currentLang()) return;
    this.apply(lang);
    try {
      await api.put('/profile/language', { language: lang });
      this.auth.updateUser({ language: lang });
    } catch {
      this.notify.error(t("Couldn't save your language. It will reset when you sign in again."));
    }
  }

  /** Marks the page as Hindi only while a dashboard is open; the public site stays English. */
  attach(): void {
    this.attached = true;
    document.documentElement.lang = currentLang();
  }

  detach(): void {
    this.attached = false;
    document.documentElement.lang = 'en';
  }

  private apply(lang: Lang): void {
    currentLang.set(lang);
    this.dates?.setLocale(lang === 'hi' ? 'hi-IN' : 'en-GB');
    if (this.attached) document.documentElement.lang = lang;
  }
}
