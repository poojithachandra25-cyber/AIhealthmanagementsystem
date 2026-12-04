import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { NotifyService } from '../../../core/notify.service';
import { Signup } from './signup';

@Component({ template: '' })
class Stub {}

describe('Sign up: admin invite code', () => {
  const register = vi.fn();

  beforeEach(async () => {
    localStorage.clear();
    register.mockReset().mockResolvedValue({ name: 'Test' });
    await TestBed.configureTestingModule({
      imports: [Signup],
      providers: [
        // Sign up navigates to the dashboard afterwards; a stub route keeps that quiet.
        provideRouter([{ path: 'dashboard', component: Stub }]),
        { provide: AuthService, useValue: { register, user: () => null } },
        { provide: NotifyService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
  });

  async function setup() {
    const fixture = TestBed.createComponent(Signup);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const fillCommon = () => {
      type('input[formControlName=name]', 'Asha Verma');
      type('input[formControlName=email]', 'asha@example.test');
      type('input[formControlName=password]', 'secret-123');
      type('input[formControlName=confirmPassword]', 'secret-123');
      el.querySelector<HTMLInputElement>('mat-checkbox input')!.click();
    };
    const chooseRole = async (label: string) => {
      // Role buttons read "<icon name> Label tagline"; match the capitalised label.
      [...el.querySelectorAll<HTMLButtonElement>('.role-option')]
        .find((b) => b.textContent?.includes(label))!
        .click();
      await fixture.whenStable();
    };
    const submit = async () => {
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await fixture.whenStable();
    };
    return { fixture, el, type, fillCommon, chooseRole, submit };
  }

  it('does not ask patients for an invite code', async () => {
    const { el, fillCommon, submit } = await setup();
    expect(el.querySelector('input[formControlName=adminCode]')).toBeNull();
    fillCommon();
    await submit();
    expect(register).toHaveBeenCalledWith(
      expect.not.objectContaining({ adminCode: expect.anything() }),
    );
    expect(register.mock.calls[0][0].role).toBe('patient');
  });

  it('requires the invite code for Admin and sends it', async () => {
    const { el, type, fillCommon, chooseRole, submit } = await setup();
    await chooseRole('Admin');
    expect(el.querySelector('input[formControlName=adminCode]')).not.toBeNull();
    fillCommon();
    await submit();
    expect(register).not.toHaveBeenCalled(); // code missing

    type('input[formControlName=adminCode]', '  MEDPOINT-ADMIN-TEST ');
    await submit();
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'admin', adminCode: 'MEDPOINT-ADMIN-TEST' }),
    );
  });

  it('switching back from Admin drops the code requirement', async () => {
    const { el, fillCommon, chooseRole, submit } = await setup();
    await chooseRole('Admin');
    await chooseRole('Patient');
    expect(el.querySelector('input[formControlName=adminCode]')).toBeNull();
    fillCommon();
    await submit();
    expect(register).toHaveBeenCalledTimes(1);
  });
});
