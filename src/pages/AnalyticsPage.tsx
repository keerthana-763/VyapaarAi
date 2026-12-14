import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { BusinessMetricsSummary } from '../types';
import { formatINR } from '../utils/format';

const CHART_COLORS = ['#0F2342', '#0D9488', '#2563EB', '#D97706', '#16A34A', '#DC2626', '#475569'];

export function AnalyticsPage() {
  const { language } = useAuth();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [metrics, setMetrics] = useState<BusinessMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ period: 'all' });
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await apiRequest<BusinessMetricsSummary>(`/api/analytics/summary?${qs.toString()}`);
      setMetrics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales trend analytics.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {translate(language, 'navAnalytics')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Visual revenue, profit, product performance, category share, and expense charts computed live from your database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Filter start date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Filter end date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {loading && !metrics ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : metrics ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Daily Revenue Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Daily Revenue Trend</h2>
            <p className="mb-4 text-xs text-slate-500">Revenue collected per day</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#0F2342" fill="#0F2342" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Weekly Sales & Monthly Revenue */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Weekly Sales vs Operating Expenses</h2>
            <p className="mb-4 text-xs text-slate-500">Weekly comparison of revenue and operating costs</p>
            {metrics.weeklySeries.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">No weekly data yet.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.weeklySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                    <Legend />
                    <Bar dataKey="revenue" name="Revenue" fill="#0F2342" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="operatingExpenses" name="Operating Expenses" fill="#D97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 3. Monthly Revenue & Profit Trend */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Monthly Revenue &amp; Net Profit Trend</h2>
            <p className="mb-4 text-xs text-slate-500">Gross profit and estimated net profit across months</p>
            {metrics.monthlySeries.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">No monthly data yet.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#0F2342" strokeWidth={2} />
                    <Line type="monotone" dataKey="grossProfit" name="Gross Profit" stroke="#0D9488" strokeWidth={2} />
                    <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#16A34A" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 4. Category-Wise Sales Pie Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Category-Wise Sales Distribution</h2>
            <p className="mb-4 text-xs text-slate-500">Share of sales revenue by product category</p>
            {metrics.categorySales.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">No category sales yet.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.categorySales}
                      dataKey="revenue"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={88}
                      label={(entry) => entry.name ?? ''}
                    >
                      {metrics.categorySales.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 5. Product Performance Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Product Performance (Top Products)</h2>
            <p className="mb-4 text-xs text-slate-500">Revenue and gross profit per product</p>
            {metrics.productPerformance.filter((p) => p.revenue > 0).length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">No product sales yet.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.productPerformance.filter((p) => p.revenue > 0).slice(0, 6)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                    <Legend />
                    <Bar dataKey="revenue" name="Revenue" fill="#0F2342" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="grossProfit" name="Gross Profit" fill="#0D9488" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 6. Expense Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-slate-900">Expense Breakdown by Category</h2>
            <p className="mb-4 text-xs text-slate-500">Total spending across shop expense categories</p>
            {metrics.expenseBreakdown.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">No expenses recorded yet.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.expenseBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                    <Bar dataKey="amount" name="Amount" fill="#D97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
