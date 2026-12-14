import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { getDataStore, toPublicUser } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  businessName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9+\-\s()]{8,18}$/.test(v), 'Please enter a valid phone number.')
    .default(''),
  businessCategory: z.string().trim().min(2).max(80),
});

const preferencesSchema = z.object({
  language: z.enum(['en', 'kn', 'hi']).optional(),
  lowStockAlertsEnabled: z.boolean().optional(),
  dailySummaryEnabled: z.boolean().optional(),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters long.')
      .max(128)
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter.')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter.')
      .regex(/[0-9]/, 'New password must contain at least one number.')
      .regex(/[^A-Za-z0-9]/, 'New password must contain at least one special character.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New password and confirm password must match.',
    path: ['confirmPassword'],
  });

export function createSettingsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.put('/profile', async (req, res) => {
    try {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile fields.' });
        return;
      }

      const store = await getDataStore();
      const updated = await store.updateUser(req.userId!, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ user: toPublicUser(updated) });
    } catch (err) {
      console.error('[settings profile PUT error]', err);
      res.status(500).json({ error: 'Failed to update business profile.' });
    }
  });

  router.put('/preferences', async (req, res) => {
    try {
      const parsed = preferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid preferences.' });
        return;
      }
      const store = await getDataStore();
      const preferences = await store.upsertPreferences(req.userId!, parsed.data);
      res.json({ preferences });
    } catch (err) {
      console.error('[settings preferences PUT error]', err);
      res.status(500).json({ error: 'Failed to save preferences.' });
    }
  });

  router.post('/change-password', async (req, res) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password change request.' });
        return;
      }

      const store = await getDataStore();
      const user = await store.findUserById(req.userId!);
      if (!user) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
      if (!ok) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }

      const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
      await store.updateUser(user.id, { passwordHash });
      res.json({ message: 'Password updated successfully.' });
    } catch (err) {
      console.error('[settings change-password error]', err);
      res.status(500).json({ error: 'Failed to change password.' });
    }
  });

  router.post('/demo/load', async (req, res) => {
    try {
      const store = await getDataStore();
      const result = await store.loadDemoData(req.userId!);
      res.json({
        message:
          result.productsAdded > 0
            ? 'Sample business data loaded successfully (marked as Demo).'
            : 'Sample demo data is already loaded in your account.',
        ...result,
      });
    } catch (err) {
      console.error('[demo load error]', err);
      res.status(500).json({ error: 'Failed to load sample data.' });
    }
  });

  router.delete('/demo/clear', async (req, res) => {
    try {
      const store = await getDataStore();
      const result = await store.clearDemoData(req.userId!);
      res.json({
        message: 'All sample demo records removed. Your real transactions remain intact.',
        ...result,
      });
    } catch (err) {
      console.error('[demo clear error]', err);
      res.status(500).json({ error: 'Failed to clear demo data.' });
    }
  });

  return router;
}
