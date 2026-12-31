import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

const SESSION_COOKIE_NAME = 'dogek_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;

// Ephemeral signing key if none configured in env (never hardcoded).
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Simple in-memory rate limiter for public inquiry endpoint.
const inquiryRateMap = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_APPS_SCRIPT_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

const ALLOWED_SYNC_ACTIONS = new Set([
  'ping',
  'get_snapshot',
  'save_snapshot',
  'upsert_row',
  'delete_row',
  'replace_product_bundle',
  'create_order_bundle',
  'delete_category_safe',
]);

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeStringEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u?: string;
      exp?: number;
    };
    if (!parsed.u || !parsed.exp || parsed.exp < Date.now()) return null;
    return { username: parsed.u };
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function extractSession(req: Request): { username: string } | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    const verified = verifySessionToken(token);
    if (verified) return verified;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return verifySessionToken(cookieToken);
  }
  return null;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session) {
    res.status(401).json({
      ok: false,
      error: 'Sesión administrativa requerida. Inicia sesión para continuar.',
    });
    return;
  }
  next();
}

function getSafeAppsScriptUrl(): string | null {
  const raw = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_APPS_SCRIPT_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function callAppsScript(payload: Record<string, unknown>) {
  const endpoint = getSafeAppsScriptUrl();
  const secret = (process.env.GOOGLE_APPS_SCRIPT_SECRET || '').trim();
  if (!endpoint || !secret) {
    return {
      status: 503,
      body: {
        ok: false,
        configured: false,
        error: 'Google Sheets no está configurado en las variables de entorno del servidor.',
      },
    };
  }
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, secret }),
      redirect: 'follow',
    });
    const text = await response.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return {
        status: 502,
        body: {
          ok: false,
          error: 'Google Apps Script no devolvió JSON válido. Verifica que esté desplegado como Aplicación Web.',
        },
      };
    }
    return { status: response.ok ? 200 : 502, body: data };
  } catch {
    return {
      status: 502,
      body: {
        ok: false,
        error: 'No se pudo conectar con Google Apps Script.',
      },
    };
  }
}

app.get('/api/integrations/status', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    status: {
      googleSheetsConfigured: Boolean(getSafeAppsScriptUrl() && process.env.GOOGLE_APPS_SCRIPT_SECRET),
      cloudinaryConfigured: Boolean(
        (process.env.CLOUDINARY_CLOUD_NAME || '').trim() &&
          (process.env.CLOUDINARY_API_KEY || '').trim() &&
          (process.env.CLOUDINARY_API_SECRET || '').trim()
      ),
      adminPasscodeConfigured: Boolean((process.env.ADMIN_PASSCODE || '').trim()),
    },
  });
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  const session = extractSession(req);
  if (!session) {
    res.json({ ok: true, authenticated: false });
    return;
  }
  res.json({ ok: true, authenticated: true, username: session.username, email: session.username });
});

app.post('/api/auth/claim', (_req: Request, res: Response) => {
  res.status(503).json({
    ok: false,
    error: 'Configura ADMIN_USER y ADMIN_PASSCODE en las variables de entorno del servidor.',
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const envUser = (process.env.ADMIN_USER || '').trim();
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (!envPasscode) {
    res.status(503).json({
      ok: false,
      error: 'ADMIN_PASSCODE no está configurado en las variables de entorno del servidor.',
    });
    return;
  }

  const username =
    typeof req.body?.username === 'string'
      ? req.body.username.trim()
      : typeof req.body?.email === 'string'
        ? req.body.email.trim()
        : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || !password) {
    res.status(400).json({ ok: false, error: 'Ingresa tu usuario y contraseña.' });
    return;
  }

  const passOk = safeStringEqual(password, envPasscode);
  const userOk = envUser ? safeStringEqual(username, envUser) : true;
  if (!passOk || !userOk) {
    res.status(401).json({ ok: false, error: 'Usuario o contraseña incorrectos.' });
    return;
  }

  const token = createSessionToken(username);
  setSessionCookie(req, res, token);
  res.json({ ok: true, token, username, email: username });
});

app.post('/api/auth/logout', (_req: Request, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Public write-only endpoint so the storefront can save the customer's first WhatsApp message
// without ever exposing orders, customers, or the Apps Script secret.
app.post('/api/public/inquiries', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  const entry = inquiryRateMap.get(clientIp);
  if (!entry || entry.resetAt < now) {
    inquiryRateMap.set(clientIp, { count: 1, resetAt: now + 60_000 });
  } else if (entry.count >= 12) {
    res.status(429).json({ ok: false, error: 'Demasiadas consultas seguidas. Intenta en un minuto.' });
    return;
  } else {
    entry.count += 1;
  }

  const cleanStr = (v: unknown, max: number) =>
    typeof v === 'string' ? v.trim().slice(0, max) : '';

  const productName = cleanStr(req.body?.productName, 160);
  const message = cleanStr(req.body?.message, 1000);
  if (!productName || !message) {
    res.status(400).json({ ok: false, error: 'Producto y mensaje son obligatorios.' });
    return;
  }

  const qtyRaw = Number(req.body?.quantity);
  const quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(999, Math.floor(qtyRaw)) : 1;

  const inquiry = {
    id: `inq_${crypto.randomUUID().slice(0, 8)}`,
    productId: cleanStr(req.body?.productId, 80),
    productName,
    customerId: '',
    customerName: cleanStr(req.body?.customerName, 120) || 'Visitante web',
    phone: cleanStr(req.body?.phone, 40),
    color: cleanStr(req.body?.color, 60) || 'Único',
    size: cleanStr(req.body?.size, 30) || 'Única',
    quantity,
    source: 'WhatsApp',
    status: 'received',
    message,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const result = await callAppsScript({ action: 'create_public_inquiry', inquiry });
  res.status(result.status).json(result.body);
});

app.post('/api/cloudinary/sign', requireAdminAuth, (req: Request, res: Response) => {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  if (!cloudName || !apiKey || !apiSecret) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'Cloudinary no está configurado en variables de entorno del servidor.',
    });
    return;
  }

  const rawFolder = typeof req.body?.folder === 'string' ? req.body.folder : 'dogek_cms';
  const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 64) || 'dogek_cms';
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  res.json({
    ok: true,
    configured: true,
    cloudName,
    apiKey,
    folder,
    timestamp,
    signature,
  });
});

app.post('/api/sheets/ping', requireAdminAuth, async (_req: Request, res: Response) => {
  const result = await callAppsScript({ action: 'ping' });
  res.status(result.status).json(result.body);
});

app.post('/api/sheets/snapshot', requireAdminAuth, async (_req: Request, res: Response) => {
  const result = await callAppsScript({ action: 'get_snapshot' });
  res.status(result.status).json(result.body);
});

app.post('/api/sheets/sync', requireAdminAuth, async (req: Request, res: Response) => {
  const action = typeof req.body?.action === 'string' ? req.body.action : '';
  if (!ALLOWED_SYNC_ACTIONS.has(action)) {
    res.status(400).json({ ok: false, error: 'Acción de sincronización no permitida.' });
    return;
  }
  const { secret: _ignoredSecret, ...safeBody } = req.body ?? {};
  const result = await callAppsScript({ ...safeBody, action });
  res.status(result.status).json(result.body);
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DOGEK CMS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
