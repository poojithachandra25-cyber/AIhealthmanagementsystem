import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, TOKEN_KEY } from '../api';
import { AuthService, User } from '../auth.service';
import { currentLang, t, tn } from './i18n';
import { LanguageService } from './language.service';

/** An unsigned JWT-shaped token; the frontend only reads `exp`. */
function fakeToken(): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'HS256' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
}

const patient: User = { id: 1, name: 'Asha', email: 'a@x.com', role: 'patient', language: 'hi', createdAt: '2026-12-01' };
const doctor: User = { id: 2, name: 'Dr. Ravi', email: 'r@x.com', role: 'doctor', language: 'en', createdAt: '2026-12-01' };

/** Signs a user in the way login does, without the network. */
function signIn(user: User): void {
  vi.spyOn(api, 'post').mockResolvedValueOnce({ data: { token: fakeToken(), user } });
}

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const auth = TestBed.inject(AuthService);
  const language = TestBed.inject(LanguageService);
  TestBed.tick();
  return { auth, language };
}

describe('dashboard translation (t)', () => {
  afterEach(() => currentLang.set('en'));

  it('returns the English text in English', () => {
    expect(t('Book appointment')).toBe('Book appointment');
  });

  it('returns Hindi in Hindi, and falls back to English when there is no translation', () => {
    currentLang.set('hi');
    expect(t('Book appointment')).toBe('अपॉइंटमेंट बुक करें');
    expect(t('Some text without a translation')).toBe('Some text without a translation');
  });

  it('fills {placeholders} and picks the plural', () => {
    currentLang.set('hi');
    expect(t('Book with {name}', { name: 'Dr. Ravi' })).toBe('Dr. Ravi के साथ बुक करें');
    currentLang.set('en');
    expect(tn(1, '{n} bill to pay', '{n} bills to pay')).toBe('1 bill to pay');
    expect(tn(3, '{n} bill to pay', '{n} bills to pay')).toBe('3 bills to pay');
  });
});

describe('LanguageService (per-user language)', () => {
  beforeEach(() => {
    localStorage.clear();
    currentLang.set('en');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('starts in English when nobody is signed in', () => {
    const { language } = setup();
    expect(language.lang()).toBe('en');
  });

  it("follows each user's own saved language, and resets to English on logout", async () => {
    const { auth, language } = setup();

    signIn(patient);
    await auth.login(patient.email, 'x', 'patient');
    TestBed.tick();
    expect(language.lang()).toBe('hi');

    auth.logout();
    TestBed.tick();
    expect(language.lang()).toBe('en');

    // Another user on the same browser gets their own choice, not the last user's.
    signIn(doctor);
    await auth.login(doctor.email, 'x', 'doctor');
    TestBed.tick();
    expect(language.lang()).toBe('en');
  });

  it('saves a switch on the signed-in account only, never in shared browser storage', async () => {
    const { auth, language } = setup();
    signIn(doctor);
    await auth.login(doctor.email, 'x', 'doctor');
    TestBed.tick();
    const put = vi.spyOn(api, 'put').mockResolvedValue({ data: { language: 'hi' } });

    await language.set('hi');

    expect(language.lang()).toBe('hi');
    expect(put).toHaveBeenCalledWith('/profile/language', { language: 'hi' });
    expect(auth.user()?.language).toBe('hi');
    expect(localStorage.getItem('mp_lang')).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).not.toBeNull();
  });
});
