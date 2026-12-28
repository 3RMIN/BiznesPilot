import type { AgentId, ApiAiStatus, ApprovalCategory } from '../shared/types.ts';

export interface CompanyContextPayload {
  name: string;
  industryName: string;
  industryFocus: string;
  activityScope: string;
  targetAudience: string;
  cityOrRegion: string;
  toneOfVoice: string;
  metricsSummary: string;
}

export async function fetchAiStatus(): Promise<ApiAiStatus> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) {
    throw new Error('Nie udało się sprawdzić dostępności modułu AI.');
  }
  return res.json();
}

export async function sendAiChatMessage(payload: {
  agentId: AgentId;
  message: string;
  companyContext: CompanyContextPayload;
  history: { role: 'user' | 'assistant'; text: string }[];
  rememberContext: boolean;
}): Promise<{
  reply: string;
  providerLabel: string;
  suggestedDelegations: { targetAgentId: AgentId; taskTitle: string; reason: string }[];
  suggestedApproval?: {
    category: ApprovalCategory;
    title: string;
    exactPayload: string;
  };
}> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Błąd komunikacji z agentem AI.');
  }
  return data;
}

export async function generateAiContent(payload: {
  agentId: AgentId;
  taskType:
    | 'marketing_copy'
    | 'social_post'
    | 'sales_offer'
    | 'support_reply'
    | 'analytics_report'
    | 'google_response'
    | 'ecommerce_description';
  brief: string;
  postStyle?: 'aida' | 'pas' | 'poradnik' | 'storytelling' | 'realizacja' | 'promocja';
  postLength?: 'krotki' | 'sredni' | 'dlugi';
  companyContext: CompanyContextPayload;
}): Promise<{ text: string; providerLabel: string }> {
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Nie udało się wygenerować treści.');
  }
  return data;
}

export interface SocialCreativeBrief {
  kicker: string;
  headline: string;
  subtext: string;
  ctaText: string;
  theme: 'graphite' | 'white' | 'crimson' | 'navy' | 'emerald' | 'sand';
  layout: 'editorial' | 'split' | 'poster';
}

export async function generateSocialCreativeBrief(payload: {
  title: string;
  content: string;
  platform: string;
  companyContext: CompanyContextPayload;
}): Promise<SocialCreativeBrief> {
  const res = await fetch('/api/ai/social-creative', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.brief) {
    throw new Error(data.error || 'Nie udało się dopasować projektu grafiki.');
  }
  return data.brief;
}

export async function fetchAdminStatus(token: string | null): Promise<{
  envConfigured: boolean;
  claimed: boolean;
  authenticated: boolean;
}> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api/admin/status', { headers });
  if (!res.ok) throw new Error('Nie udało się pobrać statusu administratora.');
  return res.json();
}

export async function bootstrapAdminPassword(password: string): Promise<string> {
  const res = await fetch('/api/admin/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Nie udało się utworzyć hasła administratora.');
  }
  return data.token;
}

export async function loginAdmin(password: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Nieprawidłowe hasło administratora.');
  }
  return data.token;
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/admin/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function verifyAdminSession(token: string): Promise<{
  ok: boolean;
  aiStatus: ApiAiStatus;
  serverTime: string;
}> {
  const res = await fetch('/api/admin/verify', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Sesja administratora wygasła.');
  return res.json();
}

export async function fetchPaymentStatus(): Promise<{
  hotpayConfigured: boolean;
  sharedAiKeyConfigured: boolean;
}> {
  const res = await fetch('/api/payments/status');
  if (!res.ok) {
    throw new Error('Nie udało się sprawdzić statusu bramek płatności.');
  }
  return res.json();
}

export async function prepareHotPayCheckout(payload: {
  companyId: string;
  companyName: string;
  ownerEmail: string;
  planTier: 'founder' | 'standard';
}): Promise<{
  endpoint: string;
  fields: Record<string, string>;
  orderId: string;
  amountPln: string;
  notificationUrl: string;
}> {
  const res = await fetch('/api/payments/hotpay/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Nie udało się przygotować płatności HotPay.');
  }
  return data;
}

export interface SocialIntegrationStatus {
  configured: boolean;
  missingVars: string[];
  apiReady: boolean;
  note: string;
}

export interface IntegrationsStatusResponse {
  social: Record<
    'facebook' | 'instagram' | 'google_business' | 'tiktok' | 'linkedin' | 'youtube' | 'pinterest',
    SocialIntegrationStatus
  >;
  hotpayConfigured: boolean;
  geminiConfigured: boolean;
}

export async function fetchIntegrationsStatus(): Promise<IntegrationsStatusResponse> {
  const res = await fetch('/api/integrations/status');
  if (!res.ok) {
    throw new Error('Nie udało się sprawdzić statusu integracji.');
  }
  return res.json();
}

export async function testMetaConnection(
  platform: 'facebook' | 'instagram'
): Promise<{ ok: boolean; platform: 'facebook' | 'instagram'; accountId: string; accountLabel: string }> {
  const res = await fetch('/api/integrations/meta/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ platform }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Test połączenia z Meta nie powiódł się.');
  }
  return data;
}

export async function publishViaMetaApi(payload: {
  platform: 'facebook' | 'instagram';
  message: string;
  imageUrl?: string;
  imageDataUrl?: string;
}): Promise<{ ok: boolean; platform: 'facebook' | 'instagram'; externalId: string }> {
  const res = await fetch('/api/integrations/meta/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Nie udało się opublikować przez Meta Graph API.');
  }
  return data;
}

export async function publishViaGoogleApi(payload: {
  summary: string;
  ctaUrl?: string;
  mediaUrl?: string;
}): Promise<{ ok: boolean; platform: 'google_business'; externalId: string }> {
  const res = await fetch('/api/integrations/google/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Nie udało się opublikować w Google Business Profile.');
  }
  return data;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  lastLoginAt: string;
}

const CSRF_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'BiznesPilot',
};

export async function fetchPublicStats(): Promise<{ founderSlotsRemaining: number }> {
  const res = await fetch('/api/public/stats');
  if (!res.ok) return { founderSlotsRemaining: 20 };
  return res.json();
}

export async function fetchCurrentUser(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
}> {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
  if (!res.ok) return { authenticated: false, user: null };
  return res.json();
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: CSRF_HEADERS,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Nie udało się utworzyć konta.');
  }
  return data.user;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: CSRF_HEADERS,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Nieprawidłowy e-mail lub hasło.');
  }
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'BiznesPilot' },
  });
}

export async function fetchServerWorkspace<T>(): Promise<T | null> {
  const res = await fetch('/api/workspace', { credentials: 'same-origin' });
  if (!res.ok) return null;
  const data = (await res.json()) as { ok: boolean; store: T | null };
  return data.store ?? null;
}

export async function saveServerWorkspace<T>(store: T): Promise<void> {
  const res = await fetch('/api/workspace', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: CSRF_HEADERS,
    body: JSON.stringify(store),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Nie udało się zapisać danych na serwerze.');
  }
}

export interface OAuthConnectionsResponse {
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
      locations: { name: string; title: string }[];
    } | null;
  };
}

export async function fetchOAuthConnections(): Promise<OAuthConnectionsResponse> {
  const res = await fetch('/api/oauth/connections', { credentials: 'include' });
  if (!res.ok) {
    throw new Error('Nie udało się pobrać statusu połączonych profili.');
  }
  return res.json();
}

export async function startOAuthPopupUrl(
  provider: 'meta' | 'tiktok' | 'google'
): Promise<string> {
  const res = await fetch(`/api/oauth/${provider}/url`, { credentials: 'include' });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Nie udało się rozpocząć logowania OAuth.');
  }
  return data.url;
}

export async function selectMetaActivePage(pageId: string): Promise<OAuthConnectionsResponse> {
  const res = await fetch('/api/oauth/meta/select-page', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify({ pageId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Nie udało się zmienić strony.');
  return data;
}

export async function selectGoogleActiveLocation(
  locationName: string
): Promise<OAuthConnectionsResponse> {
  const res = await fetch('/api/oauth/google/select-location', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify({ locationName }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Nie udało się zmienić wizytówki.');
  return data;
}

export async function disconnectOAuthProvider(
  provider: 'meta' | 'tiktok' | 'google_business'
): Promise<OAuthConnectionsResponse> {
  const res = await fetch(`/api/oauth/${provider}/disconnect`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'BiznesPilot' },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Nie udało się odłączyć konta.');
  return data;
}

export async function publishViaTikTokApi(payload: {
  title: string;
  caption: string;
  imageUrl?: string;
  imageDataUrl?: string;
}): Promise<{ ok: boolean; platform: 'tiktok'; externalId: string }> {
  const res = await fetch('/api/integrations/tiktok/publish', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Nie udało się opublikować na TikToku.');
  }
  return data;
}

export interface WeeklySocialPlanItem {
  platform: 'facebook' | 'instagram' | 'tiktok' | 'google_business';
  title: string;
  content: string;
  dayOffset: number;
  creative: SocialCreativeBrief;
}

export async function generateWeeklySocialPlan(
  companyContext: CompanyContextPayload
): Promise<{ items: WeeklySocialPlanItem[]; source: 'ai' | 'template' }> {
  const res = await fetch('/api/ai/social-plan', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify({ companyContext }),
  });
  const data = await res.json();
  if (!res.ok || !Array.isArray(data.items)) {
    throw new Error(data.error || 'Nie udało się wygenerować planu publikacji.');
  }
  return { items: data.items, source: data.source || 'template' };
}


