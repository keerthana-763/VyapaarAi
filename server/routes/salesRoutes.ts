import { Router } from 'express';
import { z } from 'zod';
import { getDataStore, InsufficientStockError } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';

const createSaleSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().positive('Quantity must be greater than zero.'),
      })
    )
    .min(1, 'Select at least one product for the sale.'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative.').default(0),
  paymentMethod: z.enum(['Cash', 'UPI', 'Card', 'Other']).default('Cash'),
  customerName: z.string().trim().max(120).default('Walk-in Customer'),
  notes: z.string().trim().max(300).default(''),
  saleDate: z.string().optional(),
});

export function createSalesRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    try {
      const store = await getDataStore();
      let sales = await store.listSales(req.userId!);

      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const paymentMethod = typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : '';
      const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.slice(0, 10) : '';
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.slice(0, 10) : '';

      if (search) {
        sales = sales.filter(
          (s) =>
            s.invoiceNumber.toLowerCase().includes(search) ||
            s.customerName.toLowerCase().includes(search) ||
            s.items.some((i) => i.productName.toLowerCase().includes(search))
        );
      }

      if (paymentMethod && paymentMethod !== 'all') {
        sales = sales.filter((s) => s.paymentMethod === paymentMethod);
      }

      if (startDate) {
        sales = sales.filter((s) => s.saleDate.slice(0, 10) >= startDate);
      }
      if (endDate) {
        sales = sales.filter((s) => s.saleDate.slice(0, 10) <= endDate);
      }

      res.json({ sales });
    } catch (err) {
      console.error('[sales GET error]', err);
      res.status(500).json({ error: 'Failed to load sales history.' });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const store = await getDataStore();
      const sale = await store.getSaleById(req.userId!, String(req.params.id));
      if (!sale) {
        res.status(404).json({ error: 'Sale transaction not found.' });
        return;
      }
      res.json({ sale });
    } catch (err) {
      console.error('[sale GET error]', err);
      res.status(500).json({ error: 'Failed to load sale details.' });
    }
  });

  router.post('/', async (req, res) => {
    try {
      const parsed = createSaleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sale submission.' });
        return;
      }

      const saleDate = parsed.data.saleDate ? parsed.data.saleDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
      const store = await getDataStore();
      const sale = await store.createSaleAtomic({
        userId: req.userId!,
        items: parsed.data.items,
        discount: parsed.data.discount,
        paymentMethod: parsed.data.paymentMethod,
        customerName: parsed.data.customerName || 'Walk-in Customer',
        notes: parsed.data.notes || '',
        saleDate,
        isDemo: false,
      });

      res.status(201).json({ sale });
    } catch (err: unknown) {
      if (err instanceof InsufficientStockError) {
        res.status(400).json({ error: err.message });
        return;
      }
      console.error('[sales POST error]', err);
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to complete sale.' });
    }
  });

  return router;
}
