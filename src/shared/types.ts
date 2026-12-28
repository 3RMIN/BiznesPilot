export type IndustryId =
  | 'meblarska'
  | 'hydrauliczna'
  | 'motoryzacyjna'
  | 'budownictwo'
  | 'remontowe'
  | 'handel'
  | 'gastronomia'
  | 'transport'
  | 'profesjonalne'
  | 'pozostale';

export type AgentId =
  | 'manager'
  | 'marketing'
  | 'sales'
  | 'social'
  | 'support'
  | 'crm'
  | 'analytics'
  | 'google'
  | 'ecommerce'
  | 'strategy';

export type ModuleId =
  | 'dashboard'
  | 'agents'
  | 'chat'
  | 'crm'
  | 'sales'
  | 'marketing'
  | 'social'
  | 'support'
  | 'ecommerce'
  | 'analytics'
  | 'automations'
  | 'approvals'
  | 'billing'
  | 'settings'
  | 'architecture'
  | 'admin';

export type ApprovalCategory =
  | 'publikacja_zewnetrzna'
  | 'wiadomosc_do_klienta'
  | 'kampania_reklamowa'
  | 'wydatek'
  | 'zmiana_ceny_zobowiazanie'
  | 'platnosc_zwrot'
  | 'usuniecie_danych';

export type PlanTier = 'founder' | 'standard';

export type SubscriptionStatus = 'active' | 'trial' | 'past_due' | 'cancelled';

export interface IndustryProfile {
  id: IndustryId;
  name: string;
  shortDescription: string;
  aiFocus: string;
  kpiHighlights: string[];
  offerExamples: string[];
  automationIdeas: string[];
}

export interface AgentDefinition {
  id: AgentId;
  name: string;
  role: string;
  specialization: string;
  systemInstructions: string;
  autonomousCapabilities: string[];
  approvalRequiredCapabilities: string[];
  dataScopes: string[];
}

export interface CompanyProfile {
  id: string;
  name: string;
  nip: string;
  ownerName: string;
  ownerEmail: string;
  ownerRole: string;
  industryId: IndustryId;
  activityScope: string;
  targetAudience: string;
  cityOrRegion: string;
  website: string;
  toneOfVoice: 'profesjonalny' | 'bezposredni' | 'ekspercki' | 'cieply';
  aiMemoryEnabled: boolean;
  enabledAgents: AgentId[];
  emergencyStop: boolean;
  autonomyRequireApprovalForAll: boolean;
  planTier: PlanTier;
  planPricePln: number;
  subscriptionStatus: SubscriptionStatus;
  billingCycleStart: string;
  billingCycleEnd: string;
  blocked: boolean;
  aiRequestsUsed: number;
  aiMonthlyLimit: number;
  createdAt: string;
  updatedAt: string;
}

export interface CrmContactNote {
  id: string;
  text: string;
  createdAt: string;
  author: string;
}

export interface CrmContact {
  id: string;
  companyId: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  status: 'lead' | 'aktywny' | 'vip' | 'nieaktywny';
  segment: string;
  source: string;
  totalValuePln: number;
  nextReminder: string;
  notes: CrmContactNote[];
  createdAt: string;
}

export interface CrmTask {
  id: string;
  companyId: string;
  title: string;
  contactId?: string;
  dueDate: string;
  priority: 'niski' | 'sredni' | 'wysoki';
  assignedTo: string;
  status: 'do_zrobienia' | 'w_trakcie' | 'gotowe';
  createdAt: string;
}

export interface ProductOrService {
  id: string;
  companyId: string;
  name: string;
  type: 'produkt' | 'usluga';
  sku: string;
  category: string;
  priceNetPln: number;
  vatRate: 23 | 8 | 5 | 0;
  costPln: number;
  stockQty: number | null;
  active: boolean;
  channel: 'stacjonarny' | 'woocommerce' | 'shopify' | 'b2b';
  description: string;
  createdAt: string;
}

export interface SalesDeal {
  id: string;
  companyId: string;
  title: string;
  contactId?: string;
  contactName: string;
  valuePln: number;
  stage: 'nowa' | 'kontakt' | 'oferta' | 'negocjacje' | 'wygrana' | 'przegrana';
  expectedClose: string;
  followUpDate: string;
  notes: string;
  createdAt: string;
}

export interface SalesOffer {
  id: string;
  companyId: string;
  number: string;
  title: string;
  clientName: string;
  amountNetPln: number;
  vatRate: number;
  status: 'szkic' | 'czeka_na_zgode' | 'wyslana' | 'zaakceptowana' | 'odrzucona';
  validUntil: string;
  content: string;
  createdAt: string;
}

export interface SalesOrder {
  id: string;
  companyId: string;
  number: string;
  clientName: string;
  source: 'bezposrednie' | 'woocommerce' | 'shopify' | 'oferta';
  totalGrossPln: number;
  costPln: number;
  status: 'nowe' | 'w_realizacji' | 'wyslane' | 'zakonczone' | 'anulowane';
  createdAt: string;
}

export interface MarketingCampaign {
  id: string;
  companyId: string;
  name: string;
  channel: 'Google Ads' | 'Meta Ads' | 'E-mail' | 'SEO lokalne' | 'Treści' | 'Inne';
  budgetPln: number;
  spentPln: number;
  leadsCount: number;
  status: 'szkic' | 'czeka_na_zgode' | 'aktywna' | 'zatrzymana' | 'zakonczona';
  objective: string;
  copyDraft: string;
  startDate: string;
  endDate: string;
  createdAt: string;
}

export type SocialPlatformId =
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'linkedin'
  | 'youtube'
  | 'pinterest'
  | 'google_business';

export interface SocialPost {
  id: string;
  companyId: string;
  platform: SocialPlatformId;
  title: string;
  content: string;
  mediaNote: string;
  graphicPreviewUrl?: string;
  graphicFormatLabel?: string;
  scheduledDate: string;
  status: 'szkic' | 'czeka_na_zgode' | 'zatwierdzony' | 'opublikowany_recznie' | 'opublikowany_api';
  createdAt: string;
}

export type SupportChannel = 'email' | 'formularz' | 'czat' | 'sms';

export interface SupportMessage {
  id: string;
  sender: 'klient' | 'firma' | 'ai_szkic';
  text: string;
  createdAt: string;
}

export interface SupportThread {
  id: string;
  companyId: string;
  channel: SupportChannel;
  customerName: string;
  customerContact: string;
  subject: string;
  status: 'otwarte' | 'czeka_na_zgode' | 'rozwiazane';
  messages: SupportMessage[];
  updatedAt: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  companyId: string;
  category: string;
  description: string;
  amountPln: number;
  date: string;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  companyId: string;
  name: string;
  triggerEvent: string;
  conditionLabel: string;
  actionType: string;
  actionDetail: string;
  requiresApproval: boolean;
  active: boolean;
  runsCount: number;
  lastRunAt: string | null;
  createdAt: string;
}

export interface ApprovalItem {
  id: string;
  companyId: string;
  agentId: AgentId;
  category: ApprovalCategory;
  title: string;
  summary: string;
  exactPayload: string;
  payloadHash: string;
  version: number;
  status: 'oczekuje' | 'zatwierdzone' | 'odrzucone' | 'uniewaznione';
  approvedHash: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  companyId: string;
  actor: string;
  actorType: 'uzytkownik' | 'agent_ai' | 'system' | 'admin';
  action: string;
  category: string;
  details: string;
  payloadHash?: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  agentId: AgentId;
  text: string;
  suggestedDelegations?: {
    targetAgentId: AgentId;
    taskTitle: string;
    reason: string;
  }[];
  suggestedApproval?: {
    category: ApprovalCategory;
    title: string;
    exactPayload: string;
  };
  providerLabel?: string;
  createdAt: string;
}

export interface AgentWorkEntry {
  id: string;
  companyId: string;
  agentId: AgentId;
  title: string;
  summary: string;
  status: 'wykonane' | 'przekazane' | 'czeka_na_zgode';
  createdAt: string;
}

export interface PlatformSettings {
  founderLimit: number;
  founderPricePln: number;
  standardPricePln: number;
  globalAiEmergencyStop: boolean;
  defaultAiMonthlyLimit: number;
  activeProviderId: string;
}

export interface CompanyWorkspaceData {
  contacts: CrmContact[];
  tasks: CrmTask[];
  products: ProductOrService[];
  deals: SalesDeal[];
  offers: SalesOffer[];
  orders: SalesOrder[];
  campaigns: MarketingCampaign[];
  socialPosts: SocialPost[];
  supportThreads: SupportThread[];
  expenses: ExpenseRecord[];
  automations: AutomationRule[];
  approvals: ApprovalItem[];
  auditLogs: AuditLogEntry[];
  chatsByAgent: Partial<Record<AgentId, ChatMessageItem[]>>;
  agentWorkLog: AgentWorkEntry[];
}

export interface PlatformStore {
  version: number;
  companies: CompanyProfile[];
  activeCompanyId: string | null;
  workspaces: Record<string, CompanyWorkspaceData>;
  settings: PlatformSettings;
}

export interface ApiAiStatus {
  geminiConfigured: boolean;
  activeProvider: string;
  modelName: string;
  providers: {
    id: string;
    name: string;
    type: 'cloud' | 'local' | 'planned';
    status: 'active' | 'available' | 'planned';
    pricingNote: string;
    description: string;
  }[];
}
