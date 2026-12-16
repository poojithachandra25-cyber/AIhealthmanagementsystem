import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { AuthService, Role } from '../../core/auth.service';
import { DepartmentsStore } from '../../core/departments.store';
import { NotifyService } from '../../core/notify.service';
import { AdminDashboard } from './admin/admin-dashboard';
import { NAV, NavItem } from './dashboard.data';
import { DoctorDashboard } from './doctor/doctor-dashboard';
import { PatientDashboard } from './patient/patient-dashboard';
import { dateLocale, t, tk } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { LangToggle } from './lang-toggle';

/** Top-bar action button per role; doctors have none. */
const CTA: Record<Role, { label: string; link: string; query?: Record<string, string> } | null> = {
  patient: { label: tk('Book appointment'), link: '/dashboard', query: { view: 'book' } },
  doctor: null,
  admin: { label: tk('Add doctor'), link: '/dashboard', query: { view: 'doctors', add: '1' } },
};

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, MatButtonModule, MatIconModule, PatientDashboard, DoctorDashboard, AdminDashboard, LangToggle],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  /** Translates dashboard text (EN | हिं toggle). */
  protected readonly t = t;
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  private readonly departments = inject(DepartmentsStore);

  protected readonly portal: Record<Role, string> = {
    patient: tk('Patient portal'),
    doctor: tk('Doctor portal'),
    admin: tk('Admin portal'),
  };

  constructor() {
    // The language toggle only exists here: mark the page Hindi while a dashboard is open.
    const language = inject(LanguageService);
    language.attach();
    inject(DestroyRef).onDestroy(() => language.detach());
  }

  /**
   * Query params. Patients: ?view= picks the side-menu view (book, myappointments, records,
   * billing, profile); ?doctor= preselects a doctor for booking; ?pay= opens a bill's payment.
   */
  readonly view = input<string>();
  readonly doctor = input<string>();
  readonly pay = input<string>();
  /** Admins: ?add=1 opens the Add doctor form on the Doctors view. */
  readonly add = input<string>();

  protected readonly navOpen = signal(false);
  protected readonly active = signal('Dashboard');

  private readonly role = computed(() => this.auth.user()?.role ?? 'patient');
  protected readonly nav = computed(() => NAV[this.role()]);

  protected readonly cta = computed(() => CTA[this.role()]);

  protected readonly firstName = computed(() => {
    const parts = (this.auth.user()?.name ?? '').replace(/^dr\.?\s+/i, '').split(/\s+/);
    return this.role() === 'doctor' ? `Dr. ${parts.at(-1)}` : parts[0];
  });

  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '?')
      .replace(/^dr\.?\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join(''),
  );

  protected readonly idLabel = computed(() => {
    const user = this.auth.user();
    if (!user) return '';
    const id = 10000 + user.id;
    if (user.role === 'patient') return t('Patient ID: {id}', { id: `PT-${id}` });
    if (user.role === 'doctor') return `${t('Doctor ID: {id}', { id: `DR-${id}` })} · ${user.specialization ?? 'MedPoint'}`;
    return t('Admin · MedPoint Hospital');
  });

  protected readonly greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? tk('Good morning') : h < 17 ? tk('Good afternoon') : tk('Good evening');
  })();

  protected readonly today = computed(() =>
    new Intl.DateTimeFormat(dateLocale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date()),
  );

  /** Highlights the side-menu item for the open view (patients) or the last section (others). */
  protected readonly activeLabel = computed(() => {
    const items = this.nav();
    if (items.some((i) => i.link?.startsWith('/dashboard'))) {
      const view = this.view();
      const match = items.find((i) => i.link && (view ? i.link.endsWith(`view=${view}`) : i.link === '/dashboard'));
      return match?.label ?? 'Dashboard';
    }
    return this.active();
  });

  /** Patients have Logout in the side menu itself, so the footer doesn't repeat it. */
  protected readonly navHasLogout = computed(() => this.nav().some((i) => i.action === 'logout'));

  protected async go(item: NavItem): Promise<void> {
    this.navOpen.set(false);
    if (item.action === 'logout') {
      this.logout();
    } else if (item.link) {
      this.router.navigateByUrl(item.link);
    } else if (item.target) {
      this.active.set(item.label);
      // Sections live on the overview, so leave the booking view first.
      if (this.view()) {
        await this.router.navigate(['/dashboard']);
        await new Promise((r) => setTimeout(r, 400));
      }
      if (item.target === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
      else document.getElementById(item.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      this.notify.success(t('{name} is coming soon.', { name: t(item.label) }));
    }
  }

  /** Searches department and doctor names and opens the first matching department. */
  protected search(term: string): void {
    const q = term.trim().toLowerCase();
    if (!q) return;
    const dept = this.departments.departments().find(
      (d) => d.title.toLowerCase().includes(q) || d.doctors.some((doc) => doc.name.toLowerCase().includes(q)),
    );
    if (dept) this.router.navigate(['/departments', dept.slug]);
    else this.notify.error(t('No doctor or department matches “{term}”.', { term: term.trim() }));
  }

  protected notifications(): void {
    this.notify.success(t("You're all caught up. No new notifications."));
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
