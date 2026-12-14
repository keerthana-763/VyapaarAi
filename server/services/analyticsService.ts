import type {
  AlertRecord,
  ExpenseRecord,
  ProductRecord,
  SaleRecord,
} from '../types.ts';

export type AnalyticsPeriod = 'daily' | 'weekly' | 'monthly' | 'all';

export interface BusinessMetricsSummary {
  period: AnalyticsPeriod;
  startDate: string | null;
  endDate: string | null;
  hasDemoData: boolean;
  summary: {
    salesCountToday: number;
    totalSalesToday: number;
    totalSalesCount: number;
    totalRevenue: number;
    totalCostOfGoodsSold: number;
    totalGrossProfit: number;
    totalOperatingExpenses: number;
    totalPurchaseExpenses: number;
    totalAllExpenses: number;
    estimatedNetProfit: number;
    totalProducts: number;
    availableStockUnits: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    inventoryCostValue: number;
    inventoryRetailValue: number;
    unreadAlertsCount: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  weeklySeries: Array<{
    weekStart: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  monthlySeries: Array<{
    month: string;
    label: string;
    revenue: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    salesCount: number;
  }>;
  categorySales: Array<{
    category: string;
    revenue: number;
    unitsSold: number;
  }>;
  productPerformance: Array<{
    productId: string;
    productCode: string;
    name: string;
    category: string;
    unitsSold: number;
    revenue: number;
    grossProfit: number;
    currentStock: number;
    minStockLevel: number;
  }>;
  expenseBreakdown: Array<{
    category: string;
    amount: number;
    isOperating: boolean;
  }>;
  recentActivity: Array<{
    id: string;
    type: 'sale' | 'expense' | 'product';
    title: string;
    subtitle: string;
    amount: number | null;
    timestamp: string;
    isDemo: boolean;
  }>;
}

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function toYmd(dateStr: string): string {
  return dateStr.slice(0, 10);
}

function getDateWindow(period: AnalyticsPeriod, customStart?: string, customEnd?: string): { start: string | null; end: string | null } {
  if (customStart || customEnd) {
    return {
      start: customStart ? toYmd(customStart) : null,
      end: customEnd ? toYmd(customEnd) : null,
    };
  }
  const now = new Date();
  const end = now.toISOString().slice(0, 10);
  if (period === 'daily') {
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 13);
    return { start: startDate.toISOString().slice(0, 10), end };
  }
  if (period === 'weekly') {
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 55);
    return { start: startDate.toISOString().slice(0, 10), end };
  }
  if (period === 'monthly') {
    const startDate = new Date(now);
    startDate.setMonth(startDate.getMonth() - 5);
    startDate.setDate(1);
    return { start: startDate.toISOString().slice(0, 10), end };
  }
  return { start: null, end: null };
}

function inDateRange(ymd: string, start: string | null, end: string | null): boolean {
  const clean = toYmd(ymd);
  if (start && clean < start) return false;
  if (end && clean > end) return false;
  return true;
}

function getWeekStartYmd(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function computeBusinessMetrics(params: {
  products: ProductRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  alerts: AlertRecord[];
  period?: AnalyticsPeriod;
  startDate?: string;
  endDate?: string;
}): BusinessMetricsSummary {
  const period = params.period || 'all';
  const window = getDateWindow(period, params.startDate, params.endDate);
  const todayYmd = new Date().toISOString().slice(0, 10);

  const filteredSales = params.sales.filter((s) => inDateRange(s.saleDate, window.start, window.end));
  const filteredExpenses = params.expenses.filter((e) => inDateRange(e.date, window.start, window.end));

  const salesToday = params.sales.filter((s) => toYmd(s.saleDate) === todayYmd);
  const totalSalesToday = roundMoney(salesToday.reduce((sum, s) => sum + s.totalAmount, 0));

  const totalRevenue = roundMoney(filteredSales.reduce((sum, s) => sum + s.totalAmount, 0));
  const totalCostOfGoodsSold = roundMoney(filteredSales.reduce((sum, s) => sum + s.totalCost, 0));
  const totalGrossProfit = roundMoney(filteredSales.reduce((sum, s) => sum + s.grossProfit, 0));

  // Avoid double-counting COGS: 'Product purchasing' is inventory acquisition cash outflow,
  // while COGS is already deducted in Gross Profit = Revenue - Cost of Goods Sold.
  const totalOperatingExpenses = roundMoney(
    filteredExpenses
      .filter((e) => e.category !== 'Product purchasing')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const totalPurchaseExpenses = roundMoney(
    filteredExpenses
      .filter((e) => e.category === 'Product purchasing')
      .reduce((sum, e) => sum + e.amount, 0)
  );
  const totalAllExpenses = roundMoney(totalOperatingExpenses + totalPurchaseExpenses);
  const estimatedNetProfit = roundMoney(totalGrossProfit - totalOperatingExpenses);

  const totalProducts = params.products.length;
  const availableStockUnits = roundMoney(params.products.reduce((sum, p) => sum + p.quantity, 0));
  const outOfStockProducts = params.products.filter((p) => p.quantity <= 0).length;
  const lowStockProducts = params.products.filter((p) => p.quantity > 0 && p.quantity < p.minStockLevel).length;
  const inventoryCostValue = roundMoney(params.products.reduce((sum, p) => sum + p.purchasePrice * p.quantity, 0));
  const inventoryRetailValue = roundMoney(params.products.reduce((sum, p) => sum + p.sellingPrice * p.quantity, 0));
  const unreadAlertsCount = params.alerts.filter((a) => !a.isRead).length;

  const hasDemoData =
    params.products.some((p) => p.isDemo) ||
    params.sales.some((s) => s.isDemo) ||
    params.expenses.some((e) => e.isDemo);

  // Daily series (last 14 days or all dates in range)
  const dailyMap = new Map<string, { revenue: number; grossProfit: number; operatingExpenses: number; salesCount: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 });
  }
  for (const s of filteredSales) {
    const key = toYmd(s.saleDate);
    const entry = dailyMap.get(key) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.revenue = roundMoney(entry.revenue + s.totalAmount);
    entry.grossProfit = roundMoney(entry.grossProfit + s.grossProfit);
    entry.salesCount += 1;
    dailyMap.set(key, entry);
  }
  for (const e of filteredExpenses) {
    if (e.category === 'Product purchasing') continue;
    const key = toYmd(e.date);
    const entry = dailyMap.get(key) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.operatingExpenses = roundMoney(entry.operatingExpenses + e.amount);
    dailyMap.set(key, entry);
  }

  const dailySeries = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, val]) => ({
      date,
      label: date.slice(5),
      revenue: val.revenue,
      grossProfit: val.grossProfit,
      operatingExpenses: val.operatingExpenses,
      netProfit: roundMoney(val.grossProfit - val.operatingExpenses),
      salesCount: val.salesCount,
    }));

  // Weekly series
  const weeklyMap = new Map<string, { revenue: number; grossProfit: number; operatingExpenses: number; salesCount: number }>();
  for (const s of filteredSales) {
    const wk = getWeekStartYmd(toYmd(s.saleDate));
    const entry = weeklyMap.get(wk) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.revenue = roundMoney(entry.revenue + s.totalAmount);
    entry.grossProfit = roundMoney(entry.grossProfit + s.grossProfit);
    entry.salesCount += 1;
    weeklyMap.set(wk, entry);
  }
  for (const e of filteredExpenses) {
    if (e.category === 'Product purchasing') continue;
    const wk = getWeekStartYmd(toYmd(e.date));
    const entry = weeklyMap.get(wk) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.operatingExpenses = roundMoney(entry.operatingExpenses + e.amount);
    weeklyMap.set(wk, entry);
  }
  const weeklySeries = Array.from(weeklyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, val]) => ({
      weekStart,
      label: `Wk ${weekStart.slice(5)}`,
      revenue: val.revenue,
      grossProfit: val.grossProfit,
      operatingExpenses: val.operatingExpenses,
      netProfit: roundMoney(val.grossProfit - val.operatingExpenses),
      salesCount: val.salesCount,
    }));

  // Monthly series
  const monthlyMap = new Map<string, { revenue: number; grossProfit: number; operatingExpenses: number; salesCount: number }>();
  for (const s of filteredSales) {
    const mo = toYmd(s.saleDate).slice(0, 7);
    const entry = monthlyMap.get(mo) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.revenue = roundMoney(entry.revenue + s.totalAmount);
    entry.grossProfit = roundMoney(entry.grossProfit + s.grossProfit);
    entry.salesCount += 1;
    monthlyMap.set(mo, entry);
  }
  for (const e of filteredExpenses) {
    if (e.category === 'Product purchasing') continue;
    const mo = toYmd(e.date).slice(0, 7);
    const entry = monthlyMap.get(mo) || { revenue: 0, grossProfit: 0, operatingExpenses: 0, salesCount: 0 };
    entry.operatingExpenses = roundMoney(entry.operatingExpenses + e.amount);
    monthlyMap.set(mo, entry);
  }
  const monthlySeries = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, val]) => ({
      month,
      label: month,
      revenue: val.revenue,
      grossProfit: val.grossProfit,
      operatingExpenses: val.operatingExpenses,
      netProfit: roundMoney(val.grossProfit - val.operatingExpenses),
      salesCount: val.salesCount,
    }));

  // Product & Category performance
  const productById = new Map(params.products.map((p) => [p.id, p]));
  const prodPerfMap = new Map<
    string,
    {
      productId: string;
      productCode: string;
      name: string;
      category: string;
      unitsSold: number;
      revenue: number;
      grossProfit: number;
      currentStock: number;
      minStockLevel: number;
    }
  >();

  for (const p of params.products) {
    prodPerfMap.set(p.id, {
      productId: p.id,
      productCode: p.productCode,
      name: p.name,
      category: p.category,
      unitsSold: 0,
      revenue: 0,
      grossProfit: 0,
      currentStock: p.quantity,
      minStockLevel: p.minStockLevel,
    });
  }

  const categoryMap = new Map<string, { revenue: number; unitsSold: number }>();

  for (const sale of filteredSales) {
    const discountRatio = sale.subtotal > 0 ? sale.totalAmount / sale.subtotal : 1;
    for (const item of sale.items) {
      const prod = productById.get(item.productId);
      const category = prod?.category || 'Uncategorized';
      const netItemRevenue = roundMoney(item.lineTotal * discountRatio);
      const itemProfit = roundMoney(netItemRevenue - item.lineCost);

      const catEntry = categoryMap.get(category) || { revenue: 0, unitsSold: 0 };
      catEntry.revenue = roundMoney(catEntry.revenue + netItemRevenue);
      catEntry.unitsSold = roundMoney(catEntry.unitsSold + item.quantity);
      categoryMap.set(category, catEntry);

      const existing = prodPerfMap.get(item.productId) || {
        productId: item.productId,
        productCode: item.productCode,
        name: item.productName,
        category,
        unitsSold: 0,
        revenue: 0,
        grossProfit: 0,
        currentStock: prod?.quantity ?? 0,
        minStockLevel: prod?.minStockLevel ?? 0,
      };
      existing.unitsSold = roundMoney(existing.unitsSold + item.quantity);
      existing.revenue = roundMoney(existing.revenue + netItemRevenue);
      existing.grossProfit = roundMoney(existing.grossProfit + itemProfit);
      prodPerfMap.set(item.productId, existing);
    }
  }

  const categorySales = Array.from(categoryMap.entries())
    .map(([category, val]) => ({ category, revenue: val.revenue, unitsSold: val.unitsSold }))
    .sort((a, b) => b.revenue - a.revenue);

  const productPerformance = Array.from(prodPerfMap.values()).sort((a, b) => b.unitsSold - a.unitsSold);

  // Expense breakdown
  const expMap = new Map<string, { amount: number; isOperating: boolean }>();
  for (const e of filteredExpenses) {
    const cur = expMap.get(e.category) || {
      amount: 0,
      isOperating: e.category !== 'Product purchasing',
    };
    cur.amount = roundMoney(cur.amount + e.amount);
    expMap.set(e.category, cur);
  }
  const expenseBreakdown = Array.from(expMap.entries())
    .map(([category, val]) => ({ category, amount: val.amount, isOperating: val.isOperating }))
    .sort((a, b) => b.amount - a.amount);

  // Recent Activity
  const activity: BusinessMetricsSummary['recentActivity'] = [];
  for (const s of params.sales.slice(0, 6)) {
    activity.push({
      id: `sale-${s.id}`,
      type: 'sale',
      title: `${s.invoiceNumber} · ${s.customerName}`,
      subtitle: `${s.items.length} item(s) · ${s.paymentMethod}`,
      amount: s.totalAmount,
      timestamp: s.createdAt,
      isDemo: s.isDemo,
    });
  }
  for (const e of params.expenses.slice(0, 6)) {
    activity.push({
      id: `exp-${e.id}`,
      type: 'expense',
      title: e.title,
      subtitle: `${e.category} · ${e.paymentMethod}`,
      amount: -e.amount,
      timestamp: e.createdAt,
      isDemo: e.isDemo,
    });
  }
  for (const p of params.products.slice(0, 6)) {
    activity.push({
      id: `prod-${p.id}`,
      type: 'product',
      title: p.name,
      subtitle: `Stock: ${p.quantity} ${p.unit} · ${p.category}`,
      amount: null,
      timestamp: p.updatedAt,
      isDemo: p.isDemo,
    });
  }

  activity.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    period,
    startDate: window.start,
    endDate: window.end,
    hasDemoData,
    summary: {
      salesCountToday: salesToday.length,
      totalSalesToday,
      totalSalesCount: filteredSales.length,
      totalRevenue,
      totalCostOfGoodsSold,
      totalGrossProfit,
      totalOperatingExpenses,
      totalPurchaseExpenses,
      totalAllExpenses,
      estimatedNetProfit,
      totalProducts,
      availableStockUnits,
      lowStockProducts,
      outOfStockProducts,
      inventoryCostValue,
      inventoryRetailValue,
      unreadAlertsCount,
    },
    dailySeries,
    weeklySeries,
    monthlySeries,
    categorySales,
    productPerformance,
    expenseBreakdown,
    recentActivity: activity.slice(0, 10),
  };
}
