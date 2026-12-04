import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DepartmentsStore } from '../../core/departments.store';
import { DeptCard } from './dept-card/dept-card';

@Component({
  selector: 'app-departments',
  imports: [RouterLink, MatButtonModule, MatIconModule, DeptCard],
  templateUrl: './departments.html',
  styleUrl: './departments.scss',
})
export class Departments {
  protected readonly store = inject(DepartmentsStore);
  protected readonly departments = this.store.departments;

  protected readonly query = signal('');

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.departments();
    return this.departments().filter((d) =>
      [d.title, d.tagline, d.description, ...d.services, ...d.doctors.map((doc) => doc.name)].some(
        (text) => text.toLowerCase().includes(q),
      ),
    );
  });

  constructor() {
    // Pick up doctors the admin added or edited since the site was opened.
    void this.store.refresh();
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}
