import { Router } from 'express';
import { z } from 'zod';
import { DuplicateResourceError, getDataStore } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';

const productCreateSchema = z.object({
  productCode: z.string().trim().min(1, 'Product ID is required.').max(60),
  name: z.string().trim().min(1, 'Product name is required.').max(140),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative.'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative.'),
  quantity: z.coerce.number().min(0, 'Quantity cannot be negative.'),
  minStockLevel: z.coerce.number().min(0, 'Minimum stock level cannot be negative.'),
  supplierName: z.string().trim().max(120).default('General Supplier'),
  unit: z.string().trim().max(24).default('pcs'),
  dateAdded: z.string().optional(),
});

const productUpdateSchema = z.object({
  productCode: z.string().trim().min(1, 'Product ID is required.').max(60).optional(),
  name: z.string().trim().min(1, 'Product name is required.').max(140).optional(),
  category: z.string().trim().min(1, 'Category is required.').max(80).optional(),
  purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative.').optional(),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative.').optional(),
  quantity: z.coerce.number().min(0, 'Quantity cannot be negative.').optional(),
  minStockLevel: z.coerce.number().min(0, 'Minimum stock level cannot be negative.').optional(),
  supplierName: z.string().trim().max(120).optional(),
  unit: z.string().trim().max(24).optional(),
  dateAdded: z.string().optional(),
});

const stockAdjustSchema = z.object({
  mode: z.enum(['set', 'add', 'subtract']).default('set'),
  quantity: z.coerce.number().min(0, 'Quantity must be 0 or greater.'),
});

export function createProductRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    try {
      const store = await getDataStore();
      let products = await store.listProducts(req.userId!);

      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'dateAdded';
      const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

      if (search) {
        products = products.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.productCode.toLowerCase().includes(search) ||
            p.supplierName.toLowerCase().includes(search) ||
            p.category.toLowerCase().includes(search)
        );
      }

      if (category && category !== 'all') {
        products = products.filter((p) => p.category === category);
      }

      products.sort((a, b) => {
        if (sortBy === 'sellingPrice') return (a.sellingPrice - b.sellingPrice) * sortDir;
        if (sortBy === 'purchasePrice') return (a.purchasePrice - b.purchasePrice) * sortDir;
        if (sortBy === 'quantity') return (a.quantity - b.quantity) * sortDir;
        if (sortBy === 'name') return a.name.localeCompare(b.name) * sortDir;
        return a.dateAdded.localeCompare(b.dateAdded) * sortDir;
      });

      const allProducts = await store.listProducts(req.userId!);
      const inventoryCostValue = Math.round(allProducts.reduce((s, p) => s + p.purchasePrice * p.quantity, 0) * 100) / 100;
      const inventoryRetailValue = Math.round(allProducts.reduce((s, p) => s + p.sellingPrice * p.quantity, 0) * 100) / 100;

      res.json({
        products,
        inventoryCostValue,
        inventoryRetailValue,
      });
    } catch (err) {
      console.error('[products GET error]', err);
      res.status(500).json({ error: 'Failed to load products.' });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const store = await getDataStore();
      const product = await store.getProductById(req.userId!, String(req.params.id));
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product });
    } catch (err) {
      console.error('[product GET error]', err);
      res.status(500).json({ error: 'Failed to load product.' });
    }
  });

  router.post('/', async (req, res) => {
    try {
      const parsed = productCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
        return;
      }

      const store = await getDataStore();
      const product = await store.createProduct(req.userId!, {
        ...parsed.data,
        supplierName: parsed.data.supplierName || 'General Supplier',
        unit: parsed.data.unit || 'pcs',
        isDemo: false,
      });
      res.status(201).json({ product });
    } catch (err: unknown) {
      if (err instanceof DuplicateResourceError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error('[product POST error]', err);
      res.status(500).json({ error: 'Failed to create product.' });
    }
  });

  router.put('/:id', async (req, res) => {
    try {
      const parsed = productUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product update.' });
        return;
      }

      const store = await getDataStore();
      const updated = await store.updateProduct(req.userId!, String(req.params.id), parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    } catch (err: unknown) {
      if (err instanceof DuplicateResourceError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error('[product PUT error]', err);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  router.patch('/:id/stock', async (req, res) => {
    try {
      const parsed = stockAdjustSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment.' });
        return;
      }

      const store = await getDataStore();
      const existing = await store.getProductById(req.userId!, String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      let nextQty = parsed.data.quantity;
      if (parsed.data.mode === 'add') {
        nextQty = existing.quantity + parsed.data.quantity;
      } else if (parsed.data.mode === 'subtract') {
        nextQty = existing.quantity - parsed.data.quantity;
        if (nextQty < 0) {
          res.status(400).json({ error: 'Stock quantity cannot drop below zero.' });
          return;
        }
      }

      const updated = await store.updateProduct(req.userId!, existing.id, { quantity: nextQty });
      res.json({ product: updated });
    } catch (err) {
      console.error('[product stock PATCH error]', err);
      res.status(500).json({ error: 'Failed to adjust stock quantity.' });
    }
  });

  router.delete('/:id', async (req, res) => {
    try {
      const store = await getDataStore();
      const removed = await store.deleteProduct(req.userId!, String(req.params.id));
      if (!removed) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ message: 'Product deleted successfully.' });
    } catch (err) {
      console.error('[product DELETE error]', err);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  return router;
}
