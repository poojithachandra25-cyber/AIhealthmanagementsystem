import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { AdminDoctor } from './admin.api';
import { t, tn } from '../../../core/i18n/i18n';

/** Asks the admin to confirm deleting a doctor; resolves to true only when confirmed. */
export async function confirmDeleteDoctor(dialog: MatDialog, doctor: AdminDoctor): Promise<boolean> {
  const ref = dialog.open<DeleteDoctorDialog, AdminDoctor, boolean>(DeleteDoctorDialog, {
    data: doctor,
    width: '440px',
    maxWidth: 'calc(100vw - 24px)',
  });
  return !!(await firstValueFrom(ref.afterClosed()));
}

/** Lists what deleting a doctor removes: the profile, their account and their appointments. */
@Component({
  selector: 'app-delete-doctor-dialog',
  imports: [MatButtonModule, MatDialogModule, MatIconModule],
  template: `
    <div class="body">
      <span class="icon"><mat-icon>person_remove</mat-icon></span>
      <h2 mat-dialog-title>{{ t('Delete doctor?') }}</h2>
      <mat-dialog-content>
        <p>
          {{ t("Delete {name} ({department})? This can't be undone.", { name: d.name, department: d.department }) }}
        </p>
        <ul>
          <li><mat-icon>badge</mat-icon>{{ t('Their profile is removed from the website and booking.') }}</li>
          @if (d.hasAccount) {
            <li><mat-icon>no_accounts</mat-icon>{{ t('Their login account ({email}) is deleted and signed out.', { email: d.accountEmail ?? '' }) }}</li>
          }
          @if (d.appointments) {
            <li class="warn">
              <mat-icon>event_busy</mat-icon>
              {{ tn(d.appointments, '{n} appointment, with its bill, prescriptions and the medical records this doctor wrote, is deleted too.', '{n} appointments, with their bills, prescriptions and the medical records this doctor wrote, are deleted too.') }}
            </li>
          }
        </ul>
      </mat-dialog-content>
    </div>
    <mat-dialog-actions>
      <button mat-stroked-button [mat-dialog-close]="false" cdkFocusInitial>{{ t('Keep doctor') }}</button>
      <button mat-flat-button class="danger" [mat-dialog-close]="true">{{ t('Yes, delete') }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .body {
      display: grid;
      justify-items: center;
      padding-top: 24px;
      text-align: center;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #fee2e2;
      color: #b91c1c;

      mat-icon {
        font-size: 28px;
        width: 28px;
        height: 28px;
      }
    }
    h2 {
      padding-bottom: 0;
      font-weight: 800;
    }
    p {
      margin: 0 0 12px;
      color: var(--mp-ink);
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
      text-align: left;
    }
    li {
      display: flex;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 10px;
      background: var(--dash-bg);
      color: var(--mp-ink-soft);
      font-size: 0.84rem;
      font-weight: 600;

      &.warn {
        background: #fee2e2;
        color: #991b1b;
      }
      mat-icon {
        flex-shrink: 0;
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }
    mat-dialog-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 16px 24px 24px;
    }
    .danger {
      --mat-button-filled-container-color: #b91c1c;
      --mat-button-filled-label-text-color: #fff;
    }
  `,
})
export class DeleteDoctorDialog {
  /** Translates dashboard text (EN | हिं toggle). */
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly d = inject<AdminDoctor>(MAT_DIALOG_DATA);
}
