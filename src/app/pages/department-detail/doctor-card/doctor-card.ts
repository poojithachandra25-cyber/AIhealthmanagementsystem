import { Component, computed, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Doctor, doctorProfile } from '../../../core/departments.data';
import { aiDoctorImage } from '../../../core/doctor-avatar';

/** Professional doctor profile card with a "Book an Appointment" action. */
@Component({
  selector: 'app-doctor-card',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './doctor-card.html',
  styleUrl: './doctor-card.scss',
})
export class DoctorCard {
  readonly doctor = input.required<Doctor>();
  readonly department = input.required<string>();

  protected readonly profile = computed(() => doctorProfile(this.doctor()));
  private readonly photoFailed = signal(false);

  /** True when the doctor has no usable photo and the AI-generated image is shown instead. */
  protected readonly usesAiImage = computed(() => !this.doctor().image || this.photoFailed());
  protected readonly photo = computed(() =>
    this.usesAiImage() ? aiDoctorImage(this.doctor().name) : this.doctor().image!,
  );

  protected onPhotoError(): void {
    this.photoFailed.set(true);
  }
}
