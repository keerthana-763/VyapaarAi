import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { Expense, ExpenseCategory, PaymentMethod } from '../types';
import { formatINR, formatShortDate, todayYmd } from '../utils/format';

interface ExpensesPageProps {
  onDataChanged: () => void;
}

const emptyExpenseForm = {
  title: '',
  category: 'Rent' as ExpenseCategory,
  amount: '',
  date: todayYmd(),
  description: '',
  paymentMethod: 'UPI' as PaymentMethod,
};

export function ExpensesPage({ onDataChanged }: ExpensesPageProps) {
  const { language } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalOperating, setTotalOperating] = useState(0);
  const [totalPurchase, setTotalPurchase] = useState(0);
  const [grossProfitAll, setGrossProfitAll] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formState, setFormState] = useState(emptyExpenseForm);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        search,
        category: categoryFilter,
        startDate,
        endDate,
      });
      const [expRes, sumRes] = await Promise.all([
        apiRequest<{
          expenses: Expense[];
          totalOperating: number;
          totalPurchase: number;
        }>(`/api/expenses?${qs.toString()}`),
        apiRequest<{ summary: { totalGrossProfit: number } }>('/api/analytics/summary?period=all'),
      ]);
      setExpenses(expRes.expenses);
      setTotalOperating(expRes.totalOperating);
      setTotalPurchase(expRes.totalPurchase);
      setGrossProfitAll(sumRes.summary.totalGrossProfit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, startDate, endDate]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const openAdd = () => {
    setEditing(null);
    setModalError(null);
    setFormState({ ...emptyExpenseForm, date: todayYmd() });
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setModalError(null);
    setFormState({
      title: exp.title,
      category: exp.category,
      amount: String(exp.amount),
      date: exp.date.slice(0, 10),
      description: exp.description,
      paymentMethod: exp.paymentMethod,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const payload = {
        title: formState.title.trim(),
        category: formState.category,
        amount: Number(formState.amount),
        date: formState.date,
        description: formState.description.trim(),
        paymentMethod: formState.paymentMethod,
      };
      if (editing) {
        await apiRequest(`/api/expenses/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/expenses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadExpenses();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: Expense) => {
    try {
      await apiRequest(`/api/expenses/${exp.id}`, { method: 'DELETE' });
      await loadExpenses();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete expense.');
    }
  };

  const estimatedNetProfit = grossProfitAll - totalOperating;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{translate(language, 'navExpenses')}</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Net Profit = Gross Profit − Operating Expenses (Product purchasing is tracked separately so stock cost is never subtracted twice).
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{translate(language, 'addExpense')}</span>
        </button>
      </div>

      {/* Accounting Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Gross Profit (from Sales)</span>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">{formatINR(grossProfitAll)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Operating Expenses</span>
          <p className="mt-1.5 font-mono text-xl font-bold text-amber-700 tabular-nums">{formatINR(totalOperating)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Stock Purchasing Outflow</span>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-700 tabular-nums">{formatINR(totalPurchase)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Estimated Net Profit</span>
          <p
            className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${
              estimatedNetProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatINR(estimatedNetProfit)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {/* Filter Bar & Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={translate(language, 'searchExpenses')}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
              aria-label="Start date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
              aria-label="End date"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No expenses recorded for this filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Title &amp; Notes</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{formatShortDate(exp.date)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {exp.title}
                        {exp.isDemo && <span className="ml-1.5 text-xs font-normal text-amber-700">(Demo)</span>}
                      </div>
                      {exp.description && <div className="text-xs text-slate-500">{exp.description}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{exp.category}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{exp.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatINR(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          aria-label={`Edit ${exp.title}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(exp)}
                          aria-label={`Delete ${exp.title}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Expense' : translate(language, 'addExpense')}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Expense Title</label>
                <input
                  type="text"
                  required
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder="e.g. Monthly Shop Rent"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value as ExpenseCategory })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formState.amount}
                    onChange={(e) => setFormState({ ...formState, amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={formState.date}
                    onChange={(e) => setFormState({ ...formState, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Payment Method</label>
                  <select
                    value={formState.paymentMethod}
                    onChange={(e) => setFormState({ ...formState, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description (optional)</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {translate(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : translate(language, 'saveChanges')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
