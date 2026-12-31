import crypto from 'node:crypto';

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  headers?: Record<string, string | undefined>;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface NetlifyResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

const SESSION_COOKIE_NAME = 'dogek_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;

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

const inquiryRateMap = new Map<string, { count: number; resetAt: number }>();

function getHeader(headers: Record<string, string | undefined>, name: string): string | undefined {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v;
  }
  return undefined;
}

function json(statusCode: number, body: unknown, extraHeaders: Record<string, string> = {}): NetlifyResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  };
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSessionSecret(): string | null {
  const explicit = (process.env.SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  if (!passcode) return null;
  return crypto.createHash('sha256').update(`dogek-session:${passcode}`).digest('hex');
}

function createSessionToken(username: string): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { username: string } | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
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
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractSession(headers: Record<string, string | undefined>): { username: string } | null {
  const authHeader = getHeader(headers, 'authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const verified = verifySessionToken(authHeader.slice('Bearer '.length).trim());
    if (verified) return verified;
  }
  const cookies = parseCookieHeader(getHeader(headers, 'cookie'));
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return verifySessionToken(cookieToken);
  }
  return null;
}

function buildSessionCookie(headers: Record<string, string | undefined>, token: string): string {
  const proto = getHeader(headers, 'x-forwarded-proto') || 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (proto === 'https') parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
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
        error: 'Google Sheets no está configurado en las variables de entorno de Netlify.',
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

function normalizeRoute(rawPath: string): string {
  const withoutFn = rawPath.replace(/^\/\.netlify\/functions\/api/, '');
  const withoutApi = withoutFn.replace(/^\/api/, '');
  const trimmed = withoutApi.replace(/\/+$/, '');
  return trimmed || '/';
}

function parseJsonBody(event: NetlifyEvent): Record<string, unknown> {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const method = (event.httpMethod || 'GET').toUpperCase();
  const route = normalizeRoute(event.path || '/');
  const headers = event.headers || {};

  if (method === 'OPTIONS') {
    return { statusCode: 204, body: '' };
  }

  // Public integration capabilities check (no secrets exposed)
  if (method === 'GET' && route === '/integrations/status') {
    const passcodeConfigured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    return json(200, {
      ok: true,
      status: {
        googleSheetsConfigured: Boolean(
          getSafeAppsScriptUrl() && (process.env.GOOGLE_APPS_SCRIPT_SECRET || '').trim()
        ),
        cloudinaryConfigured: Boolean(
          (process.env.CLOUDINARY_CLOUD_NAME || '').trim() &&
            (process.env.CLOUDINARY_API_KEY || '').trim() &&
            (process.env.CLOUDINARY_API_SECRET || '').trim()
        ),
        adminPasscodeConfigured: passcodeConfigured,
      },
    });
  }

  if (method === 'GET' && route === '/auth/me') {
    const session = extractSession(headers);
    if (!session) return json(200, { ok: true, authenticated: false });
    return json(200, {
      ok: true,
      authenticated: true,
      username: session.username,
      email: session.username,
    });
  }

  if (method === 'POST' && route === '/auth/claim') {
    return json(503, {
      ok: false,
      error: 'Configura ADMIN_USER y ADMIN_PASSCODE en las variables de entorno de Netlify.',
    });
  }

  if (method === 'POST' && route === '/auth/login') {
    const envUser = (process.env.ADMIN_USER || '').trim();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (!envPasscode) {
      return json(503, {
        ok: false,
        error: 'ADMIN_PASSCODE no está configurado en Netlify.',
      });
    }

    const body = parseJsonBody(event);
    const username =
      typeof body.username === 'string'
        ? body.username.trim()
        : typeof body.email === 'string'
          ? body.email.trim()
          : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return json(400, { ok: false, error: 'Ingresa tu usuario y contraseña.' });
    }

    const passOk = safeStringEqual(password, envPasscode);
    const userOk = envUser ? safeStringEqual(username, envUser) : true;
    if (!passOk || !userOk) {
      return json(401, { ok: false, error: 'Usuario o contraseña incorrectos.' });
    }

    const token = createSessionToken(username);
    if (!token) {
      return json(503, { ok: false, error: 'No se pudo inicializar la firma de sesión.' });
    }

    return json(
      200,
      { ok: true, token, username, email: username },
      { 'Set-Cookie': buildSessionCookie(headers, token) }
    );
  }

  if (method === 'POST' && route === '/auth/logout') {
    return json(200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
  }

  // Public write-only endpoint so storefront can save the customer's first WhatsApp message
  if (method === 'POST' && route === '/public/inquiries') {
    const clientIp =
      getHeader(headers, 'x-nf-client-connection-ip') ||
      getHeader(headers, 'x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const now = Date.now();
    const entry = inquiryRateMap.get(clientIp);
    if (!entry || entry.resetAt < now) {
      inquiryRateMap.set(clientIp, { count: 1, resetAt: now + 60_000 });
    } else if (entry.count >= 12) {
      return json(429, {
        ok: false,
        error: 'Demasiadas consultas seguidas. Intenta en un minuto.',
      });
    } else {
      entry.count += 1;
    }

    const body = parseJsonBody(event);
    const cleanStr = (v: unknown, max: number) =>
      typeof v === 'string' ? v.trim().slice(0, max) : '';

    const productName = cleanStr(body.productName, 160);
    const message = cleanStr(body.message, 1000);
    if (!productName || !message) {
      return json(400, { ok: false, error: 'Producto y mensaje son obligatorios.' });
    }

    const qtyRaw = Number(body.quantity);
    const quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.min(999, Math.floor(qtyRaw)) : 1;

    const inquiry = {
      id: `inq_${crypto.randomUUID().slice(0, 8)}`,
      productId: cleanStr(body.productId, 80),
      productName,
      customerId: '',
      customerName: cleanStr(body.customerName, 120) || 'Visitante web',
      phone: cleanStr(body.phone, 40),
      color: cleanStr(body.color, 60) || 'Único',
      size: cleanStr(body.size, 30) || 'Única',
      quantity,
      source: 'WhatsApp',
      status: 'received',
      message,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = await callAppsScript({ action: 'create_public_inquiry', inquiry });
    return json(result.status, result.body);
  }

  // Protected admin routes below
  const session = extractSession(headers);
  if (!session) {
    return json(401, {
      ok: false,
      error: 'Sesión administrativa requerida. Inicia sesión para continuar.',
    });
  }

  if (method === 'POST' && route === '/cloudinary/sign') {
    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

    if (!cloudName || !apiKey || !apiSecret) {
      return json(503, {
        ok: false,
        configured: false,
        error: 'Cloudinary no está configurado en variables de entorno de Netlify.',
      });
    }

    const body = parseJsonBody(event);
    const rawFolder = typeof body.folder === 'string' ? body.folder : 'dogek_cms';
    const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 64) || 'dogek_cms';
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    return json(200, {
      ok: true,
      configured: true,
      cloudName,
      apiKey,
      folder,
      timestamp,
      signature,
    });
  }

  if (method === 'POST' && route === '/sheets/ping') {
    const result = await callAppsScript({ action: 'ping' });
    return json(result.status, result.body);
  }

  if (method === 'POST' && route === '/sheets/snapshot') {
    const result = await callAppsScript({ action: 'get_snapshot' });
    return json(result.status, result.body);
  }

  if (method === 'POST' && route === '/sheets/sync') {
    const body = parseJsonBody(event);
    const action = typeof body.action === 'string' ? body.action : '';
    if (!ALLOWED_SYNC_ACTIONS.has(action)) {
      return json(400, { ok: false, error: 'Acción de sincronización no permitida.' });
    }
    const { secret: _ignoredSecret, ...safeBody } = body;
    const result = await callAppsScript({ ...safeBody, action });
    return json(result.status, result.body);
  }

  return json(404, { ok: false, error: 'Ruta de API no encontrada.' });
}
