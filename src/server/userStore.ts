import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.resolve(DATA_DIR, 'biznespilot-store.json');

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

export type SocialOAuthProvider = 'meta' | 'tiktok' | 'google_business';

export interface StoredMetaPage {
  id: string;
  name: string;
  accessToken: string;
  igUserId?: string;
  igUsername?: string;
}

export interface StoredGoogleLocation {
  name: string;
  title: string;
}

export interface StoredSocialConnection {
  provider: SocialOAuthProvider;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  connectedAt: string;
  accountLabel: string;
  // Meta-specific
  pages?: StoredMetaPage[];
  activePageId?: string;
  // Google Business Profile-specific
  locations?: StoredGoogleLocation[];
  activeLocationName?: string;
  // TikTok-specific
  openId?: string;
}

export interface ServerDataStore {
  version: 1;
  users: StoredUser[];
  sessions: StoredSession[];
  workspacesByUser: Record<string, unknown>;
  socialConnectionsByUser: Record<string, Partial<Record<SocialOAuthProvider, StoredSocialConnection>>>;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const FOUNDER_LIMIT = 20;

function ensureSafeStorePath(): string {
  const resolvedBase = path.resolve(DATA_DIR);
  const resolvedTarget = path.resolve(STORE_PATH);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid store path');
  }
  if (!fs.existsSync(resolvedBase)) {
    fs.mkdirSync(resolvedBase, { recursive: true, mode: 0o700 });
  }
  return resolvedTarget;
}

function emptyStore(): ServerDataStore {
  return {
    version: 1,
    users: [],
    sessions: [],
    workspacesByUser: {},
    socialConnectionsByUser: {},
  };
}

let cachedStore: ServerDataStore | null = null;

function loadDb(): ServerDataStore {
  if (cachedStore) return cachedStore;
  const target = ensureSafeStorePath();
  if (!fs.existsSync(target)) {
    cachedStore = emptyStore();
    return cachedStore;
  }
  try {
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDataStore>;
    cachedStore = {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      workspacesByUser:
        parsed.workspacesByUser && typeof parsed.workspacesByUser === 'object'
          ? (parsed.workspacesByUser as Record<string, unknown>)
          : {},
      socialConnectionsByUser:
        parsed.socialConnectionsByUser && typeof parsed.socialConnectionsByUser === 'object'
          ? (parsed.socialConnectionsByUser as ServerDataStore['socialConnectionsByUser'])
          : {},
    };
  } catch (err) {
    console.error('Failed to read server store, starting clean:', err instanceof Error ? err.message : err);
    cachedStore = emptyStore();
  }
  return cachedStore;
}

function saveDb(db: ServerDataStore): void {
  const target = ensureSafeStorePath();
  const tmpPath = path.resolve(DATA_DIR, `.biznespilot-store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(path.resolve(DATA_DIR) + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(db), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, target);
  cachedStore = db;
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function cleanupExpiredSessions(): void {
  const db = loadDb();
  const now = Date.now();
  const before = db.sessions.length;
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  if (db.sessions.length !== before) {
    saveDb(db);
  }
}

export function registerAccount(params: {
  name: string;
  email: string;
  password: string;
}): { user: Omit<StoredUser, 'passwordSalt' | 'passwordHash'>; token: string } {
  const db = loadDb();
  const normalizedEmail = sanitizeEmail(params.email);

  if (db.users.some((u) => u.email === normalizedEmail)) {
    throw new Error('EMAIL_EXISTS');
  }

  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(params.password);
  const newUser: StoredUser = {
    id: `usr_${crypto.randomBytes(10).toString('hex')}`,
    name: params.name.trim(),
    email: normalizedEmail,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    lastLoginAt: now,
  };

  db.users.push(newUser);
  const rawToken = crypto.randomBytes(32).toString('hex');
  const nowMs = Date.now();
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    userId: newUser.id,
    createdAt: nowMs,
    expiresAt: nowMs + SESSION_TTL_MS,
  });

  saveDb(db);
  const { passwordSalt: _s, passwordHash: _h, ...publicUser } = newUser;
  return { user: publicUser, token: rawToken };
}

export function loginAccount(params: {
  email: string;
  password: string;
}): { user: Omit<StoredUser, 'passwordSalt' | 'passwordHash'>; token: string } {
  const db = loadDb();
  const normalizedEmail = sanitizeEmail(params.email);
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(params.password, user.passwordSalt, user.passwordHash)) {
    throw new Error('INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date().toISOString();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const nowMs = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > nowMs);
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    userId: user.id,
    createdAt: nowMs,
    expiresAt: nowMs + SESSION_TTL_MS,
  });

  saveDb(db);
  const { passwordSalt: _s, passwordHash: _h, ...publicUser } = user;
  return { user: publicUser, token: rawToken };
}

export function getUserBySessionToken(
  rawToken: string | null
): Omit<StoredUser, 'passwordSalt' | 'passwordHash'> | null {
  if (!rawToken) return null;
  const db = loadDb();
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (session.expiresAt <= now) {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveDb(db);
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  const { passwordSalt: _s, passwordHash: _h, ...publicUser } = user;
  return publicUser;
}

export function revokeSessionToken(rawToken: string | null): void {
  if (!rawToken) return;
  const db = loadDb();
  const tokenHash = hashToken(rawToken);
  const before = db.sessions.length;
  db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  if (db.sessions.length !== before) {
    saveDb(db);
  }
}

export function getUserWorkspace(userId: string): unknown | null {
  const db = loadDb();
  return Object.prototype.hasOwnProperty.call(db.workspacesByUser, userId)
    ? db.workspacesByUser[userId]
    : null;
}

export function saveUserWorkspace(userId: string, workspaceData: unknown): void {
  const db = loadDb();
  db.workspacesByUser[userId] = workspaceData;
  saveDb(db);
}

export function getPublicStats(): { founderSlotsRemaining: number; totalUsers: number } {
  const db = loadDb();
  let companyCount = 0;
  for (const data of Object.values(db.workspacesByUser)) {
    if (data && typeof data === 'object' && Array.isArray((data as { companies?: unknown[] }).companies)) {
      companyCount += (data as { companies: unknown[] }).companies.length;
    }
  }
  return {
    founderSlotsRemaining: Math.max(0, FOUNDER_LIMIT - companyCount),
    totalUsers: db.users.length,
  };
}

export function saveUserSocialConnection(
  userId: string,
  connection: StoredSocialConnection
): void {
  const db = loadDb();
  if (!db.socialConnectionsByUser[userId]) {
    db.socialConnectionsByUser[userId] = {};
  }
  db.socialConnectionsByUser[userId]![connection.provider] = connection;
  saveDb(db);
}

export function getUserSocialConnection(
  userId: string,
  provider: SocialOAuthProvider
): StoredSocialConnection | null {
  const db = loadDb();
  return db.socialConnectionsByUser[userId]?.[provider] ?? null;
}

export function getUserAllSocialConnections(
  userId: string
): Partial<Record<SocialOAuthProvider, StoredSocialConnection>> {
  const db = loadDb();
  return db.socialConnectionsByUser[userId] ?? {};
}

export function deleteUserSocialConnection(
  userId: string,
  provider: SocialOAuthProvider
): void {
  const db = loadDb();
  const bucket = db.socialConnectionsByUser[userId];
  if (!bucket || !bucket[provider]) return;
  delete bucket[provider];
  saveDb(db);
}

export function updateUserMetaActivePage(userId: string, pageId: string): boolean {
  const db = loadDb();
  const conn = db.socialConnectionsByUser[userId]?.meta;
  if (!conn || !Array.isArray(conn.pages)) return false;
  const page = conn.pages.find((p) => p.id === pageId);
  if (!page) return false;
  conn.activePageId = page.id;
  conn.accountLabel = page.name;
  saveDb(db);
  return true;
}

export function updateUserGoogleActiveLocation(userId: string, locationName: string): boolean {
  const db = loadDb();
  const conn = db.socialConnectionsByUser[userId]?.google_business;
  if (!conn || !Array.isArray(conn.locations)) return false;
  const loc = conn.locations.find((l) => l.name === locationName);
  if (!loc) return false;
  conn.activeLocationName = loc.name;
  conn.accountLabel = loc.title;
  saveDb(db);
  return true;
}

