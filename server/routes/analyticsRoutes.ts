import { Router } from 'express';
import { getDataStore } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';
import { type AnalyticsPeriod, computeBusinessMetrics } from '../services/analyticsService.ts';

function sanitizeCsvCell(val: string | number | boolean): string {
  const str = String(val ?? '');
  // Guard against spreadsheet formula injection (=, +, -, @, tab, cr)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function toCsv(headers: string[], rows: Array<Array<string | number | boolean>>): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export function createAnalyticsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/summary', async (req, res) => {
    try {
      const store = await getDataStore();
      const [products, sales, expenses, alerts] = await Promise.all([
        store.listProducts(req.userId!),
        store.listSales(req.userId!),
        store.listExpenses(req.userId!),
        store.listAlerts(req.userId!),
      ]);

      const rawPeriod = typeof req.query.period === 'string' ? req.query.period : 'all';
      const period: AnalyticsPeriod =
        rawPeriod === 'daily' || rawPeriod === 'weekly' || rawPeriod === 'monthly' ? rawPeriod : 'all';
      const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

      const metrics = computeBusinessMetrics({
        products,
        sales,
        expenses,
        alerts,
        period,
        startDate,
        endDate,
      });

      res.json(metrics);
    } catch (err) {
      console.error('[analytics summary error]', err);
      res.status(500).json({ error: 'Failed to compute business analytics.' });
    }
  });

  router.get('/reports/:type', async (req, res) => {
    try {
      const reportType = String(req.params.type);
      const format = req.query.format === 'csv' ? 'csv' : 'json';
      const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

      const store = await getDataStore();
      const [products, sales, expenses, alerts] = await Promise.all([
        store.listProducts(req.userId!),
        store.listSales(req.userId!),
        store.listExpenses(req.userId!),
        store.listAlerts(req.userId!),
      ]);

      const metrics = computeBusinessMetrics({
        products,
        sales,
        expenses,
        alerts,
        period: 'all',
        startDate,
        endDate,
      });

      let headers: string[] = [];
      let rows: Array<Array<string | number | boolean>> = [];
      let filename = `vyapaarai-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;

      if (reportType === 'daily_sales') {
        headers = ['Date', 'Transactions', 'Revenue (INR)', 'Gross Profit (INR)', 'Operating Expenses (INR)', 'Net Profit (INR)'];
        rows = metrics.dailySeries.map((d) => [d.date, d.salesCount, d.revenue, d.grossProfit, d.operatingExpenses, d.netProfit]);
      } else if (reportType === 'weekly_sales') {
        headers = ['Week Starting', 'Transactions', 'Revenue (INR)', 'Gross Profit (INR)', 'Operating Expenses (INR)', 'Net Profit (INR)'];
        rows = metrics.weeklySeries.map((w) => [w.weekStart, w.salesCount, w.revenue, w.grossProfit, w.operatingExpenses, w.netProfit]);
      } else if (reportType === 'monthly_sales') {
        headers = ['Month', 'Transactions', 'Revenue (INR)', 'Gross Profit (INR)', 'Operating Expenses (INR)', 'Net Profit (INR)'];
        rows = metrics.monthlySeries.map((m) => [m.month, m.salesCount, m.revenue, m.grossProfit, m.operatingExpenses, m.netProfit]);
      } else if (reportType === 'expenses') {
        const filteredExpenses = expenses.filter((e) => {
          const d = e.date.slice(0, 10);
          if (startDate && d < startDate) return false;
          if (endDate && d > endDate) return false;
          return true;
        });
        headers = ['Date', 'Title', 'Category', 'Amount (INR)', 'Payment Method', 'Description', 'Demo'];
        rows = filteredExpenses.map((e) => [e.date, e.title, e.category, e.amount, e.paymentMethod, e.description, e.isDemo ? 'Yes' : 'No']);
      } else if (reportType === 'profit') {
        headers = [
          'Metric',
          'Amount (INR)',
          'Notes',
        ];
        rows = [
          ['Total Revenue', metrics.summary.totalRevenue, 'Net sales revenue after discounts'],
          ['Cost of Goods Sold (COGS)', metrics.summary.totalCostOfGoodsSold, 'Purchase cost of sold units'],
          ['Gross Profit', metrics.summary.totalGrossProfit, 'Revenue minus COGS'],
          ['Operating Expenses', metrics.summary.totalOperatingExpenses, 'Rent, electricity, salaries, transport, maintenance'],
          ['Estimated Net Profit', metrics.summary.estimatedNetProfit, 'Gross Profit minus Operating Expenses'],
          ['Stock Purchasing Outflow', metrics.summary.totalPurchaseExpenses, 'Tracked separately to prevent double deduction'],
        ];
      } else if (reportType === 'inventory') {
        headers = [
          'Product ID',
          'Product Name',
          'Category',
          'Quantity',
          'Unit',
          'Min Stock Level',
          'Purchase Price (INR)',
          'Selling Price (INR)',
          'Stock Cost Value (INR)',
          'Supplier',
          'Status',
        ];
        rows = products.map((p) => [
          p.productCode,
          p.name,
          p.category,
          p.quantity,
          p.unit,
          p.minStockLevel,
          p.purchasePrice,
          p.sellingPrice,
          Math.round(p.purchasePrice * p.quantity * 100) / 100,
          p.supplierName,
          p.quantity <= 0 ? 'Out of Stock' : p.quantity < p.minStockLevel ? 'Low Stock' : 'In Stock',
        ]);
      } else {
        res.status(400).json({ error: 'Unsupported report type requested.' });
        return;
      }

      if (format === 'csv') {
        const csvContent = toCsv(headers, rows);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csvContent);
        return;
      }

      res.json({
        reportType,
        generatedAt: new Date().toISOString(),
        headers,
        rows,
        summary: metrics.summary,
      });
    } catch (err) {
      console.error('[analytics report error]', err);
      res.status(500).json({ error: 'Failed to generate report.' });
    }
  });

  return router;
}
