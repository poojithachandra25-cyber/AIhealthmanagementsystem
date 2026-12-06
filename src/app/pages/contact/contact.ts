import { Component, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { api, errorMessage } from '../../core/api';
import { emailErrorText, sendContactEmail } from '../../core/contact-mail';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-contact',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
})
export class Contact {
  private readonly notify = inject(NotifyService);
  private readonly formDirective = viewChild(FormGroupDirective);

  protected readonly sending = signal(false);

  protected readonly contacts = [
    { label: 'Emergency number', value: '+1 (800) 123-4567', icon: 'phone' },
    { label: 'Email', value: 'poojithachandra25@gmail.com', icon: 'mail' },
    { label: 'Address', value: '123 Medical Road, City', icon: 'location_on' },
  ];

  protected readonly hours = [
    { day: 'Monday – Friday', time: '8:00 AM – 8:00 PM' },
    { day: 'Saturday', time: '9:00 AM – 5:00 PM' },
    { day: 'Sunday', time: 'Emergency only' },
  ];

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(190)]],
    subject: ['', Validators.maxLength(200)],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(5000)]],
  });

  /**
   * "Send message" (Specs/contact.md): emails the message through EmailJS and keeps a copy in
   * the database, so no message is lost if one of the two fails.
   */
  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const message = this.form.getRawValue();
    this.sending.set(true);
    try {
      const [mail, saved] = await Promise.allSettled([
        sendContactEmail(message),
        api.post<{ message: string }>('/contact', message),
      ]);

      if (mail.status === 'fulfilled' && mail.value) {
        this.notify.success(`Thanks, ${message.name.trim()}! Your message has been sent. We'll reply to ${message.email.trim()}.`);
      } else if (mail.status === 'rejected') {
        this.notify.error(
          saved.status === 'fulfilled'
            ? `${emailErrorText(mail.reason)} Your message was saved and our team will still see it.`
            : emailErrorText(mail.reason),
        );
        if (saved.status === 'rejected') return; // keep what they typed so they can retry
      } else if (saved.status === 'fulfilled') {
        // No EmailJS Public Key configured yet: the message is stored for the team.
        this.notify.success(saved.value.data.message);
      } else {
        this.notify.error(errorMessage(saved.reason));
        return;
      }
      // resetForm() also clears the "submitted" state, so the empty fields don't show errors.
      this.formDirective()?.resetForm();
    } finally {
      this.sending.set(false);
    }
  }
}
