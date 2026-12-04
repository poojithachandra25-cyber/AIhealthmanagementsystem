import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AxiosError, AxiosResponse } from 'axios';
import { Appointment, Doctor, patientApi, Slot } from '../patient.api';
import { BookDialog } from './book-dialog';

const DOCTOR: Doctor = {
  id: 4,
  name: 'Dr. Asha Verma',
  title: 'Cardiologist',
  experience: 12,
  image: null as unknown as string,
  department: 'Cardiology',
  departmentSlug: 'cardiology',
  accentFrom: '#e11d48',
  accentTo: '#fb7185',
  consultationFee: 800,
  emergencyFee: 1500,
  availability: [1, 2, 3, 4, 5].map((day) => ({ day, start: '10:00', end: '14:00' })),
};
const SLOTS: Slot[] = [
  { time: '10:00', available: true },
  { time: '10:30', available: false },
  { time: '11:00', available: true },
];

type BookInternals = {
  date: () => Date | null;
  slots: () => Slot[];
  loadingSlots: () => boolean;
  slotError: () => string;
  openSlots: () => number;
  charges: () => { fee: number; gst: number; total: number };
  canSubmit: () => boolean;
  error: () => string;
  type: { set(v: string): void };
  time: { set(v: string | null): void };
  reason: { set(v: string): void };
  pickDate(d: Date | null): Promise<void>;
  submit(): Promise<void>;
};

/** A promise you resolve later, to control the order API answers arrive in. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('BookDialog', () => {
  const ref = { close: vi.fn() };

  beforeEach(async () => {
    ref.close.mockReset();
    await TestBed.configureTestingModule({
      imports: [BookDialog],
      providers: [
        { provide: MatDialogRef, useValue: ref },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { doctor: DOCTOR, bookingWindowDays: 60, gstRate: 18 },
        },
      ],
    }).compileComponents();
  });
  afterEach(() => vi.restoreAllMocks());

  const create = () =>
    TestBed.createComponent(BookDialog).componentInstance as unknown as BookInternals;
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it('opens on the next consulting day (Mon–Fri) with its slots', async () => {
    vi.spyOn(patientApi, 'slots').mockResolvedValue(SLOTS);
    const c = create();
    await flush();
    const day = c.date()!.getDay();
    expect(day).toBeGreaterThanOrEqual(1);
    expect(day).toBeLessThanOrEqual(5);
    expect(c.openSlots()).toBe(2);
    expect(c.loadingSlots()).toBe(false);
  });

  it('prices regular and emergency visits with 18% GST', async () => {
    vi.spyOn(patientApi, 'slots').mockResolvedValue(SLOTS);
    const c = create();
    expect(c.charges()).toEqual({ fee: 800, gst: 144, total: 944 });
    c.type.set('emergency');
    expect(c.charges()).toEqual({ fee: 1500, gst: 270, total: 1770 });
  });

  it('ignores a slow answer for an earlier date (no wrong "no slots", spinner stays on)', async () => {
    const first = deferred<Slot[]>();
    const second = deferred<Slot[]>();
    vi.spyOn(patientApi, 'slots')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const c = create(); // request 1 (initial date)
    const next = new Date(c.date()!);
    next.setDate(next.getDate() + 7);
    void c.pickDate(next); // request 2

    first.resolve([]); // the stale answer arrives first
    await flush();
    expect(c.loadingSlots()).toBe(true);
    expect(c.slots()).toEqual([]);

    second.resolve(SLOTS);
    await flush();
    expect(c.loadingSlots()).toBe(false);
    expect(c.slots()).toEqual(SLOTS);
  });

  it('books the chosen slot and closes with the appointment', async () => {
    vi.spyOn(patientApi, 'slots').mockResolvedValue(SLOTS);
    const book = vi.spyOn(patientApi, 'book').mockResolvedValue({ id: 99 } as Appointment);
    const c = create();
    await flush();
    expect(c.canSubmit()).toBe(false);
    c.time.set('11:00');
    c.reason.set('  Chest pain  ');
    expect(c.canSubmit()).toBe(true);
    await c.submit();
    expect(book).toHaveBeenCalledWith(
      expect.objectContaining({
        doctorId: 4,
        time: '11:00',
        type: 'regular',
        reason: 'Chest pain',
      }),
    );
    expect(ref.close).toHaveBeenCalledWith({ id: 99 });
  });

  it('when the slot was just taken, shows why and reloads the slots', async () => {
    const slots = vi.spyOn(patientApi, 'slots').mockResolvedValue(SLOTS);
    vi.spyOn(patientApi, 'book').mockRejectedValue(
      new AxiosError('Conflict', '409', undefined, undefined, {
        status: 409,
        data: { message: 'That slot was just taken or has passed. Please pick another.' },
      } as AxiosResponse),
    );
    const c = create();
    await flush();
    c.time.set('10:00');
    await c.submit();
    expect(c.error()).toContain('just taken');
    expect(ref.close).not.toHaveBeenCalled();
    expect(slots).toHaveBeenCalledTimes(2);
  });
});
