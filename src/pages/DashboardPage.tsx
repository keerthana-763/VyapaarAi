import {
  AlertTriangle,
  ArrowUpRight,
  Database,
  Package,
  Plus,
  ReceiptIndianRupee,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { translate } from '../i18n/translations';
import type { AppRoute } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/api';
import type { BusinessMetricsSummary } from '../types';
import { formatDateTime, formatINR } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onDataChanged: () => void;
}

export function DashboardPage({ onNavigate, onDataChanged }: DashboardPageProps) {
  const { user, language } = useAuth();
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('all');
  const [chartTab, setChartTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [metrics, setMetrics] = useState<BusinessMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<BusinessMetricsSummary>(`/api/analytics/summary?period=${period}`);
      setMetrics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      await apiRequest('/api/settings/demo/load', { method: 'POST' });
      await loadMetrics();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample data.');
    } finally {
      setLoadingDemo(false);
    }
  };

  if (loading && !metrics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error}
      </div>
    );
  }

  const s = metrics?.summary;
  const activeSalesSeries: Array<{
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }> =
    chartTab === 'daily'
      ? metrics?.dailySeries || []
      : chartTab === 'weekly'
      ? metrics?.weeklySeries || []
      : metrics?.monthlySeries || [];

  const isFreshShop = (s?.totalProducts || 0) === 0 && (s?.totalSalesCount || 0) === 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wide text-teal-700">
            Welcome back, {user?.fullName}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-900">
            {user?.businessName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {translate(language, 'tagline')} · {user?.businessCategory}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-200/70 p-1">
            {(
              [
                { id: 'daily', label: translate(language, 'periodDaily') },
                { id: 'weekly', label: translate(language, 'periodWeekly') },
                { id: 'monthly', label: translate(language, 'periodMonthly') },
                { id: 'all', label: translate(language, 'periodAll') },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  period === opt.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{translate(language, 'newSale')}</span>
          </button>
        </div>
      </div>

      {/* First-Time Empty Shop Optional Sample Data Setup */}
      {isFreshShop && (
        <div className="rounded-xl border border-teal-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Welcome to VyapaarAI! Your shop ledger is ready.
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Start by adding your real products in Inventory, or load clearly labeled sample Indian grocery data (Rice, Sugar, Cooking Oil, Biscuits, Milk, Soap) to explore charts and AI insights right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {translate(language, 'addProduct')}
              </button>
              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={loadingDemo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap cursor-pointer"
              >
                <Database className="h-3.5 w-3.5" />
                <span>{loadingDemo ? 'Loading...' : translate(language, 'loadSampleData')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'totalSalesToday')}</span>
            <ShoppingCart className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(s?.totalSalesToday || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {s?.salesCountToday || 0} transaction(s) today
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'totalRevenue')}</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(s?.totalRevenue || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {s?.totalSalesCount || 0} sales · Gross Profit {formatINR(s?.totalGrossProfit || 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'totalExpenses')}</span>
            <ReceiptIndianRupee className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(s?.totalOperatingExpenses || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Stock purchases logged separately: {formatINR(s?.totalPurchaseExpenses || 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'estimatedNetProfit')}</span>
            <ArrowUpRight
              className={`h-4 w-4 ${(s?.estimatedNetProfit || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}
            />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              (s?.estimatedNetProfit || 0) >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatINR(s?.estimatedNetProfit || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gross Profit − Operating Expenses</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'totalProducts')}</span>
            <Package className="h-4 w-4 text-[#0F2342]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {s?.totalProducts || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {s?.availableStockUnits || 0} units · Value {formatINR(s?.inventoryCostValue || 0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{translate(language, 'lowStockProducts')}</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                (s?.outOfStockProducts || 0) > 0
                  ? 'text-red-600'
                  : (s?.lowStockProducts || 0) > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }`}
            />
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              (s?.lowStockProducts || 0) + (s?.outOfStockProducts || 0) > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {(s?.lowStockProducts || 0) + (s?.outOfStockProducts || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {s?.lowStockProducts || 0} low stock · {s?.outOfStockProducts || 0} out of stock
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* A. Sales Overview */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {translate(language, 'salesOverview')}
              </h2>
              <p className="text-xs text-slate-500">Revenue and gross profit calculated from recorded sales</p>
            </div>
            <div className="flex items-center rounded-lg bg-slate-100 p-1">
              {(['daily', 'weekly', 'monthly'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setChartTab(t)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize cursor-pointer ${
                    chartTab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {activeSalesSeries.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              {translate(language, 'noDataYet')}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeSalesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#0F2342"
                    fill="#0F2342"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="grossProfit"
                    name="Gross Profit"
                    stroke="#0D9488"
                    fill="#0D9488"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* B. Revenue vs Expenses */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              {translate(language, 'businessPerformance')}
            </h2>
            <p className="text-xs text-slate-500">Daily revenue, operating expenses, and net profit</p>
          </div>

          {(metrics?.dailySeries || []).length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              {translate(language, 'noDataYet')}
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(metrics?.dailySeries || []).slice(-7)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Bar dataKey="revenue" name="Revenue" fill="#0F2342" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="operatingExpenses" name="Expenses" fill="#D97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="netProfit" name="Net Profit" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Best-Selling + Inventory Overview + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Best-Selling Products */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">Best-Selling Products</h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              View Trends
            </button>
          </div>
          {(metrics?.productPerformance || []).filter((p) => p.unitsSold > 0).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Record sales to see top-selling products.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics!.productPerformance
                .filter((p) => p.unitsSold > 0)
                .slice(0, 5)
                .map((item) => (
                  <div key={item.productId} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category} · Stock: {item.currentStock}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-semibold text-slate-900 tabular-nums">{formatINR(item.revenue)}</p>
                      <p className="font-mono text-xs text-teal-700 tabular-nums">{item.unitsSold} sold</p>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Inventory Overview */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              {translate(language, 'inventoryOverview')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-600">{translate(language, 'totalProducts')}</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">{s?.totalProducts || 0}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-600">Available Stock Units</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">{s?.availableStockUnits || 0}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-amber-700 font-medium">{translate(language, 'lowStockProducts')}</span>
              <span className="font-mono font-bold text-amber-700 tabular-nums">{s?.lowStockProducts || 0}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-red-700 font-medium">{translate(language, 'outOfStockProducts')}</span>
              <span className="font-mono font-bold text-red-700 tabular-nums">{s?.outOfStockProducts || 0}</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-600">Retail Stock Value</span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                {formatINR(s?.inventoryRetailValue || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">
            {translate(language, 'recentActivity')}
          </h2>
          {(metrics?.recentActivity || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">{translate(language, 'noDataYet')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics!.recentActivity.slice(0, 6).map((act) => (
                <div key={act.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{act.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {act.subtitle} · {formatDateTime(act.timestamp)}
                    </p>
                  </div>
                  {act.amount !== null && (
                    <span
                      className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                        act.amount >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {act.amount >= 0 ? `+${formatINR(act.amount)}` : formatINR(act.amount)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
