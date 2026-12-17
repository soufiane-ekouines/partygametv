import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer } from 'ws';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import { licenseStore } from './server/licenseStore';
import { roomManager } from './server/roomManager';
import type { LicenseType } from './src/types/partyplay';

dotenv.config();

const PORT = 3000;
const ADMIN_EMAILS = (process.env.ADMIN_EMAIL || 'soufianeekouines@gmail.com')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

function initFirebaseTokenVerifier(): ReturnType<typeof getAuth> | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;

    const app = getApps().length
      ? getApp()
      : initializeApp({ projectId: raw.projectId });
    return getAuth(app);
  } catch (err) {
    console.error('Firebase token verifier initialization error:', err);
    return null;
  }
}

const adminAuth = initFirebaseTokenVerifier();

async function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  if (!adminAuth) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing admin authorization token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !ADMIN_EMAILS.includes(email)) {
      res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
      return;
    }
    (req as express.Request & { adminUid?: string; adminEmail?: string }).adminUid = decoded.uid;
    (req as express.Request & { adminEmail?: string }).adminEmail = email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired admin session token.' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'PartyPlay', timestamp: new Date().toISOString() });
  });

  // Public Room Check (by 6-digit PIN)
  app.get('/api/rooms/:pin/exists', (req, res) => {
    const pin = String(req.params.pin || '').trim();
    if (!/^\d{6}$/.test(pin)) {
      res.status(400).json({ exists: false, error: 'Room PIN must be 6 digits.' });
      return;
    }
    res.json(roomManager.getRoomSummary(pin));
  });

  // Customer License Activation
  app.post('/api/licenses/activate', (req, res) => {
    const { code, deviceId, deviceLabel, recoveryCode } = req.body || {};
    if (typeof code !== 'string' || typeof deviceId !== 'string') {
      res.status(400).json({ error: 'License code and device identifier are required.' });
      return;
    }
    const result = licenseStore.activateLicense({
      code,
      deviceId,
      deviceLabel: typeof deviceLabel === 'string' ? deviceLabel : 'Browser TV',
      recoveryCode: typeof recoveryCode === 'string' ? recoveryCode : undefined,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ license: result.license });
  });

  // Customer License Token Verification
  app.post('/api/licenses/verify', (req, res) => {
    const { activationToken, deviceId } = req.body || {};
    if (typeof activationToken !== 'string' || typeof deviceId !== 'string') {
      res.status(400).json({ valid: false, error: 'Missing token or device ID.' });
      return;
    }
    const result = licenseStore.verifyActivationToken(activationToken, deviceId);
    if (!result.ok) {
      res.status(401).json({ valid: false, error: result.error });
      return;
    }
    res.json({ valid: true, license: result.license });
  });

  // Customer License Recovery
  app.post('/api/licenses/recover', (req, res) => {
    const { code, recoveryCode, deviceId, deviceLabel } = req.body || {};
    if (
      typeof code !== 'string' ||
      typeof recoveryCode !== 'string' ||
      typeof deviceId !== 'string'
    ) {
      res.status(400).json({
        error: 'License key, recovery code, and device identifier are required.',
      });
      return;
    }
    const result = licenseStore.activateLicense({
      code,
      deviceId,
      deviceLabel: typeof deviceLabel === 'string' ? deviceLabel : 'Recovered Device',
      recoveryCode,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ license: result.license });
  });

  // Admin Protected Routes
  app.get('/api/admin/licenses', requireAdmin, (_req, res) => {
    res.json({
      licenses: licenseStore.listLicenses(),
      history: licenseStore.listHistory(),
    });
  });

  app.post('/api/admin/licenses', requireAdmin, (req, res) => {
    const { count, licenseType, maxInstallations, expiresAt, customerLabel } = req.body || {};
    const validTypes: LicenseType[] = ['Personal', 'Family', 'Lifetime'];
    if (!validTypes.includes(licenseType)) {
      res.status(400).json({ error: 'Invalid license type.' });
      return;
    }
    const created = licenseStore.createLicenses({
      count: Number(count) || 1,
      licenseType,
      maxInstallations: maxInstallations ? Number(maxInstallations) : undefined,
      expiresAt: typeof expiresAt === 'string' && expiresAt ? expiresAt : null,
      customerLabel: typeof customerLabel === 'string' ? customerLabel : '',
      isDemo: false,
    });
    res.status(201).json({ created });
  });

  app.patch('/api/admin/licenses/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const { status, maxInstallations, expiresAt, customerLabel, resetInstallations } =
      req.body || {};
    const updated = licenseStore.updateLicense(id, {
      status,
      maxInstallations:
        typeof maxInstallations === 'number' ? maxInstallations : undefined,
      expiresAt,
      customerLabel,
      resetInstallations: Boolean(resetInstallations),
    });
    if (!updated) {
      res.status(404).json({ error: 'License not found.' });
      return;
    }
    res.json({ license: updated });
  });

  app.delete('/api/admin/licenses/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '');
    const ok = licenseStore.deleteLicense(id);
    if (!ok) {
      res.status(404).json({ error: 'License not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Vite Middleware (Dev) or Static Dist (Production)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      roomManager.handleMessage(ws, data.toString());
    });
    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PartyPlay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PartyPlay server:', err);
  process.exit(1);
});
