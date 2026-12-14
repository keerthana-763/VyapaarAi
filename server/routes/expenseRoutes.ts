import { Router } from 'express';
import { z } from 'zod';
import { getDataStore } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';

const expenseSchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required.').max(140),
  category: z.enum([
    'Rent',
    'Electricity',
    'Transportation',
    'Employee salary',
    'Product purchasing',
    'Maintenance',
    'Other',
  ]),
  amount: z.coerce.number().positive('Expense amount must be greater than zero.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please provide a valid date (YYYY-MM-DD).'),
  description: z.string().trim().max(400).default(''),
  paymentMethod: z.enum(['Cash', 'UPI', 'Card', 'Other']).default('Cash'),
});

const expenseUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Expense title is required.').max(140).optional(),
  category: z
    .enum([
      'Rent',
      'Electricity',
      'Transportation',
      'Employee salary',
      'Product purchasing',
      'Maintenance',
      'Other',
    ])
    .optional(),
  amount: z.coerce.number().positive('Expense amount must be greater than zero.').optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please provide a valid date (YYYY-MM-DD).').optional(),
  description: z.string().trim().max(400).optional(),
  paymentMethod: z.enum(['Cash', 'UPI', 'Card', 'Other']).optional(),
});

export function createExpenseRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    try {
      const store = await getDataStore();
      let expenses = await store.listExpenses(req.userId!);

      const category = typeof req.query.category === 'string' ? req.query.category : '';
      const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.slice(0, 10) : '';
      const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.slice(0, 10) : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      if (category && category !== 'all') {
        expenses = expenses.filter((e) => e.category === category);
      }
      if (startDate) {
        expenses = expenses.filter((e) => e.date.slice(0, 10) >= startDate);
      }
      if (endDate) {
        expenses = expenses.filter((e) => e.date.slice(0, 10) <= endDate);
      }
      if (search) {
        expenses = expenses.filter(
          (e) => e.title.toLowerCase().includes(search) || e.description.toLowerCase().includes(search)
        );
      }

      const totalOperating = Math.round(
        expenses.filter((e) => e.category !== 'Product purchasing').reduce((s, e) => s + e.amount, 0) * 100
      ) / 100;
      const totalPurchase = Math.round(
        expenses.filter((e) => e.category === 'Product purchasing').reduce((s, e) => s + e.amount, 0) * 100
      ) / 100;

      res.json({
        expenses,
        totalOperating,
        totalPurchase,
        totalAll: Math.round((totalOperating + totalPurchase) * 100) / 100,
      });
    } catch (err) {
      console.error('[expenses GET error]', err);
      res.status(500).json({ error: 'Failed to load expenses.' });
    }
  });

  router.post('/', async (req, res) => {
    try {
      const parsed = expenseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense details.' });
        return;
      }

      const store = await getDataStore();
      const expense = await store.createExpense(req.userId!, {
        ...parsed.data,
        description: parsed.data.description || '',
        isDemo: false,
      });
      res.status(201).json({ expense });
    } catch (err) {
      console.error('[expenses POST error]', err);
      res.status(500).json({ error: 'Failed to add expense.' });
    }
  });

  router.put('/:id', async (req, res) => {
    try {
      const parsed = expenseUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense update.' });
        return;
      }

      const store = await getDataStore();
      const updated = await store.updateExpense(req.userId!, String(req.params.id), parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Expense record not found.' });
        return;
      }
      res.json({ expense: updated });
    } catch (err) {
      console.error('[expenses PUT error]', err);
      res.status(500).json({ error: 'Failed to update expense.' });
    }
  });

  router.delete('/:id', async (req, res) => {
    try {
      const store = await getDataStore();
      const removed = await store.deleteExpense(req.userId!, String(req.params.id));
      if (!removed) {
        res.status(404).json({ error: 'Expense record not found.' });
        return;
      }
      res.json({ message: 'Expense deleted successfully.' });
    } catch (err) {
      console.error('[expenses DELETE error]', err);
      res.status(500).json({ error: 'Failed to delete expense.' });
    }
  });

  return router;
}
