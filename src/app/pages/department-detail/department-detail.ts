import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { accentVars } from '../../core/departments.data';
import { DepartmentsStore } from '../../core/departments.store';
import { DoctorCard } from './doctor-card/doctor-card';

@Component({
  selector: 'app-department-detail',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, DoctorCard],
  templateUrl: './department-detail.html',
  styleUrl: './department-detail.scss',
})
export class DepartmentDetail {
  /** Bound from the `:slug` route parameter. */
  readonly slug = input.required<string>();

  protected readonly store = inject(DepartmentsStore);
  protected readonly accentVars = accentVars;
  protected readonly department = computed(() => this.store.find(this.slug()));
  protected readonly others = computed(() =>
    this.store.departments().filter((d) => d.slug !== this.slug()),
  );

  constructor() {
    // Doctors are live: show what the admin has added or changed since the site was opened.
    void this.store.refresh();
  }

  /** In-page jump to the team. A plain href="#doctors" resolves against <base href="/">. */
  protected showDoctors(): void {
    document.getElementById('doctors')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
