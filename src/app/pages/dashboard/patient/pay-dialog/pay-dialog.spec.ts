import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AxiosError, AxiosResponse } from 'axios';
import { of } from 'rxjs';
import { Bill, patientApi } from '../patient.api';
import { PayDialog } from './pay-dialog';

const BILL: Bill = {
  id: 9,
  invoiceNo: 'INV-202612-00009',
  fee: 800,
  gstRate: 18,
  gst: 144,
  total: 944,
  status: 'pending',
  method: null,
  methodDetail: null,
  transactionId: null,
  failureReason: null,
  paidAt: null,
  createdAt: '2026-12-04 09:55:00',
  appointmentId: 3,
  date: '2026-12-08',
  time: '10:30',
  type: 'regular',
  appointmentStatus: 'pending',
  doctor: 'Dr. Asha Verma',
  doctorTitle: 'Cardiologist',
  department: 'Cardiology',
  patient: 'Ravi Kumar',
  patientEmail: 'ravi@example.test',
  patientPhone: null,
};

/** Protected members, for driving the component in tests. */
type PayInternals = {
  method: { set(v: string): void };
  card: Record<'name' | 'number' | 'expiry' | 'cvv', { set(v: string): void; (): string }>;
  vpa: { set(v: string): void };
  outcome: () => string | null;
  error: () => string;
  paying: () => boolean;
  bill: () => Bill;
  formatCard(v: string): void;
  formatExpiry(v: string): void;
  pay(): Promise<void>;
  retry(): void;
  close(): void;
};

describe('PayDialog (dummy gateway)', () => {
  const ref = {
    disableClose: false,
    close: vi.fn(),
    backdropClick: () => of(),
    keydownEvents: () => of(),
  };

  beforeEach(async () => {
    ref.close.mockReset();
    vi.spyOn(patientApi, 'banks').mockResolvedValue([{ code: 'SBI', name: 'State Bank of India' }]);
    await TestBed.configureTestingModule({
      imports: [PayDialog],
      providers: [
        { provide: MatDialogRef, useValue: ref },
        { provide: MAT_DIALOG_DATA, useValue: { bill: BILL, patientId: 5 } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function create() {
    const fixture = TestBed.createComponent(PayDialog);
    fixture.detectChanges();
    return { fixture, c: fixture.componentInstance as unknown as PayInternals };
  }

  it('shows the amount on the Pay button and blocks closing during payment', async () => {
    const { fixture } = create();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('944');
    expect(ref.disableClose).toBe(true);
  });

  it('groups card digits in fours and formats the expiry as MM/YY', () => {
    const { c } = create();
    c.formatCard('4242a4242424242424299');
    expect(c.card.number()).toBe('4242 4242 4242 4242 429');
    c.formatExpiry('1230');
    expect(c.card.expiry()).toBe('12/30');
    c.formatExpiry('1');
    expect(c.card.expiry()).toBe('1');
  });

  it('a successful card payment shows success and clears the CVV', async () => {
    vi.useFakeTimers();
    const pay = vi
      .spyOn(patientApi, 'pay')
      .mockResolvedValue({ ...BILL, status: 'paid', transactionId: 'TXN1' });
    const { c } = create();
    c.card.name.set('Ravi');
    c.formatCard('4242424242424242');
    c.formatExpiry('1230');
    c.card.cvv.set('123');

    const done = c.pay();
    expect(c.paying()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    await done;

    expect(pay).toHaveBeenCalledWith(9, {
      method: 'card',
      details: { name: 'Ravi', number: '4242 4242 4242 4242', expiry: '12/30', cvv: '123' },
    });
    expect(c.outcome()).toBe('paid');
    expect(c.card.cvv()).toBe('');
    c.close();
    expect(ref.close).toHaveBeenCalledWith(expect.objectContaining({ status: 'paid' }));
  });

  it('a declined payment shows the failure screen and can be retried', async () => {
    vi.useFakeTimers();
    vi.spyOn(patientApi, 'pay').mockResolvedValue({
      ...BILL,
      status: 'failed',
      failureReason: 'UPI request declined by the payer.',
    });
    const { c } = create();
    c.method.set('upi');
    c.vpa.set('fail@upi');
    const done = c.pay();
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(c.outcome()).toBe('failed');
    c.retry();
    expect(c.outcome()).toBeNull();
  });

  it('shows the server message when the details are invalid', async () => {
    vi.useFakeTimers();
    vi.spyOn(patientApi, 'pay').mockRejectedValue(
      new AxiosError('Bad Request', '400', undefined, undefined, {
        status: 400,
        data: { message: 'Enter a valid card number.' },
      } as AxiosResponse),
    );
    const { c } = create();
    const done = c.pay();
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(c.error()).toBe('Enter a valid card number.');
    expect(c.outcome()).toBeNull();
    expect(c.paying()).toBe(false);
  });
});
