import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { EstimateSubmission, ReviewEntry, ServiceName, WorkCategory, WorkEntry } from '../src/types';
import { createEstimateSubmission, validateQuoteForm } from '../src/utils/wheelLogic';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  getSessionTokenFromRequest,
  hashOwnerPin,
  createSessionToken,
  validateNewPin,
  verifyOwnerPinHash,
  verifySessionToken,
} from './auth';
import type { AppDatabase } from './db';

const VALID_WORK_CATEGORIES: ReadonlySet<WorkCategory> = new Set([
  'CNC Diamond Cut',
  'Dent & Bend',
  'Color Refinish',
]);

const VALID_SERVICES: ReadonlySet<ServiceName> = new Set([
  'CNC Diamond Cut',
  'Dent & Bend Repair',
  'Scratch & Curb Rash Removal',
  'Buy & Sell Old Alloys',
]);

interface RateLimitBucket {
  failures: number;
  resetAt: number;
}

const MAX_AUTH_FAILURES = 10;
const AUTH_WINDOW_MS = 15 * 60 * 1000;

function isSafeImageDataUrl(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    (val.startsWith('data:image/') || val.startsWith('https://') || val.startsWith('http://'))
  );
}

function isSecureRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

export function createApp(
  db: AppDatabase,
  options: { staticDir?: string } = {}
): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  const authBuckets = new Map<string, RateLimitBucket>();

  function getClientKey(req: express.Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  function isRateLimited(req: express.Request): boolean {
    const key = getClientKey(req);
    const bucket = authBuckets.get(key);
    if (!bucket) return false;
    if (Date.now() > bucket.resetAt) {
      authBuckets.delete(key);
      return false;
    }
    return bucket.failures >= MAX_AUTH_FAILURES;
  }

  function recordAuthFailure(req: express.Request): void {
    const key = getClientKey(req);
    const now = Date.now();
    const existing = authBuckets.get(key);
    if (!existing || now > existing.resetAt) {
      authBuckets.set(key, { failures: 1, resetAt: now + AUTH_WINDOW_MS });
    } else {
      existing.failures += 1;
    }
  }

  function clearAuthFailures(req: express.Request): void {
    authBuckets.delete(getClientKey(req));
  }

  async function isOwnerAuthenticated(req: express.Request): Promise<boolean> {
    const token = getSessionTokenFromRequest(req);
    if (!token) return false;
    const secret = await db.getSessionSecret();
    return verifySessionToken(token, secret) !== null;
  }

  const requireOwner: express.RequestHandler = async (req, res, next) => {
    try {
      const ok = await isOwnerAuthenticated(req);
      if (!ok) {
        res.status(401).json({ error: 'Owner authentication required.' });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: db.dialect });
  });

  // --- Owner Auth & Password Reset ---

  app.get('/api/owner/session', async (req, res, next) => {
    try {
      const authenticated = await isOwnerAuthenticated(req);
      res.json({ authenticated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/owner/login', async (req, res, next) => {
    try {
      if (isRateLimited(req)) {
        res.status(429).json({
          error: 'Too many incorrect attempts. Please wait 15 minutes and try again.',
        });
        return;
      }

      const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      if (!pin) {
        res.status(400).json({ error: 'Please enter the Owner PIN / Password.' });
        return;
      }

      const storedHash = await db.getOwnerPinHash();
      if (!verifyOwnerPinHash(pin, storedHash)) {
        recordAuthFailure(req);
        res.status(401).json({ error: 'Incorrect Owner PIN / Password.' });
        return;
      }

      clearAuthFailures(req);
      const secret = await db.getSessionSecret();
      const token = createSessionToken(secret);
      res.setHeader(
        'Set-Cookie',
        buildSessionCookieHeader(token, { secure: isSecureRequest(req) })
      );
      res.json({ authenticated: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/owner/logout', (req, res) => {
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader(isSecureRequest(req)));
    res.json({ authenticated: false });
  });

  app.post('/api/owner/reset-password', async (req, res, next) => {
    try {
      if (isRateLimited(req)) {
        res.status(429).json({
          error: 'Too many incorrect attempts. Please wait 15 minutes and try again.',
        });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!currentPassword) {
        res.status(400).json({ error: 'Please enter your previous password / PIN.' });
        return;
      }

      const storedHash = await db.getOwnerPinHash();
      if (!verifyOwnerPinHash(currentPassword, storedHash)) {
        recordAuthFailure(req);
        res.status(401).json({ error: 'Previous password / PIN is incorrect.' });
        return;
      }

      const check = validateNewPin(newPassword);
      if (!check.valid) {
        res.status(400).json({ error: check.error });
        return;
      }

      if (newPassword === currentPassword) {
        res.status(400).json({ error: 'New password / PIN must differ from the previous one.' });
        return;
      }

      clearAuthFailures(req);
      await db.setOwnerPinHash(hashOwnerPin(newPassword));

      // Issue/refresh owner session cookie so owner remains authenticated seamlessly.
      const secret = await db.getSessionSecret();
      const token = createSessionToken(secret);
      res.setHeader(
        'Set-Cookie',
        buildSessionCookieHeader(token, { secure: isSecureRequest(req) })
      );

      res.json({ ok: true, authenticated: true });
    } catch (err) {
      next(err);
    }
  });

  // --- OUR WORK Gallery ---

  app.get('/api/work', async (_req, res, next) => {
    try {
      const entries = await db.listWorkEntries();
      res.json({ entries });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/work', requireOwner, async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const carModelAndWheelSize =
        typeof body.carModelAndWheelSize === 'string' ? body.carModelAndWheelSize.trim() : '';
      const category = body.category as WorkCategory;
      const beforePhotoDataUrl = body.beforePhotoDataUrl;
      const afterPhotoDataUrl = body.afterPhotoDataUrl;

      if (!customerName || !carModelAndWheelSize || !VALID_WORK_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Missing or invalid work entry details.' });
        return;
      }
      if (!isSafeImageDataUrl(beforePhotoDataUrl) || !isSafeImageDataUrl(afterPhotoDataUrl)) {
        res.status(400).json({ error: 'Valid Before and After images are required.' });
        return;
      }

      const entry: WorkEntry = {
        id:
          typeof body.id === 'string' && body.id.trim()
            ? body.id.trim()
            : `work_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        customerName,
        carModelAndWheelSize,
        category,
        beforePhotoDataUrl,
        afterPhotoDataUrl,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim()
            : new Date().toISOString().split('T')[0],
      };

      const saved = await db.addWorkEntry(entry);
      res.status(201).json({ entry: saved });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/work/:id', requireOwner, async (req, res, next) => {
    try {
      const deleted = await db.deleteWorkEntry(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Work entry not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Customer Reviews ---

  app.get('/api/reviews', async (_req, res, next) => {
    try {
      const reviews = await db.listReviewEntries();
      res.json({ reviews });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/reviews', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const carOrAlloyModel =
        typeof body.carOrAlloyModel === 'string' ? body.carOrAlloyModel.trim() : '';
      const reviewText = typeof body.reviewText === 'string' ? body.reviewText.trim() : '';
      const rawRating = Number(body.rating);
      const rating = Number.isFinite(rawRating) ? Math.max(1, Math.min(5, Math.round(rawRating))) : 5;
      const wheelPhotoDataUrl = isSafeImageDataUrl(body.wheelPhotoDataUrl)
        ? body.wheelPhotoDataUrl
        : undefined;

      if (!customerName || !carOrAlloyModel || reviewText.length < 5) {
        res.status(400).json({ error: 'Please complete all required review fields.' });
        return;
      }

      const review: ReviewEntry = {
        id:
          typeof body.id === 'string' && body.id.trim()
            ? body.id.trim()
            : `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        customerName,
        carOrAlloyModel,
        rating,
        reviewText,
        wheelPhotoDataUrl,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim()
            : new Date().toISOString().split('T')[0],
        verified: false, // Only Owner can verify reviews
      };

      const saved = await db.addReviewEntry(review);
      res.status(201).json({ review: saved });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/reviews/:id/verify', requireOwner, async (req, res, next) => {
    try {
      const forceState =
        typeof req.body?.verified === 'boolean' ? req.body.verified : undefined;
      const updated = await db.toggleReviewVerified(req.params.id, forceState);
      if (!updated) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }
      res.json({ review: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/reviews/:id', requireOwner, async (req, res, next) => {
    try {
      const deleted = await db.deleteReviewEntry(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Estimate Form Submissions (PII protected: GET/PATCH/DELETE require Owner) ---

  app.get('/api/estimates', requireOwner, async (_req, res, next) => {
    try {
      const estimates = await db.listEstimateSubmissions();
      res.json({ estimates });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/estimates', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const form = {
        name: typeof body.name === 'string' ? body.name : '',
        phone: typeof body.phone === 'string' ? body.phone : '',
        carModelWheelSize:
          typeof body.carModelWheelSize === 'string' ? body.carModelWheelSize : '',
        serviceNeeded: body.serviceNeeded as ServiceName,
        notes: typeof body.notes === 'string' ? body.notes : '',
      };

      const validation = validateQuoteForm(form);
      if (!validation.valid || !VALID_SERVICES.has(form.serviceNeeded)) {
        res.status(400).json({ error: 'Invalid estimate form fields.', errors: validation.errors });
        return;
      }

      const submission: EstimateSubmission = createEstimateSubmission(form);
      if (typeof body.id === 'string' && body.id.trim()) {
        submission.id = body.id.trim();
      }
      const saved = await db.addEstimateSubmission(submission);
      res.status(201).json({ estimate: saved });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/estimates/:id/status', requireOwner, async (req, res, next) => {
    try {
      const updated = await db.toggleEstimateStatus(req.params.id);
      if (!updated) {
        res.status(404).json({ error: 'Estimate submission not found.' });
        return;
      }
      res.json({ estimate: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/estimates/:id', requireOwner, async (req, res, next) => {
    try {
      const deleted = await db.deleteEstimateSubmission(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Estimate submission not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Owner Backup Restore ---

  app.post('/api/owner/import', requireOwner, async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const workEntries = Array.isArray(body.workEntries) ? (body.workEntries as WorkEntry[]) : [];
      const reviewEntries = Array.isArray(body.reviewEntries)
        ? (body.reviewEntries as ReviewEntry[])
        : [];
      const estimateSubmissions = Array.isArray(body.estimateSubmissions)
        ? (body.estimateSubmissions as EstimateSubmission[])
        : [];

      await db.importBackupData({ workEntries, reviewEntries, estimateSubmissions });
      res.json({
        ok: true,
        counts: {
          workEntries: workEntries.length,
          reviewEntries: reviewEntries.length,
          estimateSubmissions: estimateSubmissions.length,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Production Static Frontend Serving ---
  const staticDir = options.staticDir ?? path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('[API Error]', err);
      res.status(500).json({ error: 'Internal server error.' });
    }
  );

  return app;
}
