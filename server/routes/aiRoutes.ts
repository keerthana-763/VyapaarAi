import { Router } from 'express';
import { z } from 'zod';
import { getDataStore, toPublicUser } from '../database/store.ts';
import { requireAuth } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { generateBusinessChatReply, generateBusinessInsights } from '../services/geminiService.ts';
import type { LanguageCode } from '../types.ts';

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a question for VyapaarAI.').max(1200),
  language: z.enum(['en', 'kn', 'hi']).optional(),
});

export function createAiRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  const aiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 25,
    message: 'Too many AI requests in a short window. Please wait a few seconds.',
    keyFn: (req) => `ai:${req.userId || req.ip}`,
  });

  router.get('/chat/history', async (req, res) => {
    try {
      const store = await getDataStore();
      const messages = await store.listChatHistory(req.userId!, 60);
      res.json({ messages });
    } catch (err) {
      console.error('[ai chat history GET error]', err);
      res.status(500).json({ error: 'Failed to load chat history.' });
    }
  });

  router.delete('/chat/history', async (req, res) => {
    try {
      const store = await getDataStore();
      await store.clearChatHistory(req.userId!);
      res.json({ message: 'Chat history cleared.' });
    } catch (err) {
      console.error('[ai chat history DELETE error]', err);
      res.status(500).json({ error: 'Failed to clear chat history.' });
    }
  });

  router.post('/chat', aiLimiter, async (req, res) => {
    try {
      const parsed = chatSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
        return;
      }

      const store = await getDataStore();
      const [user, prefs, products, sales, expenses, alerts, history] = await Promise.all([
        store.findUserById(req.userId!),
        store.getPreferences(req.userId!),
        store.listProducts(req.userId!),
        store.listSales(req.userId!),
        store.listExpenses(req.userId!),
        store.listAlerts(req.userId!),
        store.listChatHistory(req.userId!, 20),
      ]);

      if (!user) {
        res.status(401).json({ error: 'User account not found.' });
        return;
      }

      const language: LanguageCode = parsed.data.language || prefs.language || 'en';
      const userMsg = await store.appendChatMessage(req.userId!, 'user', parsed.data.message, language);

      const replyText = await generateBusinessChatReply({
        user: toPublicUser(user),
        products,
        sales,
        expenses,
        alerts,
        history,
        question: parsed.data.message,
        language,
      });

      const assistantMsg = await store.appendChatMessage(req.userId!, 'assistant', replyText, language);

      res.json({
        userMessage: userMsg,
        assistantMessage: assistantMsg,
      });
    } catch (err) {
      console.error('[ai chat POST error]', err);
      const rawMessage = err instanceof Error ? err.message : 'AI service request failed.';
      const friendly =
        rawMessage.includes('GEMINI_API_KEY') || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')
          ? 'Gemini AI is not ready yet. Please verify GEMINI_API_KEY in Settings > Secrets.'
          : rawMessage.includes('RESOURCE_EXHAUSTED')
          ? 'AI request quota temporarily exceeded. Please try again shortly.'
          : 'Unable to reach VyapaarAI Assistant right now. Please try again.';
      res.status(502).json({ error: friendly });
    }
  });

  router.get('/insights', aiLimiter, async (req, res) => {
    try {
      const store = await getDataStore();
      const [user, prefs, products, sales, expenses, alerts] = await Promise.all([
        store.findUserById(req.userId!),
        store.getPreferences(req.userId!),
        store.listProducts(req.userId!),
        store.listSales(req.userId!),
        store.listExpenses(req.userId!),
        store.listAlerts(req.userId!),
      ]);

      if (!user) {
        res.status(401).json({ error: 'User account not found.' });
        return;
      }

      const rawLang = typeof req.query.language === 'string' ? req.query.language : prefs.language;
      const language: LanguageCode = rawLang === 'kn' || rawLang === 'hi' ? rawLang : 'en';

      const insightsResult = await generateBusinessInsights({
        user: toPublicUser(user),
        products,
        sales,
        expenses,
        alerts,
        language,
      });

      res.json(insightsResult);
    } catch (err) {
      console.error('[ai insights GET error]', err);
      const rawMessage = err instanceof Error ? err.message : 'Failed to generate AI insights.';
      const friendly =
        rawMessage.includes('GEMINI_API_KEY') || rawMessage.includes('API_KEY_INVALID')
          ? 'Gemini AI key is missing or invalid. Please check GEMINI_API_KEY in Settings > Secrets.'
          : 'Could not generate AI insights right now. Please try again.';
      res.status(502).json({ error: friendly });
    }
  });

  return router;
}
