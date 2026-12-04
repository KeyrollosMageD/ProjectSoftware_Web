/**
 * src/routes/aiRoutes.js
 * ----------------------
 * Endpoint used by the UI navigation bar to display the "AI: connected" badge
 * or show troubleshooting guidance when GEMINI_API_KEY is missing/invalid.
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { aiService } from '../services/AIService.js';

export const aiRouter = Router();

// GET /api/ai/status?refresh=true
aiRouter.get('/status', requireAuth, async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const status = await aiService.checkConnection(forceRefresh);
    res.json(status);
  } catch (err) {
    next(err);
  }
});
