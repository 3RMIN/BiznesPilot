import type {
  CompanyProfile,
  CompanyWorkspaceData,
  PlatformStore,
} from '../shared/types.ts';
import { createEmptyWorkspace, INDUSTRY_PROFILES } from '../shared/catalogs.ts';

const STORAGE_KEY = 'biznespilot_ai_store_v1';

export function getDefaultStore(): PlatformStore {
  return {
    version: 1,
    companies: [],
    activeCompanyId: null,
    workspaces: {},
    settings: {
      founderLimit: 20,
      founderPricePln: 49.99,
      standardPricePln: 129.99,
      globalAiEmergencyStop: false,
      defaultAiMonthlyLimit: 500,
      activeProviderId: 'gemini_server',
    },
  };
}

export function loadStore(): PlatformStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultStore();
    const parsed = JSON.parse(raw) as Partial<PlatformStore>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.companies)) {
      return getDefaultStore();
    }
    const defaults = getDefaultStore();
    return {
      version: 1,
      companies: parsed.companies,
      activeCompanyId:
        parsed.activeCompanyId && parsed.companies.some((c) => c.id === parsed.activeCompanyId)
          ? parsed.activeCompanyId
          : parsed.companies[0]?.id ?? null,
      workspaces: parsed.workspaces && typeof parsed.workspaces === 'object' ? parsed.workspaces : {},
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return getDefaultStore();
  }
}

export function saveStore(store: PlatformStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function sha256Hex(content: string): Promise<string> {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest if Web Crypto unavailable
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
}

export function formatPln(amount: number): string {
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function buildMetricsSummary(
  company: CompanyProfile,
  ws: CompanyWorkspaceData
): string {
  const revenue = ws.orders
    .filter((o) => o.status !== 'anulowane')
    .reduce((acc, o) => acc + o.totalGrossPln, 0);
  const orderCosts = ws.orders
    .filter((o) => o.status !== 'anulowane')
    .reduce((acc, o) => acc + o.costPln, 0);
  const operatingCosts = ws.expenses.reduce((acc, e) => acc + e.amountPln, 0);
  const openDealsValue = ws.deals
    .filter((d) => d.stage !== 'wygrana' && d.stage !== 'przegrana')
    .reduce((acc, d) => acc + d.valuePln, 0);
  const pendingApprovals = ws.approvals.filter((a) => a.status === 'oczekuje').length;
  const openThreads = ws.supportThreads.filter((t) => t.status !== 'rozwiazane').length;

  return [
    `Klienci CRM: ${ws.contacts.length}`,
    `Otwarte zadania: ${ws.tasks.filter((t) => t.status !== 'gotowe').length}`,
    `Produkty/usługi: ${ws.products.length}`,
    `Aktywne szanse w lejku: ${ws.deals.filter((d) => d.stage !== 'wygrana' && d.stage !== 'przegrana').length} (wartość ${formatPln(openDealsValue)})`,
    `Oferty: ${ws.offers.length}`,
    `Zamówienia: ${ws.orders.length} (przychód brutto: ${formatPln(revenue)})`,
    `Koszty razem: ${formatPln(orderCosts + operatingCosts)}`,
    `Kampanie marketingowe: ${ws.campaigns.length}`,
    `Posty w kolejce social: ${ws.socialPosts.length}`,
    `Otwarte wątki obsługi klienta: ${openThreads}`,
    `Aktywne automatyzacje: ${ws.automations.filter((a) => a.active).length}`,
    `Działania czekające na zatwierdzenie: ${pendingApprovals}`,
    `Wykorzystanie AI w cyklu: ${company.aiRequestsUsed}/${company.aiMonthlyLimit}`,
  ].join(' | ');
}

export function getCompanyContext(company: CompanyProfile, ws: CompanyWorkspaceData) {
  const industry = INDUSTRY_PROFILES.find((i) => i.id === company.industryId) ?? INDUSTRY_PROFILES[9];
  return {
    name: company.name,
    industryName: industry.name,
    industryFocus: industry.aiFocus,
    activityScope: company.activityScope,
    targetAudience: company.targetAudience,
    cityOrRegion: company.cityOrRegion,
    toneOfVoice: company.toneOfVoice,
    metricsSummary: buildMetricsSummary(company, ws),
  };
}

export function exportCompanyJson(company: CompanyProfile, ws: CompanyWorkspaceData): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'BiznesPilot AI',
    format: 'RODO_EXPORT_V1',
    company,
    workspace: ws,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = company.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'firma';
  a.href = url;
  a.download = `biznespilot-eksport-${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ensureWorkspace(
  workspaces: Record<string, CompanyWorkspaceData>,
  companyId: string
): CompanyWorkspaceData {
  return workspaces[companyId] ?? createEmptyWorkspace();
}
