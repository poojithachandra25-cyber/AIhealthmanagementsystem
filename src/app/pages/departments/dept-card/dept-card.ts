import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { accentVars, Department } from '../../../core/departments.data';
import { aiDoctorImage, doctorImage } from '../../../core/doctor-avatar';

/** Colour-coded department card linking to the department's doctors page. */
@Component({
  selector: 'app-dept-card',
  imports: [RouterLink, MatIconModule],
  templateUrl: './dept-card.html',
  styleUrl: './dept-card.scss',
})
export class DeptCard {
  readonly dept = input.required<Department>();
  protected readonly accent = computed(() => accentVars(this.dept()));
  /** Up to four faces in the team strip. */
  protected readonly faces = computed(() => this.dept().doctors.slice(0, 4));
  protected readonly doctorImage = doctorImage;

  /** A photo that fails to load falls back to the AI-generated doctor image. */
  protected photoFailed(event: Event, name: string): void {
    const img = event.target as HTMLImageElement;
    const fallback = aiDoctorImage(name);
    if (img.src !== fallback) img.src = fallback;
  }
}
