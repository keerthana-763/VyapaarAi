import {
  AlertTriangle,
  Bell,
  Check,
  Edit3,
  Eye,
  PackagePlus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { PRODUCT_CATEGORIES, translate } from '../i18n/translations';
import { apiRequest } from '../services/api';
import type { AlertItem, Product } from '../types';
import { formatINR, formatShortDate } from '../utils/format';

interface InventoryPageProps {
  onDataChanged: () => void;
}

const emptyForm = {
  productCode: '',
  name: '',
  category: PRODUCT_CATEGORIES[0],
  purchasePrice: '',
  sellingPrice: '',
  quantity: '',
  minStockLevel: '5',
  supplierName: '',
  unit: 'pcs',
};

export function InventoryPage({ onDataChanged }: InventoryPageProps) {
  const { language } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [inventoryCostValue, setInventoryCostValue] = useState(0);
  const [inventoryRetailValue, setInventoryRetailValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'products' | 'alerts'>('products');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'dateAdded' | 'sellingPrice' | 'quantity' | 'name'>('dateAdded');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [stockMode, setStockMode] = useState<'add' | 'subtract' | 'set'>('add');
  const [stockQtyInput, setStockQtyInput] = useState('1');
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        search,
        category: categoryFilter,
        sortBy,
        sortDir,
      });
      const [prodRes, alertRes] = await Promise.all([
        apiRequest<{
          products: Product[];
          inventoryCostValue: number;
          inventoryRetailValue: number;
        }>(`/api/products?${qs.toString()}`),
        apiRequest<{ alerts: AlertItem[] }>('/api/alerts'),
      ]);
      setProducts(prodRes.products);
      setInventoryCostValue(prodRes.inventoryCostValue);
      setInventoryRetailValue(prodRes.inventoryRetailValue);
      setAlerts(alertRes.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, sortBy, sortDir]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const openAddModal = () => {
    setEditingProduct(null);
    setModalError(null);
    setFormState({
      ...emptyForm,
      productCode: `PRD-${Math.floor(1000 + Math.random() * 9000)}`,
    });
    setFormModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setModalError(null);
    setFormState({
      productCode: p.productCode,
      name: p.name,
      category: p.category,
      purchasePrice: String(p.purchasePrice),
      sellingPrice: String(p.sellingPrice),
      quantity: String(p.quantity),
      minStockLevel: String(p.minStockLevel),
      supplierName: p.supplierName,
      unit: p.unit,
    });
    setFormModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const payload = {
        productCode: formState.productCode.trim(),
        name: formState.name.trim(),
        category: formState.category,
        purchasePrice: Number(formState.purchasePrice),
        sellingPrice: Number(formState.sellingPrice),
        quantity: Number(formState.quantity),
        minStockLevel: Number(formState.minStockLevel),
        supplierName: formState.supplierName.trim() || 'General Supplier',
        unit: formState.unit.trim() || 'pcs',
      };
      if (editingProduct) {
        await apiRequest(`/api/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setFormModalOpen(false);
      await fetchInventory();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingProduct) return;
    setSaving(true);
    setModalError(null);
    try {
      await apiRequest(`/api/products/${deletingProduct.id}`, { method: 'DELETE' });
      setDeletingProduct(null);
      await fetchInventory();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not delete product.');
    } finally {
      setSaving(false);
    }
  };

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setSaving(true);
    setModalError(null);
    try {
      await apiRequest(`/api/products/${stockModalProduct.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({
          mode: stockMode,
          quantity: Number(stockQtyInput),
        }),
      });
      setStockModalProduct(null);
      await fetchInventory();
      onDataChanged();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not update stock.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAlertRead = async (alert: AlertItem) => {
    try {
      await apiRequest(`/api/alerts/${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: !alert.isRead }),
      });
      await fetchInventory();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update alert status.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/alerts/read-all', { method: 'PATCH' });
      await fetchInventory();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark alerts read.');
    }
  };

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {translate(language, 'navInventory')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Cost Value: <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatINR(inventoryCostValue)}</span>
            {' · '}
            Retail Value: <span className="font-mono font-semibold text-teal-700 tabular-nums">{formatINR(inventoryRetailValue)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'products' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Products ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'alerts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {translate(language, 'lowStockAlerts')} ({unreadCount} unread)
            </button>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PackagePlus className="h-4 w-4" />
            <span>{translate(language, 'addProduct')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {tab === 'products' ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          {/* Search / Filter / Sort Bar */}
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={translate(language, 'searchProducts')}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none"
              >
                <option value="all">All Categories</option>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={`${sortBy}:${sortDir}`}
                onChange={(e) => {
                  const [sb, sd] = e.target.value.split(':');
                  setSortBy(sb as typeof sortBy);
                  setSortDir(sd as typeof sortDir);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none"
              >
                <option value="dateAdded:desc">Newest First</option>
                <option value="sellingPrice:asc">Price: Low to High</option>
                <option value="sellingPrice:desc">Price: High to Low</option>
                <option value="quantity:asc">Stock: Low to High</option>
                <option value="quantity:desc">Stock: High to Low</option>
                <option value="name:asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading inventory...</div>
          ) : products.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">No products match your search or filter.</p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-3 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] cursor-pointer"
              >
                {translate(language, 'addProduct')}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Purchase</th>
                    <th className="px-4 py-3 text-right">Selling</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const isOut = p.quantity <= 0;
                    const isLow = p.quantity > 0 && p.quantity < p.minStockLevel;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {p.name}
                            {p.isDemo && <span className="ml-2 text-xs font-normal text-amber-700">(Demo)</span>}
                          </div>
                          <div className="font-mono text-xs text-slate-500">
                            {p.productCode} · {p.supplierName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{p.category}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {formatINR(p.purchasePrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatINR(p.sellingPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span className="font-semibold text-slate-900">{p.quantity}</span>{' '}
                          <span className="text-xs text-slate-500">{p.unit}</span>
                          <div className="text-[11px] text-slate-400">Min: {p.minStockLevel}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {isOut ? (
                            <span className="text-red-600">Out of Stock</span>
                          ) : isLow ? (
                            <span className="text-amber-600">Low Stock</span>
                          ) : (
                            <span className="text-emerald-700">In Stock</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setStockModalProduct(p);
                                setStockMode('add');
                                setStockQtyInput('5');
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
                            >
                              Stock
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingProduct(p)}
                              aria-label={`View ${p.name}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              aria-label={`Edit ${p.name}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setDeletingProduct(p);
                              }}
                              aria-label={`Delete ${p.name}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                {translate(language, 'lowStockAlerts')}
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{translate(language, 'markAllRead')}</span>
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              All products are above their minimum required stock levels.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className={`flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center ${
                    al.isRead ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        al.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {al.productName}{' '}
                        <span
                          className={`ml-1.5 text-xs font-semibold ${
                            al.severity === 'critical' ? 'text-red-600' : 'text-amber-700'
                          }`}
                        >
                          {al.severity === 'critical' ? 'Critical Stock' : 'Low Stock'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                        Available: <strong>{al.availableQuantity}</strong> · Minimum Required:{' '}
                        <strong>{al.minRequiredQuantity}</strong> · Suggested Restock:{' '}
                        <strong className="text-teal-700">+{al.suggestedRestockQuantity} units</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleAlertRead(al)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {al.isRead ? 'Mark Unread' : 'Mark Read'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Product Modal */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingProduct ? translate(language, 'editProduct') : translate(language, 'addProduct')}
              </h2>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Product Name</label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="e.g. Toor Dal 1kg"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Product ID / SKU</label>
                  <input
                    type="text"
                    required
                    value={formState.productCode}
                    onChange={(e) => setFormState({ ...formState, productCode: e.target.value })}
                    placeholder="e.g. PRD-101"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Supplier Name</label>
                  <input
                    type="text"
                    value={formState.supplierName}
                    onChange={(e) => setFormState({ ...formState, supplierName: e.target.value })}
                    placeholder="e.g. Wholesale Mart"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Purchase Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formState.purchasePrice}
                    onChange={(e) => setFormState({ ...formState, purchasePrice: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Selling Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formState.sellingPrice}
                    onChange={(e) => setFormState({ ...formState, sellingPrice: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Quantity</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formState.quantity}
                    onChange={(e) => setFormState({ ...formState, quantity: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Min Stock</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formState.minStockLevel}
                    onChange={(e) => setFormState({ ...formState, minStockLevel: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Unit</label>
                  <input
                    type="text"
                    required
                    value={formState.unit}
                    onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                    placeholder="pcs / kg / L"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {translate(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17345E] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : translate(language, 'saveChanges')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Details Modal */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">{viewingProduct.name}</h2>
              <button
                type="button"
                onClick={() => setViewingProduct(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Product ID</dt>
                <dd className="font-mono font-medium text-slate-900">{viewingProduct.productCode}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Category</dt>
                <dd className="text-slate-900">{viewingProduct.category}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Supplier</dt>
                <dd className="text-slate-900">{viewingProduct.supplierName}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Purchase Price</dt>
                <dd className="font-mono tabular-nums text-slate-900">{formatINR(viewingProduct.purchasePrice)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Selling Price</dt>
                <dd className="font-mono font-semibold tabular-nums text-slate-900">{formatINR(viewingProduct.sellingPrice)}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Margin per Unit</dt>
                <dd className="font-mono font-semibold tabular-nums text-emerald-700">
                  {formatINR(viewingProduct.sellingPrice - viewingProduct.purchasePrice)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Stock Quantity</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900">
                  {viewingProduct.quantity} {viewingProduct.unit} (Min: {viewingProduct.minStockLevel})
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Date Added</dt>
                <dd className="text-slate-700">{formatShortDate(viewingProduct.dateAdded)}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Update Stock</h2>
            <p className="mt-1 text-xs text-slate-500">
              {stockModalProduct.name} · Current: {stockModalProduct.quantity} {stockModalProduct.unit}
            </p>
            <form onSubmit={handleStockAdjust} className="mt-4 space-y-4">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {modalError}
                </div>
              )}
              <div className="flex rounded-lg bg-slate-100 p-1">
                {(['add', 'subtract', 'set'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStockMode(m)}
                    className={`flex-1 rounded-md py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                      stockMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Quantity ({stockModalProduct.unit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={stockQtyInput}
                  onChange={(e) => setStockQtyInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {translate(language, 'cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {saving ? 'Updating...' : 'Update Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Delete Product?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete <strong>{deletingProduct.name}</strong> from your inventory? This cannot be undone.
            </p>
            {modalError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {modalError}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {translate(language, 'cancel')}
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={saving}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                {saving ? 'Deleting...' : translate(language, 'deleteProduct')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
