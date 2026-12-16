import { Component, computed, OnInit, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { errorMessage } from '../../../../core/api';
import { fromIso, fullDate, timeLabel } from '../../dashboard.data';
import { BILL_STATUS, money, moneyWhole, PaymentMethod } from '../../patient/patient.api';
import { adminApi, Revenue } from '../admin.api';
import { dateLocale, t, tk, tn } from '../../../../core/i18n/i18n';

/** Categorical slots 1–3 of the validated reference palette, in fixed order. */
const METHODS: { key: PaymentMethod; label: string; color: string }[] = [
  { key: 'card', label: tk('Card'), color: 'var(--series-1)' },
  { key: 'upi', label: 'UPI', color: 'var(--series-2)' },
  { key: 'netbanking', label: tk('Net banking'), color: 'var(--series-3)' },
];

/** Round a raw axis step up to 1, 2 or 5 × 10ⁿ. */
const niceStep = (raw: number) => {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return ([1, 2, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow;
};

/** Revenue from bill payments, as a dashboard: /dashboard?view=revenue */
@Component({
  selector: 'app-admin-revenue',
  imports: [MatIconModule, MatProgressSpinnerModule],
  templateUrl: './revenue-view.html',
  styleUrl: './revenue-view.scss',
})
export class AdminRevenueView implements OnInit {
  /** Translates dashboard text (EN | हिं toggle). */
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly money = money;
  protected readonly moneyWhole = moneyWhole;
  protected readonly billMeta = BILL_STATUS;
  protected readonly fullDate = (iso: string) => fullDate(fromIso(iso));
  protected readonly timeLabel = timeLabel;

  protected readonly data = signal<Revenue | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  /** Index of the hovered/focused month column, for the tooltip. */
  protected readonly hover = signal<number | null>(null);

  protected readonly kpis = computed(() => {
    const tot = this.data()?.totals;
    if (!tot) return [];
    const change = tot.lastMonth ? Math.round(((tot.thisMonth - tot.lastMonth) / tot.lastMonth) * 100) : null;
    return [
      {
        icon: 'payments',
        label: tk('Total revenue'),
        value: money(tot.collected),
        note: tn(tot.paidCount, '{n} successful payment', '{n} successful payments'),
      },
      {
        icon: 'calendar_month',
        label: tk('This month'),
        value: money(tot.thisMonth),
        note:
          change === null
            ? t('Last month {amount}', { amount: moneyWhole(tot.lastMonth) })
            : t('{change}% vs last month', { change: `${change >= 0 ? '+' : ''}${change}` }),
      },
      {
        icon: 'medical_services',
        label: tk('Consultation fees'),
        value: money(tot.net),
        note: t('+ {amount} GST collected', { amount: money(tot.gst) }),
      },
      {
        icon: 'pending_actions',
        label: tk('Pending dues'),
        value: money(tot.due),
        note: t('{due} unpaid · {failed} failed · {refunded} refunded', {
          due: tot.dueCount,
          failed: tot.failedCount,
          refunded: money(tot.refunded),
        }),
      },
    ];
  });

  /** Last 6 months, oldest first, including months with no revenue. */
  protected readonly months = computed(() => {
    const rows = this.data()?.byMonth ?? [];
    const list = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = rows.find((r) => r.month === key);
      return {
        key,
        label: d.toLocaleString(dateLocale(), { month: 'short' }),
        long: d.toLocaleString(dateLocale(), { month: 'long', year: 'numeric' }),
        revenue: row?.revenue ?? 0,
        bills: row?.bills ?? 0,
      };
    });
    const max = Math.max(...list.map((m) => m.revenue));
    const step = niceStep(Math.max(max, 1000) / 4);
    const top = Math.max(step * 4, Math.ceil(max / step) * step);
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    return { list, top, ticks, empty: max === 0 };
  });

  protected readonly departments = computed(() => {
    const rows = this.data()?.byDepartment ?? [];
    const max = Math.max(1, ...rows.map((r) => r.revenue));
    return rows.map((r) => ({ ...r, pct: (r.revenue / max) * 100 }));
  });

  protected readonly methods = computed(() => {
    const rows = this.data()?.byMethod ?? [];
    const total = rows.reduce((n, r) => n + r.revenue, 0);
    return METHODS.map((m) => {
      const row = rows.find((r) => r.method === m.key);
      const revenue = row?.revenue ?? 0;
      return { ...m, revenue, bills: row?.bills ?? 0, share: total ? Math.round((revenue / total) * 100) : 0 };
    });
  });
  protected readonly methodTotal = computed(() => this.methods().reduce((n, m) => n + m.revenue, 0));

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  protected async load(): Promise<void> {
    this.error.set('');
    try {
      this.data.set(await adminApi.revenue());
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  /** Short axis label: ₹0, ₹500, ₹1.5k, ₹20k. */
  protected axis(n: number): string {
    return n >= 1000 ? `₹${(n / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 })}k` : `₹${n}`;
  }
}
