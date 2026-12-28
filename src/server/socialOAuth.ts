import crypto from 'node:crypto';
import type express from 'express';
import { z } from 'zod';
import {
  OAUTH_STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  generatePkcePair,
  getAppUrl,
  getOAuthRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
} from './oauthHelpers.ts';
import {
  deleteUserSocialConnection,
  getUserAllSocialConnections,
  getUserSocialConnection,
  saveUserSocialConnection,
  updateUserGoogleActiveLocation,
  updateUserMetaActivePage,
  type SocialOAuthProvider,
  type StoredGoogleLocation,
  type StoredMetaPage,
  type StoredSocialConnection,
} from './userStore.ts';

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// Bounded temporary media cache for Instagram / TikTok HTTPS image URL publishing
interface TempMediaEntry {
  buffer: Buffer;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  expiresAt: number;
}

const TEMP_MEDIA_TTL_MS = 15 * 60 * 1000;
const MAX_TEMP_MEDIA = 80;
const globalMedia = globalThis as typeof globalThis & {
  __bpTempMedia?: Map<string, TempMediaEntry>;
};
const tempMediaStore = (globalMedia.__bpTempMedia ??= new Map());

function parseDataUrlImage(
  dataUrl: string
): { buffer: Buffer; mime: 'image/png' | 'image/jpeg' | 'image/webp'; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] as 'image/png' | 'image/jpeg' | 'image/webp';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2_500_000) return null;

  // Validate real magic bytes
  const isPng =
    mime === 'image/png' &&
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    mime === 'image/jpeg' &&
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isWebp =
    mime === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isPng && !isJpeg && !isWebp) return null;
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { buffer, mime, ext };
}

export function storeTempMediaFromDataUrl(dataUrl: string): string | null {
  const parsed = parseDataUrlImage(dataUrl);
  if (!parsed) return null;

  const now = Date.now();
  for (const [k, v] of tempMediaStore.entries()) {
    if (v.expiresAt <= now) tempMediaStore.delete(k);
  }
  while (tempMediaStore.size >= MAX_TEMP_MEDIA) {
    const oldest = tempMediaStore.keys().next().value;
    if (!oldest) break;
    tempMediaStore.delete(oldest);
  }

  const id = `${crypto.randomBytes(16).toString('hex')}.${parsed.ext}`;
  tempMediaStore.set(id, {
    buffer: parsed.buffer,
    mime: parsed.mime,
    expiresAt: now + TEMP_MEDIA_TTL_MS,
  });
  return `${getAppUrl()}/api/media/${id}`;
}

export function isOAuthProviderConfigured(provider: 'meta' | 'tiktok' | 'google'): boolean {
  if (provider === 'meta') {
    return Boolean(process.env['META_APP_ID']?.trim() && process.env['META_APP_SECRET']?.trim());
  }
  if (provider === 'tiktok') {
    return Boolean(
      process.env['TIKTOK_CLIENT_KEY']?.trim() && process.env['TIKTOK_CLIENT_SECRET']?.trim()
    );
  }
  return Boolean(
    process.env['GOOGLE_OAUTH_CLIENT_ID']?.trim() &&
      process.env['GOOGLE_OAUTH_CLIENT_SECRET']?.trim()
  );
}

function getMissingOAuthEnv(provider: 'meta' | 'tiktok' | 'google'): string[] {
  const vars =
    provider === 'meta'
      ? ['META_APP_ID', 'META_APP_SECRET']
      : provider === 'tiktok'
        ? ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET']
        : ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET'];
  return vars.filter((name) => !process.env[name]?.trim());
}

export interface SafeOAuthConnectionsResponse {
  appReady: {
    meta: boolean;
    tiktok: boolean;
    google_business: boolean;
  };
  missingEnv: {
    meta: string[];
    tiktok: string[];
    google_business: string[];
  };
  redirectUris: {
    meta: string;
    tiktok: string;
    google_business: string;
  };
  connections: {
    meta: {
      connected: boolean;
      accountLabel: string;
      activePageId: string;
      igUsername: string;
      igConnected: boolean;
      pages: { id: string; name: string; igUsername: string }[];
    } | null;
    tiktok: {
      connected: boolean;
      accountLabel: string;
    } | null;
    google_business: {
      connected: boolean;
      accountLabel: string;
      activeLocationName: string;
      locations: StoredGoogleLocation[];
    } | null;
  };
}

export function buildSafeConnectionsView(userId: string | null): SafeOAuthConnectionsResponse {
  const all = userId ? getUserAllSocialConnections(userId) : {};
  const meta = all.meta;
  const activeMetaPage =
    meta?.pages?.find((p) => p.id === meta.activePageId) ?? meta?.pages?.[0];
  const tiktok = all.tiktok;
  const gbp = all.google_business;

  return {
    appReady: {
      meta: isOAuthProviderConfigured('meta'),
      tiktok: isOAuthProviderConfigured('tiktok'),
      google_business: isOAuthProviderConfigured('google'),
    },
    missingEnv: {
      meta: getMissingOAuthEnv('meta'),
      tiktok: getMissingOAuthEnv('tiktok'),
      google_business: getMissingOAuthEnv('google'),
    },
    redirectUris: {
      meta: getOAuthRedirectUri('meta'),
      tiktok: getOAuthRedirectUri('tiktok'),
      google_business: getOAuthRedirectUri('google'),
    },
    connections: {
      meta: meta
        ? {
            connected: true,
            accountLabel: activeMetaPage?.name || meta.accountLabel || 'Facebook Page',
            activePageId: activeMetaPage?.id || meta.activePageId || '',
            igUsername: activeMetaPage?.igUsername || '',
            igConnected: Boolean(activeMetaPage?.igUserId),
            pages: (meta.pages || []).map((p) => ({
              id: p.id,
              name: p.name,
              igUsername: p.igUsername || '',
            })),
          }
        : null,
      tiktok: tiktok
        ? {
            connected: true,
            accountLabel: tiktok.accountLabel || 'TikTok',
          }
        : null,
      google_business: gbp
        ? {
            connected: true,
            accountLabel: gbp.accountLabel || 'Wizytówka Google',
            activeLocationName: gbp.activeLocationName || '',
            locations: gbp.locations || [],
          }
        : null,
    },
  };
}

export async function refreshGoogleAccessTokenIfNeeded(
  userId: string,
  conn: StoredSocialConnection
): Promise<string> {
  if (!conn.expiresAt || conn.expiresAt > Date.now() + 60_000 || !conn.refreshToken) {
    return conn.accessToken;
  }
  const clientId = process.env['GOOGLE_OAUTH_CLIENT_ID']?.trim();
  const clientSecret = process.env['GOOGLE_OAUTH_CLIENT_SECRET']?.trim();
  if (!clientId || !clientSecret) return conn.accessToken;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: conn.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
  };
  if (res.ok && data.access_token) {
    conn.accessToken = data.access_token;
    conn.expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
    saveUserSocialConnection(userId, conn);
    return data.access_token;
  }
  return conn.accessToken;
}

export async function refreshTikTokAccessTokenIfNeeded(
  userId: string,
  conn: StoredSocialConnection
): Promise<string> {
  if (!conn.expiresAt || conn.expiresAt > Date.now() + 60_000 || !conn.refreshToken) {
    return conn.accessToken;
  }
  const clientKey = process.env['TIKTOK_CLIENT_KEY']?.trim();
  const clientSecret = process.env['TIKTOK_CLIENT_SECRET']?.trim();
  if (!clientKey || !clientSecret) return conn.accessToken;

  const res = await fetch('https://open.tiktok.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: conn.refreshToken,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (res.ok && data.access_token) {
    conn.accessToken = data.access_token;
    if (data.refresh_token) conn.refreshToken = data.refresh_token;
    conn.expiresAt = Date.now() + (data.expires_in || 86400) * 1000;
    saveUserSocialConnection(userId, conn);
    return data.access_token;
  }
  return conn.accessToken;
}

export function getUserActiveMetaPage(userId: string | null): StoredMetaPage | null {
  if (!userId) return null;
  const conn = getUserSocialConnection(userId, 'meta');
  if (!conn || !conn.pages || conn.pages.length === 0) return null;
  return conn.pages.find((p) => p.id === conn.activePageId) ?? conn.pages[0];
}

export function registerSocialOAuthRoutes(
  app: express.Express,
  deps: {
    getAuthenticatedUserId: (req: express.Request) => string | null;
    parseCookieValue: (req: express.Request, name: string) => string | null;
    checkRateLimit: (key: string, max: number, windowMs: number) => boolean;
  }
): void {
  const { getAuthenticatedUserId, parseCookieValue, checkRateLimit } = deps;

  // Serve temporary generated media (safe MIME & random unguessable hex filename)
  app.get('/api/media/:id', (req, res) => {
    const id = req.params.id || '';
    if (!/^[a-f0-9]{32}\.(png|jpg|webp)$/.test(id)) {
      res.status(404).end();
      return;
    }
    const entry = tempMediaStore.get(id);
    if (!entry || entry.expiresAt <= Date.now()) {
      tempMediaStore.delete(id);
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.setHeader('Content-Disposition', 'inline');
    res.send(entry.buffer);
  });

  // Safe status of connected accounts for the current user (never returns tokens)
  app.get('/api/oauth/connections', (req, res) => {
    const userId = getAuthenticatedUserId(req);
    res.json(buildSafeConnectionsView(userId));
  });

  // --- META (Facebook & Instagram Business) OAuth 2.0 ---
  app.get('/api/oauth/meta/url', (req, res) => {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Zaloguj się do BiznesPilot AI, aby połączyć swoje konta.' });
      return;
    }
    const clientId = process.env['META_APP_ID']?.trim();
    if (!clientId || !process.env['META_APP_SECRET']?.trim()) {
      res.status(503).json({
        error:
          'Właściciel platformy musi najpierw dodać META_APP_ID oraz META_APP_SECRET w Settings → Secrets.',
        code: 'OAUTH_APP_NOT_CONFIGURED',
      });
      return;
    }

    const { state, nonce } = createOAuthState({ userId, provider: 'meta' });
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getOAuthRedirectUri('meta'),
      response_type: 'code',
      scope: [
        'public_profile',
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
        'instagram_basic',
        'instagram_content_publish',
      ].join(','),
      state,
    });
    res.json({ url: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}` });
  });

  app.get(['/auth/callback/meta', '/auth/callback/meta/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const nonce = parseCookieValue(req, OAUTH_STATE_COOKIE_NAME) ?? undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateEntry = !error && code ? consumeOAuthState(state, nonce, 'meta') : null;
    if (!stateEntry || !code) {
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'Facebook i Instagram',
            error || 'Sesja autoryzacji wygasła lub jest nieprawidłowa. Spróbuj ponownie.'
          )
        );
      return;
    }

    try {
      const appId = process.env['META_APP_ID']?.trim() || '';
      const appSecret = process.env['META_APP_SECRET']?.trim() || '';
      const redirectUri = getOAuthRedirectUri('meta');

      const tokenUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
      tokenUrl.searchParams.set('client_id', appId);
      tokenUrl.searchParams.set('client_secret', appSecret);
      tokenUrl.searchParams.set('redirect_uri', redirectUri);
      tokenUrl.searchParams.set('code', code);

      const tokenResp = await fetch(tokenUrl.toString());
      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        access_token?: string;
        error?: { message?: string };
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error?.message || 'Meta token exchange failed');
      }

      // Exchange for long-lived user token (60 days)
      let userToken = tokenData.access_token;
      try {
        const llUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
        llUrl.searchParams.set('grant_type', 'fb_exchange_token');
        llUrl.searchParams.set('client_id', appId);
        llUrl.searchParams.set('client_secret', appSecret);
        llUrl.searchParams.set('fb_exchange_token', userToken);
        const llRes = await fetch(llUrl.toString());
        const llData = (await llRes.json().catch(() => ({}))) as { access_token?: string };
        if (llRes.ok && llData.access_token) {
          userToken = llData.access_token;
        }
      } catch {
        // Proceed with short-lived token if long-lived exchange fails
      }

      // Fetch user's Facebook Pages + linked Instagram Business accounts
      const pagesRes = await fetch(
        'https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}',
        { headers: { Authorization: `Bearer ${userToken}` } }
      );
      const pagesData = (await pagesRes.json().catch(() => ({}))) as {
        data?: {
          id?: string;
          name?: string;
          access_token?: string;
          instagram_business_account?: { id?: string; username?: string };
        }[];
        error?: { message?: string };
      };

      const pages: StoredMetaPage[] = Array.isArray(pagesData.data)
        ? pagesData.data
            .filter((p) => p.id && p.access_token)
            .map((p) => ({
              id: p.id!,
              name: p.name || p.id!,
              accessToken: p.access_token!,
              igUserId: p.instagram_business_account?.id,
              igUsername: p.instagram_business_account?.username,
            }))
        : [];

      if (pages.length === 0) {
        res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              false,
              'Facebook i Instagram',
              'Nie znaleziono żadnej Strony na Facebooku (fanpage), którą zarządzasz. Zaznacz swoją stronę podczas logowania.'
            )
          );
        return;
      }

      saveUserSocialConnection(stateEntry.userId, {
        provider: 'meta',
        accessToken: userToken,
        connectedAt: new Date().toISOString(),
        accountLabel: pages[0].name,
        pages,
        activePageId: pages[0].id,
      });

      res.type('html').send(renderOAuthCallbackHtml(true, 'Facebook i Instagram'));
    } catch (err) {
      console.error('Meta OAuth callback error:', err instanceof Error ? err.message : err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'Facebook i Instagram',
            'Błąd połączenia z Meta. Sprawdź konfigurację META_APP_ID / META_APP_SECRET i adres powrotny.'
          )
        );
    }
  });

  // --- TIKTOK OAuth 2.0 (v2 with PKCE S256) ---
  app.get('/api/oauth/tiktok/url', (req, res) => {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Zaloguj się do BiznesPilot AI, aby połączyć TikToka.' });
      return;
    }
    const clientKey = process.env['TIKTOK_CLIENT_KEY']?.trim();
    if (!clientKey || !process.env['TIKTOK_CLIENT_SECRET']?.trim()) {
      res.status(503).json({
        error:
          'Właściciel platformy musi najpierw dodać TIKTOK_CLIENT_KEY oraz TIKTOK_CLIENT_SECRET w Settings → Secrets.',
        code: 'OAUTH_APP_NOT_CONFIGURED',
      });
      return;
    }

    const { codeVerifier, codeChallenge } = generatePkcePair();
    const { state, nonce } = createOAuthState({
      userId,
      provider: 'tiktok',
      codeVerifier,
    });
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_key: clientKey,
      redirect_uri: getOAuthRedirectUri('tiktok'),
      response_type: 'code',
      scope: 'user.info.basic,video.publish,video.upload',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    res.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
  });

  app.get(['/auth/callback/tiktok', '/auth/callback/tiktok/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const nonce = parseCookieValue(req, OAUTH_STATE_COOKIE_NAME) ?? undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateEntry = !error && code ? consumeOAuthState(state, nonce, 'tiktok') : null;
    if (!stateEntry || !code || !stateEntry.codeVerifier) {
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'TikTok',
            error || 'Sesja autoryzacji TikTok wygasła lub jest nieprawidłowa.'
          )
        );
      return;
    }

    try {
      const tokenResp = await fetch('https://open.tiktok.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: process.env['TIKTOK_CLIENT_KEY']?.trim() || '',
          client_secret: process.env['TIKTOK_CLIENT_SECRET']?.trim() || '',
          code,
          grant_type: 'authorization_code',
          redirect_uri: getOAuthRedirectUri('tiktok'),
          code_verifier: stateEntry.codeVerifier,
        }),
      });
      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        open_id?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'TikTok token exchange failed');
      }

      let accountLabel = 'Konto TikTok';
      try {
        const infoRes = await fetch(
          'https://open.tiktok.com/v2/user/info/?fields=open_id,display_name,username',
          { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
        );
        const infoData = (await infoRes.json().catch(() => ({}))) as {
          data?: { user?: { display_name?: string; username?: string } };
        };
        const user = infoData.data?.user;
        if (user?.username) accountLabel = `@${user.username}`;
        else if (user?.display_name) accountLabel = user.display_name;
      } catch {
        // Keep generic label if profile read scope is restricted
      }

      saveUserSocialConnection(stateEntry.userId, {
        provider: 'tiktok',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 86400) * 1000,
        openId: tokenData.open_id,
        connectedAt: new Date().toISOString(),
        accountLabel,
      });

      res.type('html').send(renderOAuthCallbackHtml(true, 'TikTok'));
    } catch (err) {
      console.error('TikTok OAuth callback error:', err instanceof Error ? err.message : err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'TikTok',
            'Błąd połączenia z TikTok. Sprawdź konfigurację aplikacji TikTok for Developers.'
          )
        );
    }
  });

  // --- GOOGLE BUSINESS PROFILE OAuth 2.0 ---
  app.get('/api/oauth/google/url', (req, res) => {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res
        .status(401)
        .json({ error: 'Zaloguj się do BiznesPilot AI, aby połączyć wizytówkę Google.' });
      return;
    }
    const clientId = process.env['GOOGLE_OAUTH_CLIENT_ID']?.trim();
    if (!clientId || !process.env['GOOGLE_OAUTH_CLIENT_SECRET']?.trim()) {
      res.status(503).json({
        error:
          'Właściciel platformy musi najpierw dodać GOOGLE_OAUTH_CLIENT_ID oraz GOOGLE_OAUTH_CLIENT_SECRET w Settings → Secrets.',
        code: 'OAUTH_APP_NOT_CONFIGURED',
      });
      return;
    }

    const { state, nonce } = createOAuthState({ userId, provider: 'google_business' });
    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getOAuthRedirectUri('google'),
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/business.manage',
      access_type: 'offline',
      prompt: 'consent',
      state,
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
  });

  app.get(['/auth/callback/google', '/auth/callback/google/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const nonce = parseCookieValue(req, OAUTH_STATE_COOKIE_NAME) ?? undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateEntry =
      !error && code ? consumeOAuthState(state, nonce, 'google_business') : null;
    if (!stateEntry || !code) {
      res
        .status(400)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'Google Business Profile',
            error || 'Sesja autoryzacji Google wygasła lub jest nieprawidłowa.'
          )
        );
      return;
    }

    try {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env['GOOGLE_OAUTH_CLIENT_ID']?.trim() || '',
          client_secret: process.env['GOOGLE_OAUTH_CLIENT_SECRET']?.trim() || '',
          code,
          grant_type: 'authorization_code',
          redirect_uri: getOAuthRedirectUri('google'),
        }),
      });
      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'Google token exchange failed');
      }

      const locations: StoredGoogleLocation[] = [];
      try {
        const accRes = await fetch(
          'https://mybusinessaccountmanagement.googleapis.com/v1/accounts',
          { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
        );
        const accData = (await accRes.json().catch(() => ({}))) as {
          accounts?: { name?: string; accountName?: string }[];
        };
        if (Array.isArray(accData.accounts)) {
          for (const acc of accData.accounts.slice(0, 5)) {
            if (!acc.name) continue;
            const locRes = await fetch(
              `https://mybusinessbusinessinformation.googleapis.com/v1/${acc.name}/locations?readMask=name,title&pageSize=20`,
              { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
            );
            const locData = (await locRes.json().catch(() => ({}))) as {
              locations?: { name?: string; title?: string }[];
            };
            if (Array.isArray(locData.locations)) {
              for (const loc of locData.locations) {
                if (!loc.name) continue;
                // v4 localPosts expects accounts/{accId}/locations/{locId}
                const fullName = loc.name.startsWith('accounts/')
                  ? loc.name
                  : `${acc.name}/${loc.name}`;
                locations.push({ name: fullName, title: loc.title || fullName });
              }
            }
          }
        }
      } catch {
        // Store connection even if GBP API quota/approval hasn't populated locations yet
      }

      saveUserSocialConnection(stateEntry.userId, {
        provider: 'google_business',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        connectedAt: new Date().toISOString(),
        accountLabel: locations[0]?.title || 'Konto Google Business',
        locations,
        activeLocationName: locations[0]?.name || '',
      });

      res.type('html').send(renderOAuthCallbackHtml(true, 'Google Business Profile'));
    } catch (err) {
      console.error('Google OAuth callback error:', err instanceof Error ? err.message : err);
      res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            'Google Business Profile',
            'Błąd połączenia z Google. Sprawdź konfigurację OAuth w Google Cloud Console.'
          )
        );
    }
  });

  // Select active Facebook Page (when customer manages multiple fanpages)
  app.post('/api/oauth/meta/select-page', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, String(req.headers['x-forwarded-host'] || req.headers.host || ''))) {
      res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
      return;
    }
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Wymagane logowanie.' });
      return;
    }
    const parsed = z.object({ pageId: z.string().min(1).max(120) }).safeParse(req.body);
    if (!parsed.success || !updateUserMetaActivePage(userId, parsed.data.pageId)) {
      res.status(400).json({ error: 'Nie znaleziono wybranej strony.' });
      return;
    }
    res.json(buildSafeConnectionsView(userId));
  });

  // Select active Google Business Profile location
  app.post('/api/oauth/google/select-location', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, String(req.headers['x-forwarded-host'] || req.headers.host || ''))) {
      res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
      return;
    }
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Wymagane logowanie.' });
      return;
    }
    const parsed = z.object({ locationName: z.string().min(1).max(200) }).safeParse(req.body);
    if (!parsed.success || !updateUserGoogleActiveLocation(userId, parsed.data.locationName)) {
      res.status(400).json({ error: 'Nie znaleziono wybranej wizytówki.' });
      return;
    }
    res.json(buildSafeConnectionsView(userId));
  });

  // Disconnect a customer's connected social account
  app.post('/api/oauth/:provider/disconnect', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin, String(req.headers['x-forwarded-host'] || req.headers.host || ''))) {
      res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
      return;
    }
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Wymagane logowanie.' });
      return;
    }
    const providerParam = req.params.provider;
    if (
      providerParam !== 'meta' &&
      providerParam !== 'tiktok' &&
      providerParam !== 'google_business'
    ) {
      res.status(400).json({ error: 'Nieprawidłowa platforma.' });
      return;
    }
    deleteUserSocialConnection(userId, providerParam as SocialOAuthProvider);
    res.json(buildSafeConnectionsView(userId));
  });

  // Publish to the user's connected TikTok account (Photo Direct Post via public HTTPS URL)
  app.post('/api/integrations/tiktok/publish', async (req, res) => {
    if (
      req.headers.origin &&
      !isAllowedRequestOrigin(
        req.headers.origin,
        String(req.headers['x-forwarded-host'] || req.headers.host || '')
      )
    ) {
      res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
      return;
    }
    const ipKey = `tiktok-pub:${req.ip || 'local'}`;
    if (!checkRateLimit(ipKey, 10, 60_000)) {
      res.status(429).json({ error: 'Zbyt wiele prób publikacji. Odczekaj minutę.' });
      return;
    }
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Zaloguj się, aby opublikować na własnym TikToku.' });
      return;
    }
    const conn = getUserSocialConnection(userId, 'tiktok');
    if (!conn) {
      res.status(503).json({
        error: 'Najpierw połącz swoje konto TikTok w zakładce „Połączenia API”.',
        code: 'TIKTOK_NOT_CONNECTED',
      });
      return;
    }

    const parsed = z
      .object({
        title: z.string().trim().min(1).max(150),
        caption: z.string().trim().min(1).max(2200),
        imageUrl: z.string().trim().url().optional().default(''),
        imageDataUrl: z.string().max(2_500_000).optional().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Nieprawidłowe dane publikacji TikTok.' });
      return;
    }

    let publicImageUrl = parsed.data.imageUrl;
    if (!publicImageUrl && parsed.data.imageDataUrl) {
      publicImageUrl = storeTempMediaFromDataUrl(parsed.data.imageDataUrl) || '';
    }
    if (!publicImageUrl || !publicImageUrl.startsWith('https://')) {
      res.status(400).json({
        error:
          'TikTok API wymaga grafiki dostępnej pod publicznym adresem HTTPS. Dołącz grafikę lub podaj link HTTPS.',
      });
      return;
    }

    try {
      const accessToken = await refreshTikTokAccessTokenIfNeeded(userId, conn);
      const apiRes = await fetch('https://open.tiktok.com/v2/post/publish/content/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: {
            title: parsed.data.title.slice(0, 90),
            description: parsed.data.caption.slice(0, 2200),
            privacy_level: 'SELF_ONLY',
          },
          source_info: {
            source: 'PULL_FROM_URL',
            photo_cover_index: 0,
            photo_images: [publicImageUrl],
          },
          post_mode: 'DIRECT_POST',
          media_type: 'PHOTO',
        }),
      });
      const data = (await apiRes.json().catch(() => ({}))) as {
        data?: { publish_id?: string };
        error?: { code?: string; message?: string };
      };
      if (!apiRes.ok || (data.error?.code && data.error.code !== 'ok')) {
        res.status(502).json({
          error: data.error?.message
            ? `TikTok API odrzuciło publikację: ${data.error.message}`
            : `Błąd TikTok API (HTTP ${apiRes.status}).`,
        });
        return;
      }
      res.json({
        ok: true,
        platform: 'tiktok',
        externalId: data.data?.publish_id || '',
      });
    } catch (err) {
      console.error('TikTok publish error:', err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Błąd połączenia z TikTok Content Posting API.' });
    }
  });
}
