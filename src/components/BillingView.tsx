import { useState } from 'react';
import { Calendar, CheckCircle2, Clock, Download } from 'lucide-react';
import { InvoiceItem } from '../types';

interface BillingViewProps {
  invoices: InvoiceItem[];
}

const MONTHLY_BUDGET = 25000;

export function BillingView({ invoices }: BillingViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending' | 'Scheduled'>('All');

  const totalSpend = invoices.reduce((acc, inv) => acc + inv.amount, 0);
  const paidSpend = invoices
    .filter((inv) => inv.status === 'Paid')
    .reduce((acc, inv) => acc + inv.amount, 0);
  const remaining = MONTHLY_BUDGET - totalSpend;

  const visibleInvoices = invoices.filter((inv) =>
    statusFilter === 'All' ? true : inv.status === statusFilter
  );

  const handleDownloadCsv = () => {
    const header = ['Invoice ID', 'Vendor', 'Category', 'Workstream', 'Date', 'Amount (USD)', 'Status'];
    const rows = visibleInvoices.map((inv) => [
      inv.id,
      `"${inv.vendor}"`,
      `"${inv.category}"`,
      `"${inv.project}"`,
      inv.date,
      inv.amount.toFixed(2),
      inv.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relay-december-ledger.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Operations Ledger
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            December 2026 infrastructure, tooling, and compliance expenditure
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 3-Column Financial Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Committed Spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            ${totalSpend.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            ${paidSpend.toLocaleString('en-US', { minimumFractionDigits: 2 })} settled
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Monthly Allocation
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            ${MONTHLY_BUDGET.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Approved Q4 ceiling
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Remaining Runway
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            ${remaining.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {Math.round((remaining / MONTHLY_BUDGET) * 100)}% unallocated
          </p>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
        {(['All', 'Paid', 'Pending', 'Scheduled'] as const).map((tab) => {
          const active = statusFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Ledger Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-6 pr-3">Invoice</th>
                <th className="py-2.5 px-3">Vendor</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Workstream</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Date</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {visibleInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors duration-150"
                >
                  <td className="py-3 pl-6 pr-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {inv.id}
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {inv.vendor}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {inv.category}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {inv.project}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {inv.status === 'Paid' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Paid</span>
                      </span>
                    )}
                    {inv.status === 'Pending' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pending</span>
                      </span>
                    )}
                    {inv.status === 'Scheduled' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Scheduled</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {inv.date}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-right font-mono text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    ${inv.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
