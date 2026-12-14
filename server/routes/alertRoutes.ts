import { Router } from 'express';
import { z } from 'zod';
import { getDataStore } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';

const markReadSchema = z.object({
  isRead: z.boolean(),
});

export function createAlertRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    try {
      const store = await getDataStore();
      const alerts = await store.listAlerts(req.userId!);
      res.json({
        alerts,
        unreadCount: alerts.filter((a) => !a.isRead).length,
      });
    } catch (err) {
      console.error('[alerts GET error]', err);
      res.status(500).json({ error: 'Failed to load low-stock alerts.' });
    }
  });

  router.patch('/read-all', async (req, res) => {
    try {
      const store = await getDataStore();
      await store.markAllAlertsRead(req.userId!);
      res.json({ message: 'All alerts marked as read.' });
    } catch (err) {
      console.error('[alerts read-all error]', err);
      res.status(500).json({ error: 'Failed to update alerts.' });
    }
  });

  router.patch('/:id', async (req, res) => {
    try {
      const parsed = markReadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid alert read status.' });
        return;
      }

      const store = await getDataStore();
      const updated = await store.markAlertRead(req.userId!, String(req.params.id), parsed.data.isRead);
      if (!updated) {
        res.status(404).json({ error: 'Alert not found.' });
        return;
      }
      res.json({ alert: updated });
    } catch (err) {
      console.error('[alert PATCH error]', err);
      res.status(500).json({ error: 'Failed to update alert status.' });
    }
  });

  return router;
}
