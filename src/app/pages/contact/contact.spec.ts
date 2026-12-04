import { TestBed } from '@angular/core/testing';
import { api } from '../../core/api';
import { EMAILJS } from '../../core/emailjs.config';
import { NotifyService } from '../../core/notify.service';
import { Contact } from './contact';

const setKey = (key: string) => ((EMAILJS as { publicKey: string }).publicKey = key);

describe('Contact page: Send message', () => {
  const notify = { success: vi.fn(), error: vi.fn() };
  const realKey = EMAILJS.publicKey;

  beforeEach(async () => {
    setKey('');
    notify.success.mockReset();
    notify.error.mockReset();
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Contact],
      providers: [{ provide: NotifyService, useValue: notify }],
    }).compileComponents();
  });

  afterEach(() => {
    setKey(realKey);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function fillAndSend() {
    const fixture = TestBed.createComponent(Contact);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    type('input[formControlName=name]', 'Asha Verma');
    type('input[formControlName=email]', 'asha@example.test');
    type('input[formControlName=subject]', 'Appointment');
    type('textarea[formControlName=message]', 'Please call me back about my appointment.');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    // Wait for the async submit (which loads the EmailJS SDK on first use) to finish.
    await vi.waitFor(() => {
      if (notify.success.mock.calls.length + notify.error.mock.calls.length === 0)
        throw new Error('pending');
    });
    await fixture.whenStable();
    return { fixture, el };
  }

  it('does nothing but show errors when the form is empty', async () => {
    const post = vi.spyOn(api, 'post');
    const fixture = TestBed.createComponent(Contact);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[type=submit]')!
      .click();
    await fixture.whenStable();
    expect(post).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('mat-error').length,
    ).toBeGreaterThan(0);
  });

  it('emails through EmailJS, saves a copy and clears the form without error messages', async () => {
    setKey('test_public_key');
    const fetchSpy = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { message: 'saved' } });

    const { el } = await fillAndSend();

    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body).template_id).toBe('template_aicclw8');
    expect(post).toHaveBeenCalledWith(
      '/contact',
      expect.objectContaining({ email: 'asha@example.test' }),
    );
    expect(notify.success).toHaveBeenCalledWith(
      expect.stringContaining('Your message has been sent'),
    );
    expect(el.querySelector<HTMLInputElement>('input[formControlName=name]')!.value).toBe('');
    expect(el.querySelectorAll('mat-error').length).toBe(0);
  });

  it('tells the user when the email fails but the message was saved', async () => {
    setKey('bad_key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('The Public Key is invalid', { status: 400 })),
    );
    vi.spyOn(api, 'post').mockResolvedValue({ data: { message: 'saved' } });

    await fillAndSend();

    expect(notify.error).toHaveBeenCalledWith(expect.stringContaining('Your message was saved'));
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('keeps what was typed when both the email and the save fail', async () => {
    setKey('bad_key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    vi.spyOn(api, 'post').mockRejectedValue(new Error('offline'));

    const { el } = await fillAndSend();

    expect(notify.error).toHaveBeenCalledWith(
      expect.stringContaining("couldn't reach the email service"),
    );
    expect(el.querySelector<HTMLInputElement>('input[formControlName=name]')!.value).toBe(
      'Asha Verma',
    );
  });

  it('without a Public Key, saves the message and confirms', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(api, 'post').mockResolvedValue({
      data: { message: 'Thanks! Our team will get back to you shortly.' },
    });

    await fillAndSend();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('Thanks! Our team will get back to you shortly.');
  });
});
