import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import {
  cleanPublishText,
  getAiStatus,
  runAgentChat,
  runContentGeneration,
  runSocialCreativeGenerator,
  runWeeklySocialPlanGenerator,
} from './src/server/aiProvider.ts';
import {
  cleanupExpiredSessions,
  getPublicStats,
  getUserBySessionToken,
  getUserSocialConnection,
  getUserWorkspace,
  loginAccount,
  registerAccount,
  revokeSessionToken,
  saveUserWorkspace,
} from './src/server/userStore.ts';
import {
  getUserActiveMetaPage,
  isOAuthProviderConfigured,
  refreshGoogleAccessTokenIfNeeded,
  registerSocialOAuthRoutes,
  storeTempMediaFromDataUrl,
} from './src/server/socialOAuth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.use(express.json({ limit: '3mb' }));
app.use(express.urlencoded({ extended: false, limit: '256kb' }));

// Basic security headers compatible with AI Studio iframe
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --- Server-side admin auth (scrypt + in-memory Bearer token, never hardcoded) ---
interface ScryptRecord {
  salt: string;
  hash: string;
}

let claimedAdminPassword: ScryptRecord | null = null;
const activeAdminTokens = new Map<string, number>();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 4; // 4h

function hashPassword(password: string): ScryptRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordAgainstRecord(password: string, record: ScryptRecord): boolean {
  const derived = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function verifyEnvPasscode(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envPass) return false;
  const a = Buffer.from(password, 'utf8');
  const b = Buffer.from(envPass, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeAdminTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

function extractBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const exp = activeAdminTokens.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    activeAdminTokens.delete(token);
    return false;
  }
  return true;
}

function requireAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = extractBearerToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ error: 'Wymagane uwierzytelnienie administratora.' });
    return;
  }
  next();
}

// --- Validation Schemas ---
const agentIdSchema = z.enum([
  'manager',
  'marketing',
  'sales',
  'social',
  'support',
  'crm',
  'analytics',
  'google',
  'ecommerce',
  'strategy',
]);

const companyContextSchema = z.object({
  name: z.string().min(1).max(160),
  industryName: z.string().min(1).max(120),
  industryFocus: z.string().max(500).default(''),
  activityScope: z.string().max(1000).default(''),
  targetAudience: z.string().max(600).default(''),
  cityOrRegion: z.string().max(160).default('Polska'),
  toneOfVoice: z.string().max(60).default('profesjonalny'),
  metricsSummary: z.string().max(1500).default('Brak zapisanych danych.'),
});

const chatRequestSchema = z.object({
  agentId: agentIdSchema,
  message: z.string().min(1).max(3000),
  companyContext: companyContextSchema,
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2500),
      })
    )
    .max(20)
    .default([]),
  rememberContext: z.boolean().default(true),
});

const generateRequestSchema = z.object({
  agentId: agentIdSchema,
  taskType: z.enum([
    'marketing_copy',
    'social_post',
    'sales_offer',
    'support_reply',
    'analytics_report',
    'google_response',
    'ecommerce_description',
  ]),
  brief: z.string().min(3).max(3000),
  postStyle: z.enum(['aida', 'pas', 'poradnik', 'storytelling', 'realizacja', 'promocja']).optional(),
  postLength: z.enum(['krotki', 'sredni', 'dlugi']).optional(),
  companyContext: companyContextSchema,
});

const socialCreativeSchema = z.object({
  title: z.string().max(200).default(''),
  content: z.string().min(1).max(3000),
  platform: z.string().max(60).default('facebook'),
  companyContext: companyContextSchema,
});

const adminPasswordSchema = z.object({
  password: z.string().min(8).max(128),
});

// --- Simple per-IP rate limit for AI & Admin routes ---
const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [token, exp] of activeAdminTokens.entries()) {
    if (now > exp) activeAdminTokens.delete(token);
  }
  for (const [key, entry] of rateMap.entries()) {
    if (now > entry.resetAt) rateMap.delete(key);
  }
  cleanupExpiredSessions();
}, 5 * 60_000);
cleanupInterval.unref();

// --- User Session Cookie & CSRF helpers ---
const SESSION_COOKIE_NAME = 'bp_session';
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

function parseCookieValue(req: express.Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function getSessionToken(req: express.Request): { token: string | null; viaCookie: boolean } {
  const bearer = extractBearerToken(req);
  if (bearer) return { token: bearer, viaCookie: false };
  const cookieToken = parseCookieValue(req, SESSION_COOKIE_NAME);
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

function setSessionCookie(res: express.Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${SESSION_MAX_AGE_SEC}`
  );
}

function clearSessionCookie(res: express.Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}

function verifyCsrfIfCookie(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'BiznesPilot') return true;
  const origin = req.headers.origin;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (!origin || !hostHeader) return false;
  try {
    return new URL(origin).host === hostHeader;
  } catch {
    return false;
  }
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Podaj imię i nazwisko (min. 2 znaki).').max(120),
  email: z.string().trim().email('Podaj poprawny adres e-mail.').max(190),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Podaj poprawny adres e-mail.').max(190),
  password: z.string().min(1, 'Podaj hasło.').max(128),
});

const workspaceSaveSchema = z.object({
  version: z.number().int().optional(),
  activeCompanyId: z.string().nullable(),
  companies: z.array(z.record(z.string(), z.unknown())).max(25),
  workspaces: z.record(z.string(), z.record(z.string(), z.unknown())),
  settings: z
    .object({
      founderLimit: z.number().int().positive().max(1000).optional(),
      founderPricePln: z.number().nonnegative().max(100000).optional(),
      standardPricePln: z.number().nonnegative().max(100000).optional(),
      globalAiEmergencyStop: z.boolean().optional(),
      defaultAiMonthlyLimit: z.number().int().positive().max(1000000).optional(),
      activeProviderId: z.string().max(80).optional(),
    })
    .optional(),
});

// --- Public API Routes ---
app.get('/api/health', (_req, res) => {
  const aiStatus = getAiStatus();
  res.json({
    ok: true,
    service: 'BiznesPilot AI',
    aiConfigured: aiStatus.geminiConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/public/stats', (_req, res) => {
  const stats = getPublicStats();
  res.json({ founderSlotsRemaining: stats.founderSlotsRemaining });
});

// --- User Authentication & Multi-Device Workspace Sync Routes ---
app.post('/api/auth/register', (req, res) => {
  const ipKey = `auth-reg:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 15, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób rejestracji. Odczekaj minutę.' });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane rejestracji.' });
    return;
  }

  try {
    const { user, token } = registerAccount(parsed.data);
    setSessionCookie(res, token);
    res.status(201).json({ ok: true, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje. Zaloguj się.' });
      return;
    }
    console.error('Register error:', msg);
    res.status(500).json({ error: 'Nie udało się utworzyć konta. Spróbuj ponownie.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const ipKey = `auth-login:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 20, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób logowania. Odczekaj minutę.' });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane logowania.' });
    return;
  }

  try {
    const { user, token } = loginAccount(parsed.data);
    setSessionCookie(res, token);
    res.json({ ok: true, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'INVALID_CREDENTIALS') {
      res.status(401).json({ error: 'Nieprawidłowy adres e-mail lub hasło.' });
      return;
    }
    console.error('Login error:', msg);
    res.status(500).json({ error: 'Nie udało się zalogować. Spróbuj ponownie.' });
  }
});

app.get('/api/auth/me', (req, res) => {
  const { token } = getSessionToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user });
});

app.post('/api/auth/logout', (req, res) => {
  const { token, viaCookie } = getSessionToken(req);
  if (viaCookie && !verifyCsrfIfCookie(req)) {
    res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
    return;
  }
  revokeSessionToken(token);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/workspace', (req, res) => {
  const { token } = getSessionToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Wymagane zalogowanie.' });
    return;
  }
  const workspace = getUserWorkspace(user.id);
  res.json({ ok: true, store: workspace });
});

app.put('/api/workspace', (req, res) => {
  const { token, viaCookie } = getSessionToken(req);
  if (viaCookie && !verifyCsrfIfCookie(req)) {
    res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Wymagane zalogowanie.' });
    return;
  }
  const parsed = workspaceSaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowa struktura danych firmy.' });
    return;
  }
  saveUserWorkspace(user.id, parsed.data);
  res.json({ ok: true, savedAt: new Date().toISOString() });
});

app.get('/api/ai/status', (_req, res) => {
  res.json(getAiStatus());
});

app.post('/api/ai/chat', async (req, res) => {
  const ipKey = `chat:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 30, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele zapytań w krótkim czasie. Odczekaj minutę.' });
    return;
  }

  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane zapytania do agenta AI.' });
    return;
  }

  try {
    const result = await runAgentChat(parsed.data);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'AI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'Moduł AI nie jest obecnie skonfigurowany po stronie serwera. Pozostałe funkcje platformy działają normalnie.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Przekroczono limit zapytań dostawcy AI. Spróbuj ponownie za chwilę lub sprawdź plan klucza w ustawieniach.',
        code: 'RATE_LIMIT',
      });
      return;
    }
    if (message.includes('403') || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      res.status(502).json({
        error: 'Błąd autoryzacji dostawcy AI. Sprawdź klucz w panelu Settings > Secrets.',
        code: 'AUTH_ERROR',
      });
      return;
    }
    console.error('AI chat error:', message);
    res.status(502).json({
      error: 'Nie udało się uzyskać odpowiedzi od agenta AI. Podstawowe moduły platformy pozostają w pełni sprawne.',
      code: 'AI_UPSTREAM_ERROR',
    });
  }
});

app.post('/api/ai/generate', async (req, res) => {
  const ipKey = `gen:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 25, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele żądań generowania. Odczekaj chwilę.' });
    return;
  }

  const parsed = generateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane formularza generowania.' });
    return;
  }

  try {
    const result = await runContentGeneration(parsed.data);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'AI_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'Generator AI nie jest obecnie dostępny po stronie serwera. Możesz ręcznie przygotować i zapisać treść.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }
    if (/429|rate limit|too_many_requests/i.test(message)) {
      res.status(429).json({
        error:
          'Wyczerpano dzienny darmowy limit zapytań AI (20/dzień). Grafiki do postów działają bez limitu, a tekst posta możesz teraz wpisać ręcznie lub spróbować po resecie limitu.',
        code: 'AI_RATE_LIMITED',
      });
      return;
    }
    console.error('AI generate error:', message);
    res.status(502).json({
      error: 'Nie udało się wygenerować treści. Spróbuj ponownie lub wpisz treść ręcznie.',
      code: 'AI_UPSTREAM_ERROR',
    });
  }
});

app.post('/api/ai/social-creative', async (req, res) => {
  const ipKey = `creative:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 25, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele żądań generowania grafiki. Odczekaj chwilę.' });
    return;
  }

  const parsed = socialCreativeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Wpisz treść lub temat posta przed wygenerowaniem grafiki.' });
    return;
  }

  try {
    const brief = await runSocialCreativeGenerator(parsed.data);
    res.json({ ok: true, brief });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'AI_NOT_CONFIGURED') {
      res.status(503).json({ error: 'Moduł AI nie jest skonfigurowany po stronie serwera.' });
      return;
    }
    console.error('AI social creative error:', message);
    res.status(502).json({ error: 'Nie udało się dopasować projektu grafiki. Spróbuj ponownie.' });
  }
});

app.post('/api/ai/social-plan', async (req, res) => {
  const ipKey = `plan:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 10, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób generowania planu. Odczekaj minutę.' });
    return;
  }
  const parsed = z.object({ companyContext: companyContextSchema }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Brak danych firmy do wygenerowania planu postów.' });
    return;
  }
  try {
    const result = await runWeeklySocialPlanGenerator(parsed.data);
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('Weekly plan error:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: 'Nie udało się przygotować planu postów.' });
  }
});

// --- Admin Authentication Routes ---
app.get('/api/admin/status', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const token = extractBearerToken(req);
  res.json({
    envConfigured,
    claimed: Boolean(claimedAdminPassword),
    authenticated: isTokenValid(token),
  });
});

app.post('/api/admin/bootstrap', (req, res) => {
  if (process.env.ADMIN_PASSCODE?.trim()) {
    res.status(409).json({ error: 'Hasło administratora jest już ustawione w konfiguracji serwera.' });
    return;
  }
  if (claimedAdminPassword) {
    res.status(409).json({ error: 'Hasło administratora zostało już utworzone.' });
    return;
  }
  const parsed = adminPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Hasło administratora musi mieć od 8 do 128 znaków.' });
    return;
  }
  claimedAdminPassword = hashPassword(parsed.data.password);
  const token = issueAdminToken();
  res.json({ ok: true, token });
});

app.post('/api/admin/login', (req, res) => {
  const ipKey = `admin-login:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 10, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób logowania. Odczekaj minutę.' });
    return;
  }

  const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Podaj hasło administratora.' });
    return;
  }

  const envSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const ok = envSet
    ? verifyEnvPasscode(parsed.data.password)
    : claimedAdminPassword
      ? verifyPasswordAgainstRecord(parsed.data.password, claimedAdminPassword)
      : false;

  if (!ok) {
    res.status(401).json({ error: 'Nieprawidłowe hasło administratora.' });
    return;
  }

  const token = issueAdminToken();
  res.json({ ok: true, token });
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) activeAdminTokens.delete(token);
  res.json({ ok: true });
});

app.get('/api/admin/verify', requireAdminAuth, (_req, res) => {
  res.json({ ok: true, aiStatus: getAiStatus(), serverTime: new Date().toISOString() });
});

// --- Payment Gateway Routes (HotPay — server-side secret & SHA-256 verification) ---
const hotpayPrepareSchema = z.object({
  companyId: z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  companyName: z.string().min(1).max(160),
  ownerEmail: z.string().email().max(190),
  planTier: z.enum(['founder', 'standard']),
});

function isHotPayConfigured(): boolean {
  return Boolean(
    process.env.HOTPAY_SECRET?.trim() &&
      process.env.HOTPAY_NOTIFICATION_PASSWORD?.trim()
  );
}

app.get('/api/payments/status', (_req, res) => {
  res.json({
    hotpayConfigured: isHotPayConfigured(),
    sharedAiKeyConfigured: getAiStatus().geminiConfigured,
  });
});

app.post('/api/payments/hotpay/prepare', (req, res) => {
  if (!isHotPayConfigured()) {
    res.status(503).json({
      error:
        'Bramka HotPay nie jest jeszcze skonfigurowana po stronie serwera. Dodaj HOTPAY_SECRET i HOTPAY_NOTIFICATION_PASSWORD w Settings > Secrets (lub w pliku .env na ServerProject).',
      code: 'HOTPAY_NOT_CONFIGURED',
    });
    return;
  }

  const parsed = hotpayPrepareSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane do przygotowania płatności HotPay.' });
    return;
  }

  // Price is derived strictly on the server (never trust client-sent amounts)
  const amount = parsed.data.planTier === 'founder' ? '49.99' : '129.99';
  const orderId = `BP-${parsed.data.companyId.slice(0, 16)}-${Date.now()}`;
  const appUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;

  res.json({
    endpoint: 'https://platnosc.hotpay.pl/',
    fields: {
      SEKRET: process.env.HOTPAY_SECRET!.trim(),
      KWOTA: amount,
      NAZWA_USLUGI: `BiznesPilot AI (${parsed.data.planTier === 'founder' ? 'Plan Zalozycielski' : 'Plan Standardowy'})`,
      ADRES_WWW: `${appUrl}/?platnosc=powrot`,
      ID_ZAMOWIENIA: orderId,
      EMAIL: parsed.data.ownerEmail,
      DANE_OSOBOWE: parsed.data.companyName,
    },
    orderId,
    amountPln: amount,
    notificationUrl: `${appUrl}/api/payments/hotpay/webhook`,
  });
});

// HotPay server-to-server notification webhook (SHA-256)
// Formula: HASLO_Z_USTAWIEN;KWOTA;ID_PLATNOSCI;ID_ZAMOWIENIA;STATUS;SEKRET
app.post('/api/payments/hotpay/webhook', (req, res) => {
  const notificationPassword = process.env.HOTPAY_NOTIFICATION_PASSWORD?.trim();
  const expectedSecret = process.env.HOTPAY_SECRET?.trim();
  if (!notificationPassword || !expectedSecret) {
    res.status(503).send('HotPay not configured');
    return;
  }

  const body = req.body as Record<string, unknown>;
  const kwota = String(body.KWOTA ?? '');
  const idPlatnosci = String(body.ID_PLATNOSCI ?? '');
  const idZamowienia = String(body.ID_ZAMOWIENIA ?? '');
  const status = String(body.STATUS ?? '');
  const sekret = String(body.SEKRET ?? '');
  const receivedHash = String(body.HASH ?? '');

  if (!kwota || !idPlatnosci || !idZamowienia || !status || !sekret || !receivedHash) {
    res.status(400).send('Missing required HotPay fields');
    return;
  }

  const secA = Buffer.from(sekret, 'utf8');
  const secB = Buffer.from(expectedSecret, 'utf8');
  if (secA.length !== secB.length || !crypto.timingSafeEqual(secA, secB)) {
    res.status(403).send('Invalid HotPay service secret');
    return;
  }

  const stringToHash = `${notificationPassword};${kwota};${idPlatnosci};${idZamowienia};${status};${sekret}`;
  const calculatedHash = crypto.createHash('sha256').update(stringToHash, 'utf8').digest('hex');

  const a = Buffer.from(calculatedHash.toLowerCase(), 'utf8');
  const b = Buffer.from(receivedHash.toLowerCase(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(400).send('Invalid HotPay HASH signature');
    return;
  }

  // Verified notification: in production Laravel/MySQL persist order & activate tenant subscription here
  console.log(`HotPay webhook verified: order=${idZamowienia} status=${status} amount=${kwota}`);
  res.status(200).send('OK');
});

// --- Social Media & Google Business Profile API Integration Routes ---
const httpsOptionalUrl = z
  .string()
  .trim()
  .max(600)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Link musi zaczynać się od https://' }
  )
  .optional()
  .default('');

const metaPublishSchema = z.object({
  platform: z.enum(['facebook', 'instagram']),
  message: z.string().trim().min(1).max(2200),
  imageUrl: httpsOptionalUrl,
  imageDataUrl: z
    .string()
    .max(2_500_000)
    .refine(
      (val) => !val || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val),
      { message: 'Nieprawidłowy format grafiki załącznika (PNG/JPEG/WebP).' }
    )
    .optional()
    .default(''),
});

const googlePublishSchema = z.object({
  summary: z.string().trim().min(1).max(1500),
  ctaUrl: httpsOptionalUrl,
  mediaUrl: httpsOptionalUrl,
});

function missingEnvVars(vars: string[]): string[] {
  return vars.filter((name) => !process.env[name]?.trim());
}

function getAuthenticatedUserId(req: express.Request): string | null {
  const { token } = getSessionToken(req);
  const user = getUserBySessionToken(token);
  return user?.id ?? null;
}

registerSocialOAuthRoutes(app, {
  getAuthenticatedUserId,
  parseCookieValue,
  checkRateLimit,
});

app.get('/api/integrations/status', (req, res) => {
  const userId = getAuthenticatedUserId(req);
  const userMetaPage = getUserActiveMetaPage(userId);
  const userGbp = userId ? getUserSocialConnection(userId, 'google_business') : null;
  const userTiktok = userId ? getUserSocialConnection(userId, 'tiktok') : null;

  const fbMissing = missingEnvVars(['META_PAGE_ACCESS_TOKEN', 'META_PAGE_ID']);
  const igMissing = missingEnvVars(['META_PAGE_ACCESS_TOKEN', 'META_IG_USER_ID']);
  const gbpMissing = missingEnvVars(['GOOGLE_GBP_ACCESS_TOKEN', 'GOOGLE_GBP_LOCATION_NAME']);

  const fbConfigured = Boolean(userMetaPage) || fbMissing.length === 0;
  const igConfigured = Boolean(userMetaPage?.igUserId) || igMissing.length === 0;
  const gbpConfigured = Boolean(userGbp?.activeLocationName) || gbpMissing.length === 0;
  const tiktokConfigured = Boolean(userTiktok);

  res.json({
    social: {
      facebook: {
        configured: fbConfigured,
        missingVars: fbConfigured ? [] : fbMissing,
        apiReady: isOAuthProviderConfigured('meta') || true,
        note: userMetaPage
          ? `Połączono Twoje konto: ${userMetaPage.name}`
          : 'Meta Graph API v21.0 — połącz własny fanpage lub użyj domyślnego konta serwera.',
      },
      instagram: {
        configured: igConfigured,
        missingVars: igConfigured ? [] : igMissing,
        apiReady: isOAuthProviderConfigured('meta') || true,
        note: userMetaPage?.igUserId
          ? `Połączono Twoje konto: ${userMetaPage.igUsername ? `@${userMetaPage.igUsername}` : userMetaPage.igUserId}`
          : 'Meta Graph API v21.0 — wymaga konta Business/Creator połączonego ze stroną na Facebooku.',
      },
      google_business: {
        configured: gbpConfigured,
        missingVars: gbpConfigured ? [] : gbpMissing,
        apiReady: isOAuthProviderConfigured('google') || true,
        note: userGbp?.activeLocationName
          ? `Połączono Twoją wizytówkę: ${userGbp.accountLabel}`
          : 'Google Business Profile API v4 — połącz własną wizytówkę Google lub dodaj token serwera.',
      },
      tiktok: {
        configured: tiktokConfigured,
        missingVars: tiktokConfigured ? [] : ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
        apiReady: isOAuthProviderConfigured('tiktok'),
        note: userTiktok
          ? `Połączono Twoje konto: ${userTiktok.accountLabel}`
          : 'TikTok Login Kit & Content Posting API v2 — połącz własny profil po zatwierdzeniu aplikacji.',
      },
      linkedin: {
        configured: false,
        missingVars: ['LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_ORG_URN'],
        apiReady: false,
        note: 'Wymaga uprawnień Community Management API w LinkedIn Developers.',
      },
      youtube: {
        configured: false,
        missingVars: ['YOUTUBE_OAUTH_TOKEN'],
        apiReady: false,
        note: 'Wymaga projektu Google Cloud i autoryzacji YouTube Data API v3.',
      },
      pinterest: {
        configured: false,
        missingVars: ['PINTEREST_ACCESS_TOKEN', 'PINTEREST_BOARD_ID'],
        apiReady: false,
        note: 'Wymaga kluczy aplikacji Pinterest API v5.',
      },
    },
    hotpayConfigured: isHotPayConfigured(),
    geminiConfigured: getAiStatus().geminiConfigured,
  });
});

app.post('/api/integrations/meta/test', async (req, res) => {
  const ipKey = `meta-test:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 20, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób testu. Odczekaj minutę.' });
    return;
  }

  const parsed = z.object({ platform: z.enum(['facebook', 'instagram']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowa platforma do testu.' });
    return;
  }

  const { platform } = parsed.data;
  const required =
    platform === 'facebook'
      ? ['META_PAGE_ACCESS_TOKEN', 'META_PAGE_ID']
      : ['META_PAGE_ACCESS_TOKEN', 'META_IG_USER_ID'];
  const missing = missingEnvVars(required);

  if (missing.length > 0) {
    res.status(503).json({
      error: `Brakuje zmiennych po stronie serwera: ${missing.join(', ')}. Dodaj je w Settings → Secrets i uruchom ponownie serwer.`,
      code: 'INTEGRATION_NOT_CONFIGURED',
      missingVars: missing,
    });
    return;
  }

  const accessToken = process.env.META_PAGE_ACCESS_TOKEN!.trim();
  const idVar = platform === 'facebook' ? process.env.META_PAGE_ID!.trim() : process.env.META_IG_USER_ID!.trim();

  if (!/^[a-zA-Z0-9._-]+$/.test(idVar)) {
    res.status(500).json({
      error: `Nieprawidłowy format ${platform === 'facebook' ? 'META_PAGE_ID' : 'META_IG_USER_ID'} (oczekiwano samych cyfr/identyfikatora).`,
    });
    return;
  }

  const fields = platform === 'facebook' ? 'id,name' : 'id,username';

  try {
    const apiRes = await fetch(`https://graph.facebook.com/v21.0/${idVar}?fields=${fields}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = (await apiRes.json().catch(() => ({}))) as {
      id?: string;
      name?: string;
      username?: string;
      error?: { message?: string };
    };

    if (!apiRes.ok) {
      let hint = '';
      if (platform === 'instagram') {
        const pageId = process.env.META_PAGE_ID?.trim();
        const extras: string[] = [];
        try {
          if (pageId && /^[a-zA-Z0-9._-]+$/.test(pageId)) {
            const pRes = await fetch(
              `https://graph.facebook.com/v21.0/${pageId}?fields=instagram_business_account{id,username}`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            const pData = (await pRes.json().catch(() => ({}))) as {
              instagram_business_account?: { id?: string; username?: string };
            };
            if (pData.instagram_business_account?.id) {
              const linked = pData.instagram_business_account;
              extras.push(
                `Wykryte konto IG połączone ze stroną: ID=${linked.id}${linked.username ? ` (@${linked.username})` : ''}`
              );
            } else {
              extras.push('Strona Facebook nie zwraca żadnego połączonego konta Instagram Business.');
            }
          }
          const permRes = await fetch('https://graph.facebook.com/v21.0/me/permissions', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          const permData = (await permRes.json().catch(() => ({}))) as {
            data?: { permission: string; status: string }[];
          };
          if (Array.isArray(permData.data)) {
            const granted = permData.data
              .filter((x) => x.status === 'granted')
              .map((x) => x.permission);
            extras.push(`Uprawnienia tokenu: ${granted.join(', ') || 'brak'}`);
          }
        } catch {
          // ignore secondary diagnostic errors
        }
        if (extras.length > 0) hint = ` | ${extras.join(' | ')}`;
      }

      res.status(502).json({
        error: data.error?.message
          ? `Meta Graph API odrzuciło test: ${data.error.message}${hint}`
          : `Błąd Meta Graph API (HTTP ${apiRes.status}).${hint}`,
      });
      return;
    }

    const label = platform === 'facebook' ? data.name || data.id : data.username ? `@${data.username}` : data.id;
    let grantedPermissions: string[] = [];
    let pageTokenResolved = false;

    try {
      const permRes = await fetch('https://graph.facebook.com/v21.0/me/permissions', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const permData = (await permRes.json().catch(() => ({}))) as {
        data?: { permission: string; status: string }[];
      };
      if (Array.isArray(permData.data)) {
        grantedPermissions = permData.data
          .filter((x) => x.status === 'granted')
          .map((x) => x.permission);
      }
      if (platform === 'facebook') {
        const pt = await resolveMetaPageAccessToken(idVar, accessToken);
        pageTokenResolved = pt.resolved;
      }
    } catch {
      // ignore diagnostic fetch failures
    }

    const requiredForPublish =
      platform === 'facebook'
        ? ['pages_read_engagement', 'pages_manage_posts']
        : ['instagram_basic', 'instagram_content_publish'];
    const missingPublishPermissions =
      grantedPermissions.length > 0
        ? requiredForPublish.filter((p) => !grantedPermissions.includes(p))
        : [];

    res.json({
      ok: true,
      platform,
      accountId: data.id || idVar,
      accountLabel: label || idVar,
      pageTokenResolved,
      missingPublishPermissions,
    });
  } catch (err) {
    console.error('Meta test error:', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Błąd połączenia z Meta Graph API.' });
  }
});

async function resolveMetaPageAccessToken(
  pageId: string,
  systemOrPageToken: string
): Promise<{ token: string; resolved: boolean }> {
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${pageId}?fields=access_token`, {
      headers: { Authorization: `Bearer ${systemOrPageToken}` },
    });
    const data = (await res.json().catch(() => ({}))) as { access_token?: string };
    if (res.ok && data.access_token) {
      return { token: data.access_token, resolved: true };
    }
  } catch {
    // Fallback to original token if Meta already expects it as a Page token
  }
  return { token: systemOrPageToken, resolved: false };
}

app.post('/api/integrations/meta/publish', async (req, res) => {
  const ipKey = `meta-pub:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 15, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób publikacji. Odczekaj minutę.' });
    return;
  }

  const parsed = metaPublishSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane publikacji Meta.',
    });
    return;
  }

  const { platform, message: rawMessage, imageUrl, imageDataUrl } = parsed.data;
  const message = cleanPublishText(rawMessage);
  if (!message) {
    res.status(400).json({ error: 'Treść posta jest pusta po oczyszczeniu formatowania.' });
    return;
  }

  const userId = getAuthenticatedUserId(req);
  const userMetaPage = getUserActiveMetaPage(userId);

  const required =
    platform === 'facebook'
      ? ['META_PAGE_ACCESS_TOKEN', 'META_PAGE_ID']
      : ['META_PAGE_ACCESS_TOKEN', 'META_IG_USER_ID'];
  const missing = missingEnvVars(required);

  const hasUserTarget =
    platform === 'facebook' ? Boolean(userMetaPage) : Boolean(userMetaPage?.igUserId);

  if (!hasUserTarget && missing.length > 0) {
    res.status(503).json({
      error: `Połącz swoje konto ${platform === 'facebook' ? 'Facebook' : 'Instagram'} w zakładce „Połączenia API” lub skonfiguruj zmienne serwera: ${missing.join(', ')}.`,
      code: 'INTEGRATION_NOT_CONFIGURED',
      missingVars: missing,
    });
    return;
  }

  const accessToken = hasUserTarget
    ? userMetaPage!.accessToken
    : process.env.META_PAGE_ACCESS_TOKEN!.trim();

  try {
    if (platform === 'facebook') {
      const pageId = hasUserTarget ? userMetaPage!.id : process.env.META_PAGE_ID!.trim();
      if (!/^[a-zA-Z0-9._-]+$/.test(pageId)) {
        res.status(500).json({ error: 'Nieprawidłowy format META_PAGE_ID.' });
        return;
      }

      const pageAccessToken = hasUserTarget
        ? userMetaPage!.accessToken
        : (await resolveMetaPageAccessToken(pageId, accessToken)).token;

      let apiRes: Response;
      if (imageDataUrl) {
        const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
        if (!match) {
          res.status(400).json({ error: 'Nieprawidłowy format obrazu.' });
          return;
        }
        const mime = match[1];
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const buffer = Buffer.from(match[2], 'base64');
        const formData = new FormData();
        formData.set('access_token', pageAccessToken);
        formData.set('caption', message);
        formData.set('source', new Blob([buffer], { type: mime }), `grafika.${ext}`);
        apiRes = await fetch(`https://graph.facebook.com/v21.0/${pageId}/photos`, {
          method: 'POST',
          body: formData,
        });
      } else {
        const endpoint = imageUrl
          ? `https://graph.facebook.com/v21.0/${pageId}/photos`
          : `https://graph.facebook.com/v21.0/${pageId}/feed`;

        const form = new URLSearchParams();
        form.set('access_token', pageAccessToken);
        if (imageUrl) {
          form.set('url', imageUrl);
          form.set('caption', message);
        } else {
          form.set('message', message);
        }

        apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
      }
      const data = (await apiRes.json().catch(() => ({}))) as {
        id?: string;
        post_id?: string;
        error?: { message?: string };
      };

      if (!apiRes.ok) {
        res.status(502).json({
          error: data.error?.message
            ? `Meta Graph API odrzuciło publikację: ${data.error.message}`
            : `Błąd Meta Graph API (HTTP ${apiRes.status}).`,
        });
        return;
      }

      res.json({
        ok: true,
        platform: 'facebook',
        externalId: data.post_id || data.id || '',
        accountLabel: hasUserTarget ? userMetaPage!.name : 'Konto domyślne',
      });
      return;
    }

    let resolvedIgImageUrl = imageUrl;
    if (!resolvedIgImageUrl && imageDataUrl) {
      resolvedIgImageUrl = storeTempMediaFromDataUrl(imageDataUrl) || '';
    }
    if (!resolvedIgImageUrl || !resolvedIgImageUrl.startsWith('https://')) {
      res.status(400).json({
        error:
          'Instagram Graph API wymaga publicznego adresu URL grafiki (https://...). Dołącz grafikę na publicznym hostingu lub wklej link HTTPS do obrazu.',
        code: 'IG_IMAGE_URL_REQUIRED',
      });
      return;
    }

    const igUserId = hasUserTarget ? userMetaPage!.igUserId! : process.env.META_IG_USER_ID!.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(igUserId)) {
      res.status(500).json({ error: 'Nieprawidłowy format META_IG_USER_ID.' });
      return;
    }

    const containerForm = new URLSearchParams({
      image_url: resolvedIgImageUrl,
      caption: message,
      access_token: accessToken,
    });
    const containerRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: containerForm.toString(),
    });
    const containerData = (await containerRes.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };

    if (!containerRes.ok || !containerData.id) {
      res.status(502).json({
        error: containerData.error?.message
          ? `Instagram API (etap przygotowania kontenera): ${containerData.error.message}`
          : `Błąd Instagram API (HTTP ${containerRes.status}).`,
      });
      return;
    }

    const publishForm = new URLSearchParams({
      creation_id: containerData.id,
      access_token: accessToken,
    });
    const publishRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: publishForm.toString(),
    });
    const publishData = (await publishRes.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };

    if (!publishRes.ok) {
      res.status(502).json({
        error: publishData.error?.message
          ? `Instagram API (etap publikacji): ${publishData.error.message}`
          : `Błąd publikacji na Instagramie (HTTP ${publishRes.status}).`,
      });
      return;
    }

    res.json({
      ok: true,
      platform: 'instagram',
      externalId: publishData.id || '',
      accountLabel: hasUserTarget
        ? userMetaPage!.igUsername
          ? `@${userMetaPage!.igUsername}`
          : igUserId
        : 'Konto domyślne',
    });
  } catch (err) {
    console.error('Meta publish error:', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Błąd połączenia z Meta Graph API. Spróbuj ponownie.' });
  }
});

app.post('/api/integrations/google/publish', async (req, res) => {
  const ipKey = `gbp-pub:${req.ip || 'local'}`;
  if (!checkRateLimit(ipKey, 15, 60_000)) {
    res.status(429).json({ error: 'Zbyt wiele prób publikacji. Odczekaj minutę.' });
    return;
  }

  const parsed = googlePublishSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane wpisu Google Business Profile.',
    });
    return;
  }

  const userId = getAuthenticatedUserId(req);
  const userGbp = userId ? getUserSocialConnection(userId, 'google_business') : null;
  const hasUserGbp = Boolean(userGbp?.activeLocationName);

  const missing = missingEnvVars(['GOOGLE_GBP_ACCESS_TOKEN', 'GOOGLE_GBP_LOCATION_NAME']);
  if (!hasUserGbp && missing.length > 0) {
    res.status(503).json({
      error: `Połącz swoją wizytówkę Google w zakładce „Połączenia API” lub skonfiguruj zmienne serwera: ${missing.join(', ')}.`,
      code: 'INTEGRATION_NOT_CONFIGURED',
      missingVars: missing,
    });
    return;
  }

  const locationName = hasUserGbp
    ? userGbp!.activeLocationName!
    : process.env.GOOGLE_GBP_LOCATION_NAME!.trim();
  if (!/^accounts\/[a-zA-Z0-9_-]+\/locations\/[a-zA-Z0-9_-]+$/.test(locationName)) {
    res.status(500).json({
      error:
        'Nieprawidłowy format identyfikatora wizytówki Google. Wymagany format: accounts/{id}/locations/{id}.',
    });
    return;
  }

  const accessToken =
    hasUserGbp && userId
      ? await refreshGoogleAccessTokenIfNeeded(userId, userGbp!)
      : process.env.GOOGLE_GBP_ACCESS_TOKEN!.trim();
  const body: Record<string, unknown> = {
    languageCode: 'pl-PL',
    summary: cleanPublishText(parsed.data.summary),
    topicType: 'STANDARD',
  };
  if (parsed.data.ctaUrl) {
    body.callToAction = {
      actionType: 'LEARN_MORE',
      url: parsed.data.ctaUrl,
    };
  }
  if (parsed.data.mediaUrl) {
    body.media = [
      {
        mediaFormat: 'PHOTO',
        sourceUrl: parsed.data.mediaUrl,
      },
    ];
  }

  try {
    const apiRes = await fetch(`https://mybusiness.googleapis.com/v4/${locationName}/localPosts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = (await apiRes.json().catch(() => ({}))) as {
      name?: string;
      error?: { message?: string };
    };

    if (!apiRes.ok) {
      res.status(502).json({
        error: data.error?.message
          ? `Google Business Profile API odrzuciło wpis: ${data.error.message}`
          : `Błąd Google Business Profile API (HTTP ${apiRes.status}).`,
      });
      return;
    }

    res.json({ ok: true, platform: 'google_business', externalId: data.name || '' });
  } catch (err) {
    console.error('GBP publish error:', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Błąd połączenia z Google Business Profile API.' });
  }
});

// --- Frontend Serving (Vite in dev, dist in prod) ---
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BiznesPilot AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
