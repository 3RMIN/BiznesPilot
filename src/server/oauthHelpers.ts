import crypto from 'node:crypto';
import type { SocialOAuthProvider } from './userStore.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

interface PendingOAuthState {
  nonceHash: string;
  userId: string;
  provider: SocialOAuthProvider;
  codeVerifier?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __bpOAuthPendingStates?: Map<string, PendingOAuthState>;
};

const pendingStates = (globalStore.__bpOAuthPendingStates ??= new Map());

export const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';

export function getAppUrl(): string {
  const raw = process.env['APP_URL']?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  fallbackHost?: string | undefined
): boolean {
  if (!originHeader) return false;
  try {
    const parsedOrigin = new URL(originHeader).origin;
    if (process.env['APP_URL']?.trim() && parsedOrigin === getExpectedOrigin()) {
      return true;
    }
    if (fallbackHost) {
      const cleanHost = fallbackHost.split(',')[0].trim();
      return new URL(originHeader).host === cleanHost;
    }
    return false;
  } catch {
    return false;
  }
}

export function getOAuthRedirectUri(provider: 'meta' | 'tiktok' | 'google'): string {
  return `${getAppUrl()}/auth/callback/${provider}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(params: {
  userId: string;
  provider: SocialOAuthProvider;
  codeVerifier?: string;
}): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    userId: params.userId,
    provider: params.provider,
    codeVerifier: params.codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  expectedProvider: SocialOAuthProvider
): PendingOAuthState | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  if (entry.provider !== expectedProvider) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;
  return entry;
}

export function renderOAuthCallbackHtml(
  success: boolean,
  providerLabel: string,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider: providerLabel }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider: providerLabel,
        error: errorMessage || 'Nie udało się połączyć konta.',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const escapedLabel = providerLabel.replace(/[<>&"']/g, '');
  const statusText = success
    ? `Połączono konto ${escapedLabel}. To okno zamknie się automatycznie.`
    : `Nie udało się połączyć konta ${escapedLabel}. Możesz zamknąć to okno i spróbować ponownie.`;

  return `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Połączenie konta — BiznesPilot AI</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #F6F7F8; color: #17181C; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
      .box { background: #fff; border: 1px solid #E4E6EA; border-radius: 12px; padding: 24px 28px; max-width: 420px; text-align: center; }
      p { font-size: 14px; line-height: 1.5; margin: 0; color: #4A4F5A; }
      strong { display: block; font-size: 16px; color: #17181C; margin-bottom: 8px; }
    </style>
  </head>
  <body>
    <div class="box">
      <strong>${success ? 'Połączenie aktywne' : 'Błąd połączenia'}</strong>
      <p>${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}
