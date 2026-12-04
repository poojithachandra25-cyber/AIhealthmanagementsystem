import { emailErrorText, sendContactEmail, templateParams } from './contact-mail';
import { EMAILJS } from './emailjs.config';

const MESSAGE = {
  name: '  Asha Verma ',
  email: 'asha@example.test',
  subject: '',
  message: 'Please call me back about my appointment.',
};

/** EMAILJS is read-only in app code; tests switch the key on and off. */
const setKey = (key: string) => ((EMAILJS as { publicKey: string }).publicKey = key);

describe('contact-mail (EmailJS)', () => {
  const realKey = EMAILJS.publicKey;
  beforeEach(() => setKey(''));
  afterEach(() => {
    setKey(realKey);
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('sends the spec service and template IDs', () => {
    expect(EMAILJS.serviceId).toBe('service_zle00nr');
    expect(EMAILJS.templateId).toBe('template_aicclw8');
  });

  it('builds trimmed template params with common aliases and a default subject', () => {
    const p = templateParams(MESSAGE);
    expect(p['name']).toBe('Asha Verma');
    expect(p['from_name']).toBe('Asha Verma');
    expect(p['reply_to']).toBe('asha@example.test');
    expect(p['from_email']).toBe('asha@example.test');
    expect(p['subject']).toBe('New message from the MedPoint website');
    expect(p['message']).toBe('Please call me back about my appointment.');
  });

  it('does not call EmailJS while no Public Key is configured', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await expect(sendContactEmail(MESSAGE)).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('posts the message to the EmailJS API with the key, service and template', async () => {
    setKey('test_public_key');
    const fetchSpy = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(sendContactEmail(MESSAGE)).resolves.toBe(true);

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send');
    const body = JSON.parse(init.body);
    expect(body.user_id).toBe('test_public_key');
    expect(body.service_id).toBe('service_zle00nr');
    expect(body.template_id).toBe('template_aicclw8');
    expect(body.template_params.from_name).toBe('Asha Verma');
    expect(body.template_params.message).toContain('call me back');
  });

  it('rejects with the EmailJS status when sending fails', async () => {
    setKey('bad_key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('The Public Key is invalid', { status: 400 })),
    );
    const err = await sendContactEmail(MESSAGE).catch((e) => e);
    expect(err.status).toBe(400);
    expect(emailErrorText(err)).toBe('The email service is not set up correctly (Public Key).');
  });

  it('turns failures into readable text', () => {
    expect(emailErrorText({ status: 429, text: 'Too Many Requests' })).toContain('wait a minute');
    expect(emailErrorText(new TypeError('Failed to fetch'))).toContain("couldn't reach");
    expect(emailErrorText({ status: 400, text: 'The template ID is invalid' })).toContain(
      'template ID',
    );
    expect(emailErrorText({ status: 412, text: 'Gmail_API: Invalid grant' })).toBe(
      'The email could not be sent: Gmail_API: Invalid grant',
    );
  });
});
