import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authenticateAdminLogin,
  claimInitialOwnerAccount,
  createRegistration,
  createSessionToken,
  createSharedEmail,
  createSharedUser,
  deleteProgramCover,
  deleteRegistrationById,
  deleteSharedEmail,
  deleteSharedUser,
  exportRegistrationsCsv,
  getAdminAuthStatus,
  getProgramConfig,
  getProgramCover,
  listAllRegistrations,
  listSharedEmails,
  listSharedUsers,
  performCheckIn,
  resolveEmailAccess,
  saveProgramCover,
  updateProgramConfig,
  updateSharedEmail,
  updateSharedUser,
  verifySessionToken,
} from './server/db.ts';
import type { VerifiedSession } from './server/db.ts';
import { verifyFirebaseIdToken } from './server/firebaseVerify.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Simple in-memory rate limiter for login attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 15;

interface AuthedRequest extends Request {
  adminUser?: VerifiedSession;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return false;
  }
  return entry.count >= MAX_LOGIN_ATTEMPTS;
}

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogins(ip: string): void {
  loginAttempts.delete(ip);
}

function requireStaff(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  req.adminUser = session;
  next();
}

function requireFullAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireStaff(req, res, () => {
    if (req.adminUser?.role !== 'owner' && req.adminUser?.role !== 'admin') {
      res.status(403).json({ error: 'Full admin access required' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const defaultJsonParser = express.json({ limit: '64kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/program/cover' && req.method === 'POST') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.use('/api', (req, res, next) => {
    if (req.path !== '/program/cover') {
      res.setHeader('Cache-Control', 'no-store');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // --- Public Endpoints (ZERO student PII exposed) ---

  app.get('/api/program', (_req, res) => {
    res.json({ program: getProgramConfig() });
  });

  app.get('/api/program/cover', (_req, res) => {
    const cover = getProgramCover();
    if (!cover) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', cover.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(cover.data);
  });

  app.post('/api/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ code: 'VALIDATION', error: 'Invalid request body' });
      return;
    }

    try {
      const outcome = createRegistration({
        name: typeof body.name === 'string' ? body.name : '',
        phone: typeof body.phone === 'string' ? body.phone : '',
        studentClass: typeof body.studentClass === 'string' ? body.studentClass : '',
        institution: typeof body.institution === 'string' ? body.institution : '',
        place: typeof body.place === 'string' ? body.place : '',
      });

      if (!outcome.ok) {
        const statusCode =
          outcome.code === 'DUPLICATE' ? 409 : outcome.code === 'CLOSED' ? 403 : 400;
        res.status(statusCode).json({ code: outcome.code, error: outcome.message });
        return;
      }

      res.status(201).json({ ticket: outcome.ticket });
    } catch (err) {
      console.error('Registration error:', err);
      res.status(500).json({ code: 'SERVER_ERROR', error: 'Could not complete registration' });
    }
  });

  // --- Admin Username & Password Auth ---

  app.get('/api/admin/auth-status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/setup', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const username = typeof body?.username === 'string' ? body.username : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const result = claimInitialOwnerAccount(username, password);
    if (!result.ok) {
      res.status(400).json({ error: result.reason });
      return;
    }
    const token = createSessionToken({
      id: result.user.id,
      username: result.user.username,
      role: result.user.role,
      isEnv: false,
    });
    res.status(201).json({
      token,
      username: result.user.username,
      role: result.user.role,
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    if (isLoginRateLimited(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const username = typeof body?.username === 'string' ? body.username : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const user = authenticateAdminLogin(username, password);
    if (!user) {
      recordFailedLogin(ip);
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    clearFailedLogins(ip);
    const token = createSessionToken(user);
    res.json({
      token,
      username: user.username,
      email: '',
      role: user.role,
    });
  });

  app.post('/api/admin/google-login', async (req, res) => {
    const ip = getClientIp(req);
    if (isLoginRateLimited(ip)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'Invalid Google sign-in token.' });
      return;
    }

    try {
      const identity = await verifyFirebaseIdToken(idToken);
      if (!identity) {
        recordFailedLogin(ip);
        res.status(401).json({ error: 'Could not verify Google account. Please sign in again.' });
        return;
      }

      const access = resolveEmailAccess(identity.email);
      if (!access) {
        recordFailedLogin(ip);
        res.status(403).json({
          code: 'ACCESS_DENIED',
          email: identity.email,
          error: 'This email does not have access. Ask the organizer to add your email in Shared Access.',
        });
        return;
      }

      clearFailedLogins(ip);
      const token = createSessionToken(access);
      res.json({
        token,
        username: access.email || identity.email,
        email: identity.email,
        displayName: identity.name,
        role: access.role,
      });
    } catch (err) {
      console.error('Google login verification error:', err);
      res.status(502).json({ error: 'Unable to verify Google sign-in right now. Please try again.' });
    }
  });

  // --- Authorized Staff Endpoints (Owner, Full Admin, Check-In Staff) ---

  app.get('/api/admin/registrations', requireStaff, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const data = listAllRegistrations(search, status);
    res.json(data);
  });

  app.post('/api/admin/checkin', requireStaff, (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const code = typeof body?.code === 'string' ? body.code : '';
    const manual = body?.manual === true;
    const result = performCheckIn(code, manual, req.adminUser?.username || '');
    res.json(result);
  });

  app.get('/api/admin/export.csv', requireStaff, (_req, res) => {
    const csv = exportRegistrationsCsv();
    const dateTag = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="registrations-${dateTag}.csv"`
    );
    res.send(csv);
  });

  // --- Full Admin Only Endpoints (Delete student, Program settings, Shared Users) ---

  app.delete('/api/admin/registrations/:id', requireFullAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid registration ID' });
      return;
    }
    const deleted = deleteRegistrationById(id);
    if (!deleted) {
      res.status(404).json({ error: 'Registration not found' });
      return;
    }
    res.json({ deleted: true });
  });

  app.put('/api/admin/program', requireFullAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const updated = updateProgramConfig({
      name: typeof body?.name === 'string' ? body.name : undefined,
      nameMl: typeof body?.nameMl === 'string' ? body.nameMl : undefined,
      date: typeof body?.date === 'string' ? body.date : undefined,
      dateMl: typeof body?.dateMl === 'string' ? body.dateMl : undefined,
      venue: typeof body?.venue === 'string' ? body.venue : undefined,
      venueMl: typeof body?.venueMl === 'string' ? body.venueMl : undefined,
      defaultLanguage:
        body?.defaultLanguage === 'en' || body?.defaultLanguage === 'ml'
          ? body.defaultLanguage
          : undefined,
      registrationOpen:
        typeof body?.registrationOpen === 'boolean' ? body.registrationOpen : undefined,
    });
    res.json({ program: updated });
  });

  app.post(
    '/api/admin/program/cover',
    requireFullAdmin,
    express.json({ limit: '8mb' }),
    (req, res) => {
      const body = req.body as Record<string, unknown>;
      const rawDataUrl = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      if (!rawDataUrl) {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }

      // Accept either a raw base64 string or a data:image/(jpeg|png|webp);base64,... string
      const base64Match = rawDataUrl.match(/^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      const pureBase64 = base64Match
        ? base64Match[1]
        : /^[A-Za-z0-9+/=]+$/.test(rawDataUrl)
        ? rawDataUrl
        : null;

      if (!pureBase64) {
        res.status(400).json({ error: 'Only JPG, PNG, and WebP images are supported.' });
        return;
      }

      const buf = Buffer.from(pureBase64, 'base64');
      const outcome = saveProgramCover(buf);
      if (!outcome.ok) {
        res.status(400).json({ error: outcome.reason });
        return;
      }

      res.json({ program: outcome.program });
    }
  );

  app.delete('/api/admin/program/cover', requireFullAdmin, (_req, res) => {
    const updated = deleteProgramCover();
    res.json({ program: updated });
  });

  // --- Shared Access by Email ---

  app.get('/api/admin/shared-emails', requireFullAdmin, (_req, res) => {
    res.json({ emails: listSharedEmails() });
  });

  app.post('/api/admin/shared-emails', requireFullAdmin, (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const outcome = createSharedEmail({
      email: typeof body?.email === 'string' ? body.email : '',
      role: body?.role === 'admin' ? 'admin' : 'scanner',
      label: typeof body?.label === 'string' ? body.label : '',
      addedBy: req.adminUser?.email || req.adminUser?.username || 'admin',
    });

    if (!outcome.ok) {
      res
        .status(outcome.code === 'DUPLICATE' ? 409 : 400)
        .json({ code: outcome.code, error: outcome.reason });
      return;
    }

    res.status(201).json({ account: outcome.account });
  });

  app.patch('/api/admin/shared-emails/:id', requireFullAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const body = req.body as Record<string, unknown>;
    const outcome = updateSharedEmail(id, {
      role: body?.role === 'admin' || body?.role === 'scanner' ? body.role : undefined,
      label: typeof body?.label === 'string' ? body.label : undefined,
    });

    if (!outcome.ok) {
      res.status(400).json({ error: outcome.reason || 'Could not update email access.' });
      return;
    }

    res.json({ updated: true });
  });

  app.delete('/api/admin/shared-emails/:id', requireFullAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const deleted = deleteSharedEmail(id);
    if (!deleted) {
      res.status(404).json({ error: 'Shared email not found or cannot be removed.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/admin/users', requireFullAdmin, (_req, res) => {
    res.json({ users: listSharedUsers() });
  });

  app.post('/api/admin/users', requireFullAdmin, (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const outcome = createSharedUser({
      username: typeof body?.username === 'string' ? body.username : '',
      password: typeof body?.password === 'string' ? body.password : '',
      role: body?.role === 'admin' ? 'admin' : 'scanner',
      label: typeof body?.label === 'string' ? body.label : '',
      addedBy: req.adminUser?.username || 'admin',
    });

    if (!outcome.ok) {
      res
        .status(outcome.code === 'DUPLICATE' ? 409 : 400)
        .json({ code: outcome.code, error: outcome.reason });
      return;
    }

    res.status(201).json({ user: outcome.user });
  });

  app.patch('/api/admin/users/:id', requireFullAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const body = req.body as Record<string, unknown>;
    const outcome = updateSharedUser(id, {
      role: body?.role === 'admin' || body?.role === 'scanner' ? body.role : undefined,
      label: typeof body?.label === 'string' ? body.label : undefined,
      password: typeof body?.password === 'string' ? body.password : undefined,
    });

    if (!outcome.ok) {
      res.status(400).json({ error: outcome.reason || 'Could not update account.' });
      return;
    }

    res.json({ updated: true });
  });

  app.delete('/api/admin/users/:id', requireFullAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const deleted = deleteSharedUser(id);
    if (!deleted) {
      res.status(404).json({ error: 'Shared user not found or cannot be deleted.' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Frontend Serving ---

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PassEntry server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
