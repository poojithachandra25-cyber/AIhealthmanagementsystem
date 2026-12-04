import { computed, Injectable, signal } from '@angular/core';
import { api } from './api';
import { Department, DEPARTMENT_FALLBACK } from './departments.data';

/** Shape of GET /api/departments (no highlights; those are presentation-only). */
type ApiDepartment = Omit<Department, 'highlights'>;

const HIGHLIGHTS = new Map(DEPARTMENT_FALLBACK.map((d) => [d.slug, d.highlights]));

/**
 * Live departments with their doctors, straight from the database (Specs/departments.md).
 * Until the first response arrives (or if the API is down) the built-in department details
 * are shown without doctors. Pages call `refresh()` when they open, so admin changes appear
 * without reloading the site.
 */
@Injectable({ providedIn: 'root' })
export class DepartmentsStore {
  private readonly list = signal<Department[]>(DEPARTMENT_FALLBACK);
  /** True once the live list has arrived at least once. */
  readonly loaded = signal(false);
  readonly failed = signal(false);

  readonly departments = this.list.asReadonly();
  readonly doctorCount = computed(() => this.list().reduce((n, d) => n + d.doctors.length, 0));

  private inFlight: Promise<void> | null = null;

  constructor() {
    void this.refresh();
  }

  find(slug: string): Department | undefined {
    return this.list().find((d) => d.slug === slug);
  }

  /** Fetches the latest departments and doctors. Concurrent calls share one request. */
  refresh(): Promise<void> {
    this.inFlight ??= api
      .get<ApiDepartment[]>('/departments')
      .then(({ data }) => {
        this.list.set(data.map((d) => ({ ...d, highlights: HIGHLIGHTS.get(d.slug) ?? [] })));
        this.loaded.set(true);
        this.failed.set(false);
      })
      .catch(() => this.failed.set(true))
      .finally(() => (this.inFlight = null));
    return this.inFlight;
  }
}
