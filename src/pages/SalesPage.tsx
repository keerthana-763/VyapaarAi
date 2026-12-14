import { Eye, Plus, Printer, Search, ShoppingCart, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { PAYMENT_METHODS, translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { PaymentMethod, Product, Sale } from '../types';
import { formatINR, formatShortDate, todayYmd } from '../utils/format';

interface SalesPageProps {
  onDataChanged: () => void;
}

interface CartRow {
  productId: string;
  quantity: number;
}

export function SalesPage({ onDataChanged }: SalesPageProps) {
  const { language, user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');

  // New Sale Builder
  const [cart, setCart] = useState<CartRow[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [customerName, setCustomerName] = useState('');
  const [saleDate, setSaleDate] = useState(todayYmd());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Receipt Modal
  const [viewingSale, setViewingSale] = useState<Sale | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        paymentMethod: paymentFilter,
      });
      const [prodRes, salesRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/api/products'),
        apiRequest<{ sales: Sale[] }>(`/api/sales?${qs.toString()}`),
      ]);
      setProducts(prodRes.products);
      setSales(salesRes.sales);
      setSelectedProductId((prev) => {
        if (prev && prodRes.products.some((p) => p.id === prev)) return prev;
        const firstInStock = prodRes.products.find((p) => p.quantity > 0) || prodRes.products[0];
        return firstInStock ? firstInStock.id : '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales data.');
    } finally {
      setLoading(false);
    }
  }, [search, paymentFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const addToCart = () => {
    setError(null);
    setSuccessMsg(null);
    if (!selectedProductId) return;
    const prod = productMap.get(selectedProductId);
    if (!prod) return;
    if (prod.quantity <= 0) {
      setError(`"${prod.name}" is currently out of stock.`);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((r) => r.productId === selectedProductId);
      if (idx >= 0) {
        const nextQty = prev[idx].quantity + 1;
        if (nextQty > prod.quantity) {
          setError(`Cannot add more "${prod.name}". Only ${prod.quantity} ${prod.unit} in stock.`);
          return prev;
        }
        return prev.map((r, i) => (i === idx ? { ...r, quantity: nextQty } : r));
      }
      return [...prev, { productId: selectedProductId, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, rawQty: number) => {
    const prod = productMap.get(productId);
    if (!prod) return;
    if (rawQty <= 0) {
      setCart((prev) => prev.filter((r) => r.productId !== productId));
      return;
    }
    if (rawQty > prod.quantity) {
      setError(`Insufficient stock for "${prod.name}". Available: ${prod.quantity} ${prod.unit}.`);
    } else {
      setError(null);
    }
    setCart((prev) => prev.map((r) => (r.productId === productId ? { ...r, quantity: rawQty } : r)));
  };

  const subtotal = cart.reduce((sum, row) => {
    const p = productMap.get(row.productId);
    return sum + (p ? p.sellingPrice * row.quantity : 0);
  }, 0);
  const totalCost = cart.reduce((sum, row) => {
    const p = productMap.get(row.productId);
    return sum + (p ? p.purchasePrice * row.quantity : 0);
  }, 0);
  const numericDiscount = Math.min(Math.max(0, Number(discount) || 0), subtotal);
  const finalAmount = Math.max(0, subtotal - numericDiscount);
  const estGrossProfit = finalAmount - totalCost;

  const hasStockIssue = cart.some((row) => {
    const p = productMap.get(row.productId);
    return !p || row.quantity > p.quantity || row.quantity <= 0;
  });

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (cart.length === 0) {
      setError('Please add at least one product to record a sale.');
      return;
    }
    if (hasStockIssue) {
      setError('One or more items exceed available stock. Please adjust quantities.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ sale: Sale }>('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          items: cart,
          discount: numericDiscount,
          paymentMethod,
          customerName: customerName.trim() || 'Walk-in Customer',
          notes: notes.trim(),
          saleDate,
        }),
      });
      setCart([]);
      setDiscount('0');
      setCustomerName('');
      setNotes('');
      setSuccessMsg(`Sale ${res.sale.invoiceNumber} recorded for ${formatINR(res.sale.totalAmount)}. Inventory updated automatically.`);
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">{translate(language, 'navSales')}</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Create counter bills with instant stock deduction and gross profit calculation.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Sale Form */}
        <form
          onSubmit={handleCompleteSale}
          className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
        >
          <div className="mb-4 flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-[#0F2342]" />
            <h2 className="font-display text-base font-bold text-slate-900">{translate(language, 'newSale')}</h2>
          </div>

          <div className="flex gap-2">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {products.length === 0 && <option value="">No products in inventory</option>}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatINR(p.sellingPrice)} · Stock: {p.quantity} {p.unit})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addToCart}
              disabled={!selectedProductId}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </div>

          {/* Cart Items */}
          <div className="mt-4 divide-y divide-slate-100 border-y border-slate-200">
            {cart.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Select products above to build this bill.</p>
            ) : (
              cart.map((row) => {
                const p = productMap.get(row.productId);
                if (!p) return null;
                const overStock = row.quantity > p.quantity;
                return (
                  <div key={row.productId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">{p.name}</p>
                      <p className={`text-xs ${overStock ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                        {formatINR(p.sellingPrice)} · Available: {p.quantity} {p.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={row.quantity}
                        onChange={(e) => updateCartQty(row.productId, Number(e.target.value))}
                        className={`w-16 rounded border px-2 py-1 text-right font-mono text-xs ${
                          overStock ? 'border-red-400 bg-red-50 text-red-700' : 'border-slate-300'
                        }`}
                      />
                      <span className="w-20 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {formatINR(p.sellingPrice * row.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(row.productId, 0)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bill Meta & Totals */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Sale Date</label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="font-mono tabular-nums">- {formatINR(numericDiscount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
              <span>Final Amount</span>
              <span className="font-mono tabular-nums">{formatINR(finalAmount)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Estimated Gross Profit</span>
              <span className="font-mono font-semibold tabular-nums">{formatINR(estGrossProfit)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0 || hasStockIssue}
            className="mt-4 w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17345E] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Saving Transaction...' : 'Complete Sale & Update Stock'}
          </button>
        </form>

        {/* Sales History */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={translate(language, 'searchSales')}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">All Payment Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading sales history...</div>
          ) : sales.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No sales recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Gross Profit</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {s.invoiceNumber}
                          {s.isDemo && <span className="ml-1.5 font-sans font-normal text-amber-700">(Demo)</span>}
                        </div>
                        <div className="text-xs text-slate-500">{formatShortDate(s.saleDate)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{s.customerName}</div>
                        <div className="text-xs text-slate-500">{s.items.length} item(s)</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">{s.paymentMethod}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatINR(s.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {formatINR(s.grossProfit)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewingSale(s)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Sale Invoice Modal */}
      {viewingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">{user?.businessName}</h2>
                <p className="font-mono text-xs text-slate-500">
                  {viewingSale.invoiceNumber} · {formatShortDate(viewingSale.saleDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingSale(null)}
                className="no-print rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 flex justify-between text-xs text-slate-600">
              <span>Customer: <strong>{viewingSale.customerName}</strong></span>
              <span>Payment: <strong>{viewingSale.paymentMethod}</strong></span>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2">Item</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingSale.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 font-medium text-slate-900">{it.productName}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{it.quantity}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(it.sellingPrice)}</td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">{formatINR(it.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(viewingSale.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums">- {formatINR(viewingSale.discount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900">
                <span>Total Paid</span>
                <span className="font-mono tabular-nums">{formatINR(viewingSale.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Gross Profit</span>
                <span className="font-mono font-semibold tabular-nums">{formatINR(viewingSale.grossProfit)}</span>
              </div>
            </div>

            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingSale(null)}
                className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
