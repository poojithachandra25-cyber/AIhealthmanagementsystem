import { jsPDF } from 'jspdf';
import { buildInvoice, buildRecord } from './pdf';
import { Bill, MedicalRecord } from './patient.api';

/** The raw PDF; jsPDF writes page text as "(...) Tj" operators, so plain text is searchable. */
const pdfText = (doc: jsPDF) => doc.output();

const BILL: Bill = {
  id: 7,
  invoiceNo: 'INV-202612-00007',
  fee: 800,
  gstRate: 18,
  gst: 144,
  total: 944,
  status: 'paid',
  method: 'card',
  methodDetail: 'Visa •••• 4242',
  transactionId: 'TXN123',
  failureReason: null,
  paidAt: '2026-12-04 10:00:00',
  createdAt: '2026-12-04 09:55:00',
  appointmentId: 3,
  date: '2026-12-08',
  time: '10:30',
  type: 'regular',
  appointmentStatus: 'confirmed',
  doctor: 'Dr. Asha Verma',
  doctorTitle: 'Cardiologist',
  department: 'Cardiology',
  patient: 'Ravi Kumar',
  patientEmail: 'ravi@example.test',
  patientPhone: '+91 90000 00000',
};

const RECORD: MedicalRecord = {
  id: 11,
  type: 'prescription',
  title: 'Viral fever',
  details: 'Paracetamol 500 mg, 1 tab, TDS, 3 days',
  date: '2026-12-04',
  doctor: 'Dr. Asha Verma',
  department: 'Cardiology',
  fileName: null,
  fileMime: null,
  fileSize: null,
};
const PATIENT = { id: 5, name: 'Ravi Kumar', email: 'ravi@example.test' };

describe('patient PDFs (jsPDF 4)', () => {
  it('builds a one-page invoice with totals and payment status', async () => {
    const { doc, fileName } = await buildInvoice(BILL, 5);
    expect(fileName).toBe('MedPoint-Invoice-INV-202612-00007.pdf');
    expect(doc.getNumberOfPages()).toBe(1);
    const text = pdfText(doc);
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(text).toContain('TAX INVOICE');
    expect(text).toContain('INR 944.00');
    expect(text).toContain('SUCCESS');
  });

  it('shows the failure reason on a failed bill', async () => {
    const { doc } = await buildInvoice(
      { ...BILL, status: 'failed', paidAt: null, failureReason: 'Insufficient funds.' },
      5,
    );
    const text = pdfText(doc);
    expect(text).toContain('FAILED');
    expect(text).toContain('Insufficient funds.');
  });

  it('builds a prescription', async () => {
    const { doc, fileName } = await buildRecord(RECORD, PATIENT);
    expect(fileName).toBe('MedPoint-Prescription-2026-12-04-11.pdf');
    expect(doc.getNumberOfPages()).toBe(1);
    expect(pdfText(doc)).toContain('Viral fever');
  });

  it('continues a long record on extra pages instead of cutting it off', async () => {
    const details = Array.from(
      { length: 120 },
      (_, i) => `Line ${i + 1}: observation recorded during the visit.`,
    ).join('\n');
    const { doc, fileName } = await buildRecord(
      { ...RECORD, type: 'lab_report', title: 'Long report', details },
      PATIENT,
    );
    expect(fileName).toBe('MedPoint-Lab-Report-2026-12-04-11.pdf');
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const text = pdfText(doc);
    expect(text).toContain('Line 120: observation');
    // PDF strings escape parentheses, so "(continued)" is stored as "\(continued\)".
    expect(text).toContain('continued');
  });
});
