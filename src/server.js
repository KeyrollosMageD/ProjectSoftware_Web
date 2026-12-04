/**
 * src/server.js
 * -------------
 * Main Express server entry point for ReqStudio.
 *   1. Loads environment variables from .env
 *   2. Initializes the SQLite database & seeds sample data on first run
 *   3. Mounts REST API endpoints under /api/*
 *   4. Serves the plain HTML, CSS, and vanilla JS frontend from ./public
 */

import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root before importing database/services
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { initializeDatabase } from './db/database.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { aiRouter } from './routes/aiRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { projectRouter } from './routes/projectRoutes.js';
import { AIServiceError } from './services/AIService.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Parse JSON request bodies (up to 10MB so base64 PNG UML diagrams can be sent for DOCX export)
app.use(express.json({ limit: '10mb' }));

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'ReqStudio', timestamp: new Date().toISOString() });
});

// Mount backend API routers
app.use('/api/auth', authRouter);
app.use('/api/ai', aiRouter);
app.use('/api/projects', projectRouter);

// Serve the Login page directly as the default landing page at "/"
const publicDir = path.resolve(__dirname, '../public');
app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'login.html'));
});

// Serve static frontend files (HTML, style.css, and vanilla JS) from ./public
app.use(express.static(publicDir, { index: false }));

// Redirect any unknown non-API GET route to the login page
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.redirect('/login.html');
});

// Centralized API Error Handler
app.use((err, _req, res, _next) => {
  if (err instanceof AIServiceError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  console.error('[ReqStudio Server Error]', err);
  res.status(500).json({
    error: err instanceof Error ? err.message : 'Unexpected server error.',
  });
});

// Start database & HTTP server
async function startServer() {
  initializeDatabase();
  await seedDatabaseIfEmpty();

  app.listen(PORT, () => {
    console.log(`=========================================================`);
    console.log(`  ReqStudio Server running at http://localhost:${PORT}`);
    console.log(`=========================================================`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ReqStudio:', err);
  process.exit(1);
});
