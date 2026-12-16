---
name: language-converter
description: Add or update the English/Hindi language switch (an "EN | हिं" toggle) in the MedPoint dashboards (patient, doctor and admin under /dashboard). Use whenever a dashboard page, view, dialog or menu is created or changed, or when asked to translate, localise or add Hindi to the dashboards. Never applies to the public website (Home, Departments, Contact, Login, Sign up).
---

# Language converter (English ⇄ Hindi), dashboards only

## Goal

Every dashboard (Patient, Doctor and Admin, all under `/dashboard`) shows a small **EN | हिं** toggle, and clicking it
switches all dashboard text between English and Hindi instantly, with no page reload. The public website stays English and
must not show the toggle.

## The toggle (match the reference image)

- A compact segmented control with two joined buttons: **EN** on the left, **हिं** on the right.
- It sits in the dashboard **top bar** (`pages/dashboard/dashboard.html`, `header.topbar`) next to the user's name, and it stays
  visible below 860px.
- The active segment is filled (primary indigo, about `#4f46e5`) with white bold text. The inactive segment is white with dark text.
- The control has a 1px light-grey border, about 8px corner radius, 32–36px height, and no gap between the segments.
- Accessibility:
  - Each segment is a `<button type="button">` with `aria-pressed`.
  - The group has `role="group"` and `aria-label="Language / भाषा"`.
  - The हिं label has `lang="hi"`.
  - Keyboard focus is visible.
- Build it as its own standalone component, `pages/dashboard/lang-toggle.ts`, with inline styles. Component stylesheets fail the
  build above 8kB.

## How it works

Follow the project conventions in CLAUDE.md: standalone, zoneless, signals, Angular 22 file naming, no `HttpClient`.

1. **`core/i18n/language.service.ts`** (`LanguageService`, `providedIn: 'root'`):
   - `lang = signal<'en' | 'hi'>('en')`.
   - The choice belongs to the **signed-in user**, never to the browser (see "One user's choice never affects another"
     below).
   - `set(lang)` updates the signal, saves the choice for the current user, and sets `document.documentElement.lang`. Set it
     to `'hi'` only while a dashboard is open.
   - `t(key, params?)` returns the string for the current language. `{name}` placeholders are replaced from `params`.
     A key missing from Hindi falls back to English, and never shows the raw key.
   - It reads `lang()`, so templates that call `i18n.t(...)` re-render on their own when the language changes. Do not use
     `@angular/localize` (build-time only) or an impure pipe.
2. **`core/i18n/i18n.ts`** holds the translator. **The key is the English text itself**, so templates stay readable:
   - `{{ t('Book appointment') }}` and `[placeholder]="t('Search doctors')"`.
   - `t('Book with {name}', { name })` for sentences with values. Never build a sentence from pieces, because Hindi
     word order differs.
   - `tn(count, '{n} bill to pay', '{n} bills to pay')` for plurals.
   - `tk('Upcoming')` marks English stored in a list (nav items, KPI labels, `BILL_STATUS`) that is rendered later with
     `t(item.label)`. Status and type values render as `t(a.status)`. Their keys are listed in `STATUS_WORDS`.
   - Components expose them as `protected readonly t = t;` (and `tn`). Don't name a template loop variable `t`; use
     `tick` or similar.
   - `dateLocale()` gives `hi-IN-u-nu-latn` or `en-GB` for `Intl` and `toLocaleString`.
3. **`core/i18n/hi.ts`**: `export const HI: Record<string, string> = { 'Book appointment': 'अपॉइंटमेंट बुक करें', ... }`.
   - `npm run i18n:check` (`scripts/check-i18n.cjs`, also run in CI) finds every `t`/`tk`/`tn` text in the dashboards.
   - It fails when one has no Hindi entry, and lists entries that are no longer used.
   - Add the Hindi entry in the same change as the text.
4. In the dashboard shell (`dashboard.ts`), clear `document.documentElement.lang` back to `'en'` on destroy, so the
   public site is never marked as Hindi.

## One user's choice never affects another

The language is a **per-user setting**. When a patient switches to हिं, only that patient's dashboard changes. Other
patients, doctors and admins keep their own choice, even when they sign in on the same computer or browser.

- **Saved on the account:**
  - Add a `language` column to `users`: `ENUM('en','hi') NOT NULL DEFAULT 'en'`. Put it in `ADDED_COLUMNS` in
    `server/src/db/index.js` so existing databases, including Hostinger's, get it on startup.
  - Return it as `language` in `publicUser` (`routes/auth.js`), so login, `GET /api/auth/me` and the stored `mp_user`
    carry it.
  - Add `PUT /api/profile/language` in `routes/profile.js` (any signed-in user, body `{ language: 'en' | 'hi' }`). It
    validates the value and updates **only `req.user.id`'s row**. Never take a user id from the request body.
- **Loaded when someone signs in:**
  - The dashboard shell sets `lang` from the signed-in user's `language` (`AuthService.user()`). It does not use a
    shared browser value.
  - An effect keyed on the user id re-applies it whenever the signed-in user changes.
- **Saved when the toggle is clicked:**
  - Update the signal at once so the screen switches instantly.
  - Then call `PUT /api/profile/language` and update the stored user (`mp_user`).
  - If the request fails, keep the new language on screen for this session and show a snackbar saying it couldn't be
    saved.
- **Logout and other users:**
  - Logging out resets `lang` to `'en'` and `document.documentElement.lang` to `'en'`, so the next person to sign in
    starts from their own saved choice.
  - Never write the language to a shared `localStorage` key such as `mp_lang`. If a local cache is needed before `/me`
    answers, key it by user id (`mp_lang_<userId>`) and delete it on logout.
- **Tests:**
  - Two users on the same browser: user A switches to हिं, logs out, and user B logs in and sees English.
  - User A logs in again and sees हिं.
  - The same check across roles: a patient's choice doesn't change the doctor or admin dashboard.
  - API test: `PUT /api/profile/language` changes only the caller's row, and rejects any value other than `en` or `hi`
    with a 400.
  - Use throwaway local accounts and delete them afterwards.

## What to translate

**Translate:**
- the sidebar `NAV` labels (`dashboard.data.ts`)
- the top bar
- headings and KPI tile labels
- table column headers
- buttons
- status pills: pending, confirmed, completed, missed, cancelled, paid, failed and refunded. Map the status value to a key, and
  never translate the value sent to the API.
- empty, loading and error states, and "coming soon"
- dialogs: cancel, delete doctor, book, pay, case and prescription
- form labels, hints and validation messages
- snackbar messages from `NotifyService` calls in dashboard code
- chart titles, legends and "View as table"

**Do not translate:**
- data from the database or the user: names, emails, phone numbers, addresses, diagnoses, medicines, notes, file names,
  department and doctor names
- invoice numbers, transaction ids, amounts and registration numbers
- server error messages from `errorMessage()`. They stay English.
- PDFs from `patient/pdf.ts`. The jsPDF built-in fonts have no Devanagari, so PDFs stay English.
- the test card and UPI values shown in the pay dialog

**Dates and numbers:**
- Format dates with `Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', ...)`.
- Keep Latin digits (`numberingSystem: 'latn'`) so times, money and ids read the same in both languages.
- Keep `money()` output as-is (₹ with Latin digits).
- Set the Material datepicker `DateAdapter` locale from the same signal.

## Hindi style

- Use simple, natural Hindi as used in Indian hospitals, not literal or Sanskritised words. Patients must understand it
  at a glance.
- Keep widely used English medical words in Devanagari when the Hindi word is unusual: रिपोर्ट, बिल, ओपीडी, लैब,
  प्रिस्क्रिप्शन, जीएसटी, यूपीआई.
- Glossary, so the same words are used everywhere:

| English | Hindi |
|---|---|
| Dashboard | डैशबोर्ड |
| Appointment(s) | अपॉइंटमेंट |
| Book appointment | अपॉइंटमेंट बुक करें |
| My appointments | मेरे अपॉइंटमेंट |
| Medical records | मेडिकल रिकॉर्ड |
| Billing / Payments | बिल और भुगतान |
| Profile | प्रोफ़ाइल |
| Patients | मरीज़ |
| Doctors | डॉक्टर |
| Availability | उपलब्धता |
| Revenue | आय |
| Logout | लॉग आउट |
| Pending / Confirmed / Completed | लंबित / पुष्टि हुई / पूरा हुआ |
| Missed / Cancelled | छूट गया / रद्द |
| Paid / Failed / Refunded | भुगतान हुआ / असफल / रिफ़ंड हुआ |
| Cancel / Save / Edit / Delete | रद्द करें / सहेजें / बदलें / हटाएँ |
| Pay now / Download / View | अभी भुगतान करें / डाउनलोड / देखें |

## Fonts and layout

- Manrope has no Devanagari glyphs. Add **Noto Sans Devanagari** (400/600/700) to the existing Google Fonts link in
  `src/index.html`; the CSP already allows `fonts.googleapis.com` and `fonts.gstatic.com`.
- `styles.scss` puts Noto Sans Devanagari after Manrope in the body font and in the Material theme typography.
  Google Fonts serves it by unicode-range, so English-only pages never download it.
- Hindi strings run 20–40% longer. Never set fixed widths on buttons, pills or table headers. Check the sidebar, KPI tiles
  and tables at 375px, 768px and 1280px in Hindi, and allow wrapping rather than cutting text off.

## Checklist for every dashboard change

1. Every new piece of visible text goes through `t('...')`, with a Hindi entry in `hi.ts`. `npm run i18n:check`
   passes.
2. The toggle shows on `/dashboard` for all three roles and on none of the public pages.
3. The choice is saved on the signed-in user's account and survives a reload and a new sign-in. Another user on the same
   browser still sees their own language. Switching updates open dialogs and snackbars without a reload.
4. `npm run build` passes with no stylesheet over budget, and `npm test -- --watch=false` passes.
5. Add or update unit tests for `LanguageService`:
   - The default is `en`.
   - The language follows the signed-in user and resets to `en` on logout.
   - Missing keys fall back to English.
   - `{param}` placeholders are filled in.
6. Look at the changed views in both languages in a browser on the local dev server, never by creating test data on
   the live site.
