import { Download, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import { formatDateTime } from '../utils/format';

type ReportType = 'daily_sales' | 'weekly_sales' | 'monthly_sales' | 'expenses' | 'profit' | 'inventory';

interface ReportPayload {
  reportType: ReportType;
  generatedAt: string;
  headers: string[];
  rows: Array<Array<string | number | boolean>>;
}

const REPORT_TYPES: Array<{ id: ReportType; label: string }> = [
  { id: 'daily_sales', label: 'Daily Sales Report' },
  { id: 'weekly_sales', label: 'Weekly Sales Report' },
  { id: 'monthly_sales', label: 'Monthly Sales Report' },
  { id: 'expenses', label: 'Expense Report' },
  { id: 'profit', label: 'Profit Summary Report' },
  { id: 'inventory', label: 'Inventory Stock Report' },
];

export function ReportsPage() {
  const { language, user } = useAuth();
  const [reportType, setReportType] = useState<ReportType>('daily_sales');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await apiRequest<ReportPayload>(`/api/analytics/reports/${reportType}?${qs.toString()}`);
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setDownloading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ format: 'csv' });
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const csvText = await apiRequest<string>(`/api/analytics/reports/${reportType}?${qs.toString()}`);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vyapaarai-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{translate(language, 'navReports')}</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Generate live business reports from your database, export as CSV, or print clean statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? 'Exporting...' : translate(language, 'exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{translate(language, 'printReport')}</span>
          </button>
        </div>
      </div>

      {/* Report Selector & Date Filter */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                reportType === rt.id
                  ? 'bg-[#0F2342] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            aria-label="Start date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            aria-label="End date"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {/* Printable Report Table */}
      <div className="print-only-full rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {user?.businessName} — {REPORT_TYPES.find((r) => r.id === reportType)?.label}
            </h2>
            <p className="text-xs text-slate-500">
              Generated {report ? formatDateTime(report.generatedAt) : ''} · Prepared with VyapaarAI
            </p>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Generating report...</p>
        ) : !report || report.rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No records found for this report and date range.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  {report.headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3 py-2.5 ${
                          typeof cell === 'number' ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
