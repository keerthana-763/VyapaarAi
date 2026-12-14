import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { DuplicateResourceError, getDataStore, toPublicUser } from '../database/store.ts';
import { clearSessionCookie, requireAuth, setSessionCookie, signSessionToken } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    businessName: z.string().trim().min(2, 'Business name must be at least 2 characters.').max(120),
    email: z.string().trim().email('Please enter a valid email address.').max(160),
    businessCategory: z.string().trim().min(2, 'Please select a business category.').max(80),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
      .regex(/[0-9]/, 'Password must contain at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and Confirm Password must match.',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(false),
});

export function createAuthRouter(): Router {
  const router = Router();

  const authRateLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 50,
    message: 'Too many authentication attempts. Please try again in a few minutes.',
  });

  router.post('/register', authRateLimiter, async (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
        return;
      }

      const data = parsed.data;
      const store = await getDataStore();
      const email = data.email.toLowerCase();
      const existing = await store.findUserByEmail(email);

      if (existing) {
        res.status(409).json({ error: 'An account with this email address already exists. Please log in.' });
        return;
      }

      const passwordHash = await bcrypt.hash(data.password, 12);
      const created = await store.createUser({
        fullName: data.fullName,
        businessName: data.businessName,
        email,
        phone: '',
        businessCategory: data.businessCategory,
        passwordHash,
      });

      res.status(201).json({
        message: 'Account created successfully! Please log in with your email and password.',
        user: toPublicUser(created),
      });
    } catch (err: unknown) {
      if (err instanceof DuplicateResourceError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error('[register error]', err);
      res.status(500).json({ error: 'Unable to complete registration right now.' });
    }
  });

  router.post('/login', authRateLimiter, async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter valid login credentials.' });
        return;
      }

      const normalizedEmail = parsed.data.email.toLowerCase();
      const store = await getDataStore();
      const user = await store.findUserByEmail(normalizedEmail);

      if (!user) {
        res.status(401).json({ error: 'No account found with this email address. Please sign up first.' });
        return;
      }

      const passwordMatches = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!passwordMatches) {
        res.status(401).json({ error: 'Incorrect password. Please check your credentials and try again.' });
        return;
      }

      const rememberMe = Boolean(parsed.data.rememberMe);
      const preferences = await store.getPreferences(user.id);
      const token = signSessionToken({ sub: user.id, email: user.email }, rememberMe);
      setSessionCookie(req, res, token, rememberMe);

      res.json({
        token,
        user: toPublicUser(user),
        preferences,
      });
    } catch (err) {
      console.error('[login error]', err);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  router.post('/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ message: 'Logged out successfully.' });
  });

  router.get('/me', requireAuth, async (req, res) => {
    try {
      const store = await getDataStore();
      const user = await store.findUserById(req.userId!);
      if (!user) {
        clearSessionCookie(req, res);
        res.status(401).json({ error: 'User account no longer exists.' });
        return;
      }
      const preferences = await store.getPreferences(user.id);
      res.json({
        user: toPublicUser(user),
        preferences,
        dbMode: store.mode,
      });
    } catch (err) {
      console.error('[me error]', err);
      res.status(500).json({ error: 'Failed to fetch current user profile.' });
    }
  });

  return router;
}
