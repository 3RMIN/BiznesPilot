import type {
  CompanyProfile,
  CompanyWorkspaceData,
  PlatformStore,
} from '../shared/types.ts';
import { createEmptyWorkspace, INDUSTRY_PROFILES } from '../shared/catalogs.ts';

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize Excel formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const bom = '\uFEFF'; // UTF-8 BOM for proper Polish diacritics in Excel
  const lines = [
    headers.map(csvCell).join(';'),
    ...rows.map((row) => row.map(csvCell).join(';')),
  ];
  const blob = new Blob([bom + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCompanyBackupJson(
  rawText: string,
  existingStore: PlatformStore
): { company: CompanyProfile; workspace: CompanyWorkspaceData } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Plik nie jest poprawnym formatem JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Nieprawidłowa struktura kopii zapasowej.');
  }

  const record = parsed as { company?: Partial<CompanyProfile>; workspace?: Partial<CompanyWorkspaceData> };
  const c = record.company;
  if (!c || typeof c.name !== 'string' || !c.name.trim() || typeof c.ownerEmail !== 'string') {
    throw new Error('Brakuje wymaganych danych firmy (nazwa lub e-mail właściciela).');
  }

  const validIndustryIds = new Set<string>(INDUSTRY_PROFILES.map((i) => i.id));
  const now = new Date().toISOString();
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  // Assign a fresh ID if the imported company ID already exists to protect tenant isolation
  const idCollision = !c.id || existingStore.companies.some((item) => item.id === c.id);
  const newCompanyId = idCollision
    ? `cmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    : String(c.id);

  const founderRemaining = Math.max(0, existingStore.settings.founderLimit - existingStore.companies.length);
  const planTier = c.planTier === 'founder' && founderRemaining > 0 ? 'founder' : 'standard';

  const company: CompanyProfile = {
    id: newCompanyId,
    name: c.name.trim().slice(0, 160),
    nip: typeof c.nip === 'string' ? c.nip.trim().slice(0, 32) : '',
    ownerName: typeof c.ownerName === 'string' && c.ownerName.trim() ? c.ownerName.trim().slice(0, 120) : 'Właściciel',
    ownerEmail: c.ownerEmail.trim().slice(0, 160),
    ownerRole: typeof c.ownerRole === 'string' ? c.ownerRole.trim().slice(0, 80) : 'Właściciel',
    industryId: c.industryId && validIndustryIds.has(c.industryId) ? c.industryId : 'pozostale',
    activityScope: typeof c.activityScope === 'string' ? c.activityScope.slice(0, 1000) : '',
    targetAudience: typeof c.targetAudience === 'string' ? c.targetAudience.slice(0, 600) : '',
    cityOrRegion: typeof c.cityOrRegion === 'string' ? c.cityOrRegion.slice(0, 160) : 'Polska',
    website: typeof c.website === 'string' && /^https?:\/\//i.test(c.website.trim()) ? c.website.trim() : '',
    toneOfVoice:
      c.toneOfVoice === 'bezposredni' || c.toneOfVoice === 'ekspercki' || c.toneOfVoice === 'cieply'
        ? c.toneOfVoice
        : 'profesjonalny',
    aiMemoryEnabled: typeof c.aiMemoryEnabled === 'boolean' ? c.aiMemoryEnabled : true,
    enabledAgents: Array.isArray(c.enabledAgents) && c.enabledAgents.length > 0 ? c.enabledAgents : ['manager'],
    emergencyStop: Boolean(c.emergencyStop),
    autonomyRequireApprovalForAll:
      typeof c.autonomyRequireApprovalForAll === 'boolean' ? c.autonomyRequireApprovalForAll : true,
    planTier,
    planPricePln:
      planTier === 'founder' ? existingStore.settings.founderPricePln : existingStore.settings.standardPricePln,
    subscriptionStatus:
      c.subscriptionStatus === 'active' ||
      c.subscriptionStatus === 'past_due' ||
      c.subscriptionStatus === 'cancelled'
        ? c.subscriptionStatus
        : 'trial',
    billingCycleStart: typeof c.billingCycleStart === 'string' ? c.billingCycleStart : now,
    billingCycleEnd: typeof c.billingCycleEnd === 'string' ? c.billingCycleEnd : nextMonth.toISOString(),
    blocked: false,
    aiRequestsUsed: typeof c.aiRequestsUsed === 'number' && Number.isFinite(c.aiRequestsUsed) ? Math.max(0, c.aiRequestsUsed) : 0,
    aiMonthlyLimit:
      typeof c.aiMonthlyLimit === 'number' && Number.isFinite(c.aiMonthlyLimit)
        ? Math.max(0, c.aiMonthlyLimit)
        : existingStore.settings.defaultAiMonthlyLimit,
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: now,
  };

  const base = createEmptyWorkspace();
  const ws = record.workspace ?? {};

  const stampCompany = <T extends { companyId?: string }>(arr: unknown): T[] =>
    Array.isArray(arr)
      ? arr
          .filter((item): item is T => Boolean(item && typeof item === 'object'))
          .map((item) => ({ ...item, companyId: newCompanyId }))
      : [];

  const workspace: CompanyWorkspaceData = {
    contacts: stampCompany<CompanyWorkspaceData['contacts'][number]>(ws.contacts),
    tasks: stampCompany<CompanyWorkspaceData['tasks'][number]>(ws.tasks),
    products: stampCompany<CompanyWorkspaceData['products'][number]>(ws.products),
    deals: stampCompany<CompanyWorkspaceData['deals'][number]>(ws.deals),
    offers: stampCompany<CompanyWorkspaceData['offers'][number]>(ws.offers),
    orders: stampCompany<CompanyWorkspaceData['orders'][number]>(ws.orders),
    campaigns: stampCompany<CompanyWorkspaceData['campaigns'][number]>(ws.campaigns),
    socialPosts: stampCompany<CompanyWorkspaceData['socialPosts'][number]>(ws.socialPosts),
    supportThreads: stampCompany<CompanyWorkspaceData['supportThreads'][number]>(ws.supportThreads),
    expenses: stampCompany<CompanyWorkspaceData['expenses'][number]>(ws.expenses),
    automations: stampCompany<CompanyWorkspaceData['automations'][number]>(ws.automations),
    approvals: stampCompany<CompanyWorkspaceData['approvals'][number]>(ws.approvals),
    auditLogs: [
      {
        id: `log_imp_${Date.now().toString(36)}`,
        companyId: newCompanyId,
        actor: company.ownerName,
        actorType: 'uzytkownik',
        action: 'Przywrócono firmę z kopii zapasowej (JSON)',
        category: 'Prywatność / RODO',
        details: idCollision ? 'Nadano nowy identyfikator firmy (izolacja danych).' : 'Zachowano strukturę rekordów.',
        createdAt: now,
      },
      ...stampCompany<CompanyWorkspaceData['auditLogs'][number]>(ws.auditLogs),
    ],
    chatsByAgent: ws.chatsByAgent && typeof ws.chatsByAgent === 'object' ? ws.chatsByAgent : base.chatsByAgent,
    agentWorkLog: stampCompany<CompanyWorkspaceData['agentWorkLog'][number]>(ws.agentWorkLog),
  };

  return { company, workspace };
}

export function downloadLaravelMySqlSchema(): void {
  const sql = `-- BiznesPilot AI — Szkielet bazy danych MySQL / MariaDB (Laravel Multi-Tenant)
-- Docelowe środowisko: home.pl + ServerProject (PHP 8.2/8.3, Laravel)
-- Uwaga: Wersja startowa — dostosuj migracje Laravel i zweryfikuj wersję MySQL/MariaDB.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE tenants (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid CHAR(36) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  nip VARCHAR(32) NULL,
  industry_id VARCHAR(40) NOT NULL,
  activity_scope TEXT NULL,
  target_audience VARCHAR(600) NULL,
  city_or_region VARCHAR(160) NULL,
  website VARCHAR(255) NULL,
  tone_of_voice VARCHAR(32) NOT NULL DEFAULT 'profesjonalny',
  ai_memory_enabled TINYINT(1) NOT NULL DEFAULT 1,
  emergency_stop TINYINT(1) NOT NULL DEFAULT 0,
  blocked TINYINT(1) NOT NULL DEFAULT 0,
  plan_tier ENUM('founder', 'standard') NOT NULL DEFAULT 'standard',
  plan_price_pln DECIMAL(10,2) NOT NULL DEFAULT 129.99,
  subscription_status ENUM('active', 'trial', 'past_due', 'cancelled') NOT NULL DEFAULT 'trial',
  ai_monthly_limit INT UNSIGNED NOT NULL DEFAULT 500,
  ai_requests_used INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  deleted_at TIMESTAMP NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('platform_admin', 'owner', 'manager', 'member') NOT NULL DEFAULT 'owner',
  email_verified_at TIMESTAMP NULL,
  remember_token VARCHAR(100) NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE crm_contacts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  business_name VARCHAR(160) NULL,
  email VARCHAR(190) NULL,
  phone VARCHAR(60) NULL,
  status ENUM('lead', 'aktywny', 'vip', 'nieaktywny') NOT NULL DEFAULT 'lead',
  segment VARCHAR(80) NOT NULL DEFAULT 'Ogólny',
  source VARCHAR(120) NULL,
  next_reminder DATE NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  INDEX idx_contacts_tenant_status (tenant_id, status),
  CONSTRAINT fk_contacts_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sales_deals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  contact_id BIGINT UNSIGNED NULL,
  title VARCHAR(180) NOT NULL,
  value_pln DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  stage ENUM('nowa', 'kontakt', 'oferta', 'negocjacje', 'wygrana', 'przegrana') NOT NULL DEFAULT 'nowa',
  follow_up_date DATE NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  INDEX idx_deals_tenant_stage (tenant_id, stage),
  CONSTRAINT fk_deals_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_deals_contact FOREIGN KEY (contact_id) REFERENCES crm_contacts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sales_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  order_number VARCHAR(64) NOT NULL,
  client_name VARCHAR(160) NOT NULL,
  source ENUM('bezposrednie', 'woocommerce', 'shopify', 'oferta') NOT NULL DEFAULT 'bezposrednie',
  total_gross_pln DECIMAL(12,2) NOT NULL,
  cost_pln DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status ENUM('nowe', 'w_realizacji', 'wyslane', 'zakonczone', 'anulowane') NOT NULL DEFAULT 'nowe',
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  UNIQUE KEY uq_order_number_tenant (tenant_id, order_number),
  CONSTRAINT fk_orders_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE approval_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  agent_id VARCHAR(40) NOT NULL,
  category VARCHAR(60) NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary TEXT NULL,
  exact_payload LONGTEXT NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('oczekuje', 'zatwierdzone', 'odrzucone', 'uniewaznione') NOT NULL DEFAULT 'oczekuje',
  approved_hash CHAR(64) NULL,
  decided_by_user_id BIGINT UNSIGNED NULL,
  decided_at TIMESTAMP NULL,
  decision_note TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  INDEX idx_approvals_tenant_status (tenant_id, status),
  CONSTRAINT fk_approvals_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_approvals_user FOREIGN KEY (decided_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE automation_rules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  trigger_event VARCHAR(80) NOT NULL,
  condition_label VARCHAR(255) NULL,
  action_type VARCHAR(80) NOT NULL,
  action_detail TEXT NULL,
  requires_approval TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  runs_count INT UNSIGNED NOT NULL DEFAULT 0,
  last_run_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  INDEX idx_automations_tenant (tenant_id, is_active),
  CONSTRAINT fk_automations_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NULL,
  actor VARCHAR(160) NOT NULL,
  actor_type ENUM('uzytkownik', 'agent_ai', 'system', 'admin') NOT NULL,
  action VARCHAR(255) NOT NULL,
  category VARCHAR(80) NOT NULL,
  details TEXT NULL,
  payload_hash CHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_tenant_created (tenant_id, created_at),
  CONSTRAINT fk_audit_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id BIGINT UNSIGNED NOT NULL,
  provider ENUM('hotpay', 'przelewy24', 'stripe', 'manual') NOT NULL DEFAULT 'hotpay',
  external_subscription_id VARCHAR(190) NULL,
  plan_tier ENUM('founder', 'standard') NOT NULL,
  amount_pln DECIMAL(10,2) NOT NULL,
  status ENUM('active', 'trial', 'past_due', 'cancelled') NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  cancelled_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  INDEX idx_subs_tenant (tenant_id, status),
  CONSTRAINT fk_subs_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

  const blob = new Blob([sql], { type: 'application/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'biznespilot_mysql_schema.sql';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
