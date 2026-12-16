import { Component, computed, effect, inject, input, OnInit, signal, untracked } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { errorMessage } from '../../../../core/api';
import { NotifyService } from '../../../../core/notify.service';
import { DAY_NAMES, initialsOf } from '../../dashboard.data';
import { AdminDepartment, AdminDoctor, adminApi } from '../admin.api';
import { DoctorFormData, DoctorFormDialog } from '../doctor-form-dialog/doctor-form-dialog';
import { confirmDeleteDoctor } from '../delete-doctor-dialog';
import { DepartmentsStore } from '../../../../core/departments.store';
import { aiDoctorImage } from '../../../../core/doctor-avatar';
import { t } from '../../../../core/i18n/i18n';

/** Doctors grid; Add doctor and Edit open the same form (doctor-form-dialog): /dashboard?view=doctors */
@Component({
  selector: 'app-admin-doctors',
  imports: [MatIconModule, MatProgressSpinnerModule],
  templateUrl: './doctors-view.html',
  styleUrl: './doctors-view.scss',
})
export class AdminDoctorsView implements OnInit {
  /** Translates dashboard text (EN | हिं toggle). */
  protected readonly t = t;
  /** AI-generated doctor image, shown when there is no photo (Specs/departments.md). */
  protected readonly aiImage = aiDoctorImage;
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  private readonly departmentsStore = inject(DepartmentsStore);

  /** `?add=1` opens the Add doctor form (top-bar button). */
  readonly add = input<string>();

  protected readonly initials = initialsOf;
  protected readonly days = DAY_NAMES;

  protected readonly doctors = signal<AdminDoctor[]>([]);
  protected readonly departments = signal<AdminDepartment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly query = signal('');
  protected readonly dept = signal(0);
  protected readonly brokenPhotos = signal(new Set<number>());
  /** Id of the doctor being deleted, to disable their Delete button meanwhile. */
  protected readonly deleting = signal<number | null>(null);


  protected readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.doctors().filter(
      (d) =>
        (!this.dept() || d.departmentId === this.dept()) &&
        (!q || `${d.name} ${d.email ?? ''} ${d.title} ${d.qualifications ?? ''}`.toLowerCase().includes(q)),
    );
  });
  protected readonly awaiting = computed(() => this.doctors().filter((d) => !d.hasAccount).length);

  constructor() {
    effect(() => {
      const add = this.add();
      if (add && !this.loading()) untracked(() => this.openAdd());
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected async load(): Promise<void> {
    this.error.set('');
    try {
      const [doctors, departments] = await Promise.all([adminApi.doctors(), adminApi.departments()]);
      this.doctors.set(doctors);
      this.departments.set(departments);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  protected openAdd(): void {
    if (this.add()) {
      this.router.navigate([], { queryParams: { add: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
    this.openForm(undefined, (doctor) => {
      this.doctors.update((list) => [...list, doctor]);
      this.notify.success(t('{name} added. They can now sign up as a doctor with {email}.', { name: doctor.name, email: doctor.email ?? '' }));
    });
  }

  /** Edit opens the same form as Add, filled in with the doctor's details. */
  protected edit(d: AdminDoctor): void {
    this.openForm(d, (updated) => {
      this.doctors.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      this.notify.success(t("{name}'s details were updated.", { name: updated.name }));
    });
  }

  /** Deletes a doctor after confirmation; a signed-up doctor's account goes too. */
  protected async remove(d: AdminDoctor): Promise<void> {
    if (this.deleting() || !(await confirmDeleteDoctor(this.dialog, d))) return;
    this.deleting.set(d.id);
    try {
      const result = await adminApi.deleteDoctor(d.id);
      this.doctors.update((list) => list.filter((x) => x.id !== d.id));
      this.notify.success(
        result.accountDeleted
          ? t('{name} and their account were deleted.', { name: d.name })
          : t('{name} was deleted.', { name: d.name }),
      );
      void this.departmentsStore.refresh();
    } catch (err) {
      this.notify.error(errorMessage(err));
    } finally {
      this.deleting.set(null);
    }
  }

  private openForm(doctor: AdminDoctor | undefined, done: (d: AdminDoctor) => void): void {
    this.dialog
      .open<DoctorFormDialog, DoctorFormData, AdminDoctor>(DoctorFormDialog, {
        data: { departments: this.departments(), doctor },
        width: '640px',
        maxWidth: 'calc(100vw - 24px)',
        autoFocus: false,
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        done(result);
        // The website's department pages read the same doctors: refresh them now.
        this.brokenPhotos.update((s) => {
          const next = new Set(s);
          next.delete(result.id);
          return next;
        });
        void this.departmentsStore.refresh();
      });
  }

  protected photoFailed(id: number): void {
    this.brokenPhotos.update((s) => new Set(s).add(id));
  }

  protected dayList(d: AdminDoctor): string {
    return d.days.length ? d.days.map((n) => t(this.days[n])).join(', ') : t('No hours set');
  }
}
