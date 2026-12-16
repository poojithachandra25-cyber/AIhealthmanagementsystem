import { signal } from '@angular/core';
import { HI } from './hi';

/**
 * Dashboard translation (EN | हिं toggle, .claude/skills/language-converter).
 *
 * Keys are the English text itself, so templates read naturally: `{{ t('Book appointment') }}`.
 * `HI` maps that English text to Hindi; `npm run i18n:check` fails when a key used in the
 * dashboards has no Hindi entry. Only the dashboards use this: the public website stays English.
 */
export type Lang = 'en' | 'hi';

/** The language on screen. Set by LanguageService from the signed-in user's saved choice. */
export const currentLang = signal<Lang>('en');

/**
 * Translates English UI text into the current language. `{name}` placeholders are filled
 * from `params`. Reading `currentLang()` makes templates and computeds re-render on a switch.
 * Missing Hindi falls back to the English text, never to a key.
 */
export function t(text: string, params?: Record<string, string | number>): string {
  const lang = currentLang();
  let out = lang === 'hi' ? (HI[text] ?? text) : text;
  if (params) {
    for (const [name, value] of Object.entries(params)) out = out.replaceAll(`{${name}}`, String(value));
  }
  return out;
}

/**
 * Marks English text that is translated later (for example a label stored in a list and
 * rendered with `t(item.label)`), so `npm run i18n:check` can find it. Returns the text as-is.
 */
export const tk = (text: string): string => text;

/** Picks the singular or plural English text, then translates it. */
export const tn = (count: number, one: string, many: string, params?: Record<string, string | number>) =>
  t(count === 1 ? one : many, { n: count, ...params });

/** Locale for Intl date formatting: Hindi month and day names, Latin digits. */
export const dateLocale = (): string => (currentLang() === 'hi' ? 'hi-IN-u-nu-latn' : 'en-GB');

/** Status and type values shown through `t(a.status)` / `t(a.type)`; listed so the check finds them. */
export const STATUS_WORDS = [
  tk('pending'),
  tk('confirmed'),
  tk('completed'),
  tk('missed'),
  tk('cancelled'),
  tk('regular'),
  tk('emergency'),
  tk('patient'),
  tk('doctor'),
  tk('admin'),
];
