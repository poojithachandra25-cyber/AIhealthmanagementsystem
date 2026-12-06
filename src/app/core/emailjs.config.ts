// EmailJS settings for the Contact page (Specs/contact.md). "Send message" emails the form
// through EmailJS straight from the browser.
//
// The Public Key comes from the EmailJS dashboard: Account → General → Public Key. EmailJS
// designs it to be used in the browser, so it is fine in frontend code. To stop others
// misusing it, add your site's domain under Account → Security → "Allowed origins".
export const EMAILJS = {
  serviceId: 'service_zle00nr',
  templateId: 'template_aicclw8',
  /** Paste your EmailJS Public Key here. While it is empty, messages are only saved to the database. */
  publicKey: '-yDkS4-rMnMp36_Ig',
  /** Where Contact-page messages are delivered (template "To Email": {{to_email}}). */
  toEmail: 'poojithachandra25@gmail.com',
} as const;

export const emailJsReady = () => EMAILJS.publicKey.trim().length > 0;
