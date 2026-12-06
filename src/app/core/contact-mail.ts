// Sends a Contact-page message by email through EmailJS (Specs/contact.md).
import { EMAILJS, emailJsReady } from './emailjs.config';

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/**
 * Template variables sent to EmailJS. The template can use any of these names, for example
 * {{name}} / {{from_name}}, {{email}} / {{from_email}} / {{reply_to}}, {{subject}} / {{title}},
 * {{message}} and {{time}}; {{to_email}} is the inbox that receives it.
 */
export function templateParams(m: ContactMessage): Record<string, string> {
  const subject = m.subject.trim() || 'New message from the MedPoint website';
  return {
    to_email: EMAILJS.toEmail,
    name: m.name.trim(),
    from_name: m.name.trim(),
    email: m.email.trim(),
    from_email: m.email.trim(),
    reply_to: m.email.trim(),
    subject,
    title: subject,
    message: m.message.trim(),
    time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
  };
}

/** Turns an EmailJS failure (EmailJSResponseStatus or a network error) into UI text. */
export function emailErrorText(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const text = String((err as { text?: string })?.text ?? '');
  if (status === 0 || err instanceof TypeError) {
    return "We couldn't reach the email service. Check your connection and try again.";
  }
  if (status === 429) return 'Too many messages were sent just now. Please wait a minute and try again.';
  if (/public key|user id/i.test(text)) return 'The email service is not set up correctly (Public Key).';
  if (/service id|template id/i.test(text)) return 'The email service is not set up correctly (service or template ID).';
  return text ? `The email could not be sent: ${text}` : 'The email could not be sent. Please try again.';
}

/**
 * Emails the message. Returns false (without sending) while no Public Key is configured.
 * The SDK is loaded on demand, so it only downloads on the Contact page when needed.
 */
export async function sendContactEmail(m: ContactMessage): Promise<boolean> {
  if (!emailJsReady()) return false;
  const emailjs = await import('@emailjs/browser');
  await emailjs.send(EMAILJS.serviceId, EMAILJS.templateId, templateParams(m), {
    publicKey: EMAILJS.publicKey,
    // Stops a stuck form being resent over and over (EmailJS allows one send per 10 s here).
    limitRate: { id: 'medpoint-contact', throttle: 10_000 },
  });
  return true;
}
