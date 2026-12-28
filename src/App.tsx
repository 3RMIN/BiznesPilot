import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  Briefcase,
  CreditCard,
  GitBranch,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  Server,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AI_AGENTS, createEmptyWorkspace } from './shared/catalogs.ts';
import type {
  AgentId,
  ApiAiStatus,
  ApprovalCategory,
  ApprovalItem,
  AuditLogEntry,
  AutomationRule,
  ChatMessageItem,
  CompanyProfile,
  CompanyWorkspaceData,
  CrmContact,
  CrmTask,
  ExpenseRecord,
  MarketingCampaign,
  ModuleId,
  PlatformSettings,
  PlatformStore,
  ProductOrService,
  SalesDeal,
  SalesOffer,
  SalesOrder,
  SocialPost,
  SupportThread,
} from './shared/types.ts';
import {
  fetchAiStatus,
  fetchCurrentUser,
  fetchPublicStats,
  fetchServerWorkspace,
  logoutUser,
  saveServerWorkspace,
  type AuthUser,
} from './utils/api.ts';
import {
  createId,
  ensureWorkspace,
  getDefaultStore,
  loadStore,
  saveStore,
  sha256Hex,
} from './utils/storage.ts';
import { parseCompanyBackupJson } from './utils/exportImport.ts';
import { AdminModule } from './components/AdminModule.tsx';
import { AgentsModule } from './components/AgentsModule.tsx';
import { AnalyticsModule } from './components/AnalyticsModule.tsx';
import { ApprovalsModule } from './components/ApprovalsModule.tsx';
import { AutomationsModule } from './components/AutomationsModule.tsx';
import { BillingAndDocsModule } from './components/BillingAndDocsModule.tsx';
import { BrandMark } from './components/BrandMark.tsx';
import { ChatModule } from './components/ChatModule.tsx';
import { CompanySettingsModule } from './components/CompanySettingsModule.tsx';
import { CrmModule } from './components/CrmModule.tsx';
import { DashboardModule } from './components/DashboardModule.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { MarketingSocialModule } from './components/MarketingSocialModule.tsx';
import { OnboardingView } from './components/OnboardingView.tsx';
import { SalesModule } from './components/SalesModule.tsx';
import { SupportEcommerceModule } from './components/SupportEcommerceModule.tsx';
import { Button } from './components/ui.tsx';

const NAV_GROUPS: {
  label: string;
  items: { id: ModuleId; label: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    label: 'Główne',
    items: [
      { id: 'dashboard', label: 'Pulpit', icon: LayoutDashboard },
      { id: 'agents', label: 'Agenci AI', icon: Bot },
      { id: 'chat', label: 'Czat AI', icon: MessageSquare },
    ],
  },
  {
    label: 'Operacje',
    items: [
      { id: 'crm', label: 'CRM', icon: Users },
      { id: 'sales', label: 'Sprzedaż', icon: Briefcase },
      { id: 'marketing', label: 'Marketing', icon: Megaphone },
      { id: 'social', label: 'Social Media', icon: Share2 },
      { id: 'support', label: 'Obsługa klienta', icon: Inbox },
      { id: 'ecommerce', label: 'E-commerce', icon: ShoppingBag },
    ],
  },
  {
    label: 'Kontrola i rozwój',
    items: [
      { id: 'analytics', label: 'Analityka', icon: BarChart3 },
      { id: 'automations', label: 'Automatyzacje', icon: GitBranch },
      { id: 'approvals', label: 'Zatwierdzenia', icon: ShieldCheck },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'settings', label: 'Ustawienia firmy', icon: Settings },
      { id: 'billing', label: 'Subskrypcja i RODO', icon: CreditCard },
      { id: 'architecture', label: 'Architektura i plan', icon: Server },
      { id: 'admin', label: 'Administrator', icon: Lock },
    ],
  },
];

const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: 'Pulpit',
  agents: 'Agenci AI',
  chat: 'Czat AI',
  crm: 'CRM',
  sales: 'Sprzedaż',
  marketing: 'Marketing',
  social: 'Social Media',
  support: 'Obsługa klienta',
  ecommerce: 'E-commerce',
  analytics: 'Analityka',
  automations: 'Automatyzacje',
  approvals: 'Zatwierdzenia',
  settings: 'Ustawienia firmy',
  billing: 'Subskrypcja i RODO',
  architecture: 'Architektura i plan',
  admin: 'Administrator',
};

export default function App() {
  const [store, setStore] = useState<PlatformStore>(() => getDefaultStore());
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [serverFounderRemaining, setServerFounderRemaining] = useState(20);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [chatAgentId, setChatAgentId] = useState<AgentId>('manager');
  const [chatStarterPrompt, setChatStarterPrompt] = useState<string | undefined>(undefined);
  const [aiStatus, setAiStatus] = useState<ApiAiStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // Admin Bearer token lives strictly in React state memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Boot public stats + existing server session
  useEffect(() => {
    let active = true;
    fetchPublicStats()
      .then((s) => {
        if (active) setServerFounderRemaining(s.founderSlotsRemaining);
      })
      .catch(() => {});

    fetchCurrentUser()
      .then(async (session) => {
        if (!active) return;
        if (session.authenticated && session.user) {
          setAuthUser(session.user);
          const remote = await fetchServerWorkspace<PlatformStore>();
          if (!active) return;
          if (remote && Array.isArray(remote.companies)) {
            const defaults = getDefaultStore();
            setStore({
              version: 1,
              companies: remote.companies,
              activeCompanyId:
                remote.activeCompanyId && remote.companies.some((c) => c.id === remote.activeCompanyId)
                  ? remote.activeCompanyId
                  : remote.companies[0]?.id ?? null,
              workspaces: remote.workspaces ?? {},
              settings: { ...defaults.settings, ...(remote.settings ?? {}) },
            });
          } else {
            // Migrate any pre-existing local browser data cleanly into the signed-in account
            const local = loadStore();
            setStore(local.companies.length > 0 ? local : getDefaultStore());
          }
          setWorkspaceReady(true);
        }
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Debounced server persistence + local mirror only when authenticated and loaded
  useEffect(() => {
    if (!authUser || !workspaceReady) return;
    saveStore(store);
    const timer = window.setTimeout(() => {
      void saveServerWorkspace(store).catch(() => {});
    }, 650);
    return () => window.clearTimeout(timer);
  }, [store, authUser, workspaceReady]);

  useEffect(() => {
    let active = true;
    fetchAiStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {
        if (active) setAiStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3600);
  }, []);

  const activeCompany =
    store.companies.find((c) => c.id === store.activeCompanyId) ?? store.companies[0] ?? null;

  const activeWorkspace: CompanyWorkspaceData = activeCompany
    ? ensureWorkspace(store.workspaces, activeCompany.id)
    : createEmptyWorkspace();

  const founderSlotsRemaining = Math.max(
    0,
    store.settings.founderLimit - store.companies.length
  );

  const appendAudit = useCallback(
    (
      ws: CompanyWorkspaceData,
      companyId: string,
      entry: Omit<AuditLogEntry, 'id' | 'companyId' | 'createdAt'>
    ): CompanyWorkspaceData => ({
      ...ws,
      auditLogs: [
        {
          id: createId('log'),
          companyId,
          createdAt: new Date().toISOString(),
          ...entry,
        },
        ...ws.auditLogs,
      ].slice(0, 300),
    }),
    []
  );

  const mutateActiveWorkspace = useCallback(
    (updater: (ws: CompanyWorkspaceData, company: CompanyProfile) => CompanyWorkspaceData) => {
      setStore((prev) => {
        const company =
          prev.companies.find((c) => c.id === prev.activeCompanyId) ?? prev.companies[0];
        if (!company) return prev;
        const currentWs = ensureWorkspace(prev.workspaces, company.id);
        const nextWs = updater(currentWs, company);
        return {
          ...prev,
          workspaces: {
            ...prev.workspaces,
            [company.id]: nextWs,
          },
        };
      });
    },
    []
  );

  const mutateActiveCompany = useCallback(
    (updater: (company: CompanyProfile) => CompanyProfile) => {
      setStore((prev) => {
        const targetId = prev.activeCompanyId ?? prev.companies[0]?.id;
        if (!targetId) return prev;
        return {
          ...prev,
          companies: prev.companies.map((c) =>
            c.id === targetId ? updater({ ...c, updatedAt: new Date().toISOString() }) : c
          ),
        };
      });
    },
    []
  );

  const createApprovalItem = useCallback(
    async (
      agentId: AgentId,
      category: ApprovalCategory,
      title: string,
      summary: string,
      exactPayload: string
    ) => {
      if (!activeCompany) return;
      const hash = await sha256Hex(exactPayload);
      const now = new Date().toISOString();
      const agent = AI_AGENTS.find((a) => a.id === agentId);
      const item: ApprovalItem = {
        id: createId('apr'),
        companyId: activeCompany.id,
        agentId,
        category,
        title,
        summary,
        exactPayload,
        payloadHash: hash,
        version: 1,
        status: 'oczekuje',
        approvedHash: null,
        decidedBy: null,
        decidedAt: null,
        decisionNote: '',
        createdAt: now,
        updatedAt: now,
      };
      mutateActiveWorkspace((ws, cmp) =>
        appendAudit(
          {
            ...ws,
            approvals: [item, ...ws.approvals],
            agentWorkLog: [
              {
                id: createId('wrk'),
                companyId: cmp.id,
                agentId,
                title,
                summary: 'Wysłano do Centrum Zatwierdzeń',
                status: 'czeka_na_zgode',
                createdAt: now,
              },
              ...ws.agentWorkLog,
            ],
          },
          cmp.id,
          {
            actor: agent?.name ?? agentId,
            actorType: 'agent_ai',
            action: `Utworzono wniosek o zatwierdzenie: ${title}`,
            category: 'Zatwierdzenia',
            details: `Wersja v1`,
            payloadHash: hash,
          }
        )
      );
      notify('Dodano operację do Centrum Zatwierdzeń (SHA-256).');
    },
    [activeCompany, appendAudit, mutateActiveWorkspace, notify]
  );

  function handleOnboardingComplete(company: CompanyProfile, initialProducts: ProductOrService[]) {
    const emptyWs = createEmptyWorkspace();
    const withProducts: CompanyWorkspaceData = {
      ...emptyWs,
      products: initialProducts,
      auditLogs: [
        {
          id: createId('log'),
          companyId: company.id,
          actor: company.ownerName,
          actorType: 'uzytkownik',
          action: 'Utworzono przestrzeń firmy',
          category: 'Konto i konfiguracja',
          details: `Plan: ${company.planTier === 'founder' ? 'Założycielski' : 'Standardowy'} (${company.planPricePln.toFixed(2)} zł/mies.)`,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    setStore((prev) => ({
      ...prev,
      companies: [...prev.companies, company],
      activeCompanyId: company.id,
      workspaces: {
        ...prev.workspaces,
        [company.id]: withProducts,
      },
    }));
    setCreatingCompany(false);
    setActiveModule('dashboard');
    notify(`Utworzono firmę: ${company.name}`);
  }

  function handleNavigate(module: ModuleId) {
    setActiveModule(module);
    setMobileNavOpen(false);
  }

  function handleOpenAgentChat(agentId: AgentId, starterPrompt?: string) {
    setChatAgentId(agentId);
    setChatStarterPrompt(starterPrompt);
    setActiveModule('chat');
    setMobileNavOpen(false);
  }

  function handleToggleEmergencyStop() {
    if (!activeCompany) return;
    const nextState = !activeCompany.emergencyStop;
    mutateActiveCompany((c) => ({ ...c, emergencyStop: nextState }));
    mutateActiveWorkspace((ws, cmp) =>
      appendAudit(ws, cmp.id, {
        actor: cmp.ownerName,
        actorType: 'uzytkownik',
        action: nextState
          ? 'Włączono zatrzymanie awaryjne agentów AI'
          : 'Wznowiono pracę agentów AI',
        category: 'Bezpieczeństwo',
        details: nextState ? 'Blokada zapytań AI i automatyzacji firmy' : 'Agenci mogą ponownie pracować',
      })
    );
    notify(nextState ? 'Zatrzymano awaryjnie agentów AI.' : 'Wznowiono pracę agentów AI.');
  }

  function handleDelegateTask(agentId: AgentId, title: string, summary: string) {
    const agent = AI_AGENTS.find((a) => a.id === agentId);
    const now = new Date().toISOString();
    mutateActiveWorkspace((ws, cmp) =>
      appendAudit(
        {
          ...ws,
          agentWorkLog: [
            {
              id: createId('wrk'),
              companyId: cmp.id,
              agentId,
              title,
              summary: summary || 'Zadanie przekazane ręcznie',
              status: 'przekazane',
              createdAt: now,
            },
            ...ws.agentWorkLog,
          ],
          tasks: [
            {
              id: createId('tsk'),
              companyId: cmp.id,
              title: `[${agent?.name ?? agentId}] ${title}`,
              dueDate: '',
              priority: 'sredni',
              assignedTo: agent?.name ?? agentId,
              status: 'do_zrobienia',
              createdAt: now,
            },
            ...ws.tasks,
          ],
        },
        cmp.id,
        {
          actor: cmp.ownerName,
          actorType: 'uzytkownik',
          action: `Przekazano zadanie do: ${agent?.name ?? agentId}`,
          category: 'Agenci AI',
          details: title,
        }
      )
    );
    notify(`Przekazano zadanie do: ${agent?.name ?? agentId}`);
  }

  function handleDecideApproval(
    itemId: string,
    decision: 'zatwierdzone' | 'odrzucone',
    note: string
  ) {
    mutateActiveWorkspace((ws, cmp) => {
      const target = ws.approvals.find((a) => a.id === itemId);
      if (!target) return ws;
      const now = new Date().toISOString();
      return appendAudit(
        {
          ...ws,
          approvals: ws.approvals.map((a) =>
            a.id === itemId
              ? {
                  ...a,
                  status: decision,
                  approvedHash: decision === 'zatwierdzone' ? a.payloadHash : null,
                  decidedBy: cmp.ownerName,
                  decidedAt: now,
                  decisionNote: note.trim(),
                  updatedAt: now,
                }
              : a
          ),
        },
        cmp.id,
        {
          actor: cmp.ownerName,
          actorType: 'uzytkownik',
          action:
            decision === 'zatwierdzone'
              ? `Zatwierdzono wersję v${target.version}: ${target.title}`
              : `Odrzucono: ${target.title}`,
          category: 'Zatwierdzenia',
          details: note.trim() || 'Decyzja właściciela',
          payloadHash: target.payloadHash,
        }
      );
    });
    notify(decision === 'zatwierdzone' ? 'Zatwierdzono dokładną wersję (SHA-256).' : 'Odrzucono operację.');
  }

  async function handleEditApprovalPayload(itemId: string, newPayload: string) {
    const newHash = await sha256Hex(newPayload);
    const now = new Date().toISOString();
    mutateActiveWorkspace((ws, cmp) => {
      const target = ws.approvals.find((a) => a.id === itemId);
      if (!target) return ws;
      return appendAudit(
        {
          ...ws,
          approvals: ws.approvals.map((a) =>
            a.id === itemId
              ? {
                  ...a,
                  exactPayload: newPayload,
                  payloadHash: newHash,
                  version: a.version + 1,
                  status: 'oczekuje',
                  approvedHash: null,
                  decidedAt: null,
                  decidedBy: null,
                  updatedAt: now,
                }
              : a
          ),
        },
        cmp.id,
        {
          actor: cmp.ownerName,
          actorType: 'uzytkownik',
          action: `Zmieniono treść operacji (v${target.version + 1}): ${target.title}`,
          category: 'Zatwierdzenia',
          details: 'Poprzednia zgoda unieważniona — nowy skrót SHA-256',
          payloadHash: newHash,
        }
      );
    });
    notify('Zapisano nową wersję — wygenerowano nowy skrót SHA-256.');
  }

  function handleRunAutomationTest(rule: AutomationRule) {
    const now = new Date().toISOString();
    mutateActiveWorkspace((ws, cmp) =>
      appendAudit(
        {
          ...ws,
          automations: ws.automations.map((a) =>
            a.id === rule.id ? { ...a, runsCount: a.runsCount + 1, lastRunAt: now } : a
          ),
        },
        cmp.id,
        {
          actor: 'Silnik automatyzacji',
          actorType: 'system',
          action: `Test scenariusza: ${rule.name}`,
          category: 'Automatyzacje',
          details: rule.actionDetail,
        }
      )
    );
    if (rule.requiresApproval) {
      void createApprovalItem(
        'manager',
        'wiadomosc_do_klienta',
        `Automatyzacja: ${rule.name}`,
        `Uruchomienie testowe reguły (${rule.conditionLabel}).`,
        `Scenariusz: ${rule.name}\nZdarzenie: ${rule.triggerEvent}\nDziałanie: ${rule.actionDetail}`
      );
    } else {
      notify(`Wykonano test scenariusza: ${rule.name}`);
    }
  }

  async function handleAuthenticated(user: AuthUser, isNewRegistration: boolean) {
    setAuthModalOpen(false);
    setAuthUser(user);
    setWorkspaceReady(false);
    const remote = await fetchServerWorkspace<PlatformStore>();
    if (remote && Array.isArray(remote.companies) && remote.companies.length > 0) {
      const defaults = getDefaultStore();
      setStore({
        version: 1,
        companies: remote.companies,
        activeCompanyId:
          remote.activeCompanyId && remote.companies.some((c) => c.id === remote.activeCompanyId)
            ? remote.activeCompanyId
            : remote.companies[0]?.id ?? null,
        workspaces: remote.workspaces ?? {},
        settings: { ...defaults.settings, ...(remote.settings ?? {}) },
      });
      notify(`Zalogowano jako ${user.email}`);
    } else {
      const local = loadStore();
      if (!isNewRegistration && local.companies.length > 0) {
        setStore(local);
        notify('Przeniesiono dane firmowe z tej przeglądarki na Twoje konto.');
      } else {
        setStore(getDefaultStore());
        if (local.companies.length > 0 && isNewRegistration) {
          setStore(local);
          notify('Utworzono konto i zachowano roboczą firmę z tej przeglądarki.');
        } else {
          notify(`Witaj, ${user.name}! Skonfiguruj swoją pierwszą firmę.`);
        }
      }
    }
    setWorkspaceReady(true);
    setActiveModule('dashboard');
  }

  async function handleLogout() {
    await logoutUser().catch(() => {});
    saveStore(getDefaultStore());
    setAuthUser(null);
    setWorkspaceReady(false);
    setCreatingCompany(false);
    setAdminToken(null);
    setStore(getDefaultStore());
    fetchPublicStats()
      .then((s) => setServerFounderRemaining(s.founderSlotsRemaining))
      .catch(() => {});
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#17181C] flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <BrandMark inverted />
          <p className="text-[13px] text-[#9BA1AE]">Ładowanie platformy…</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <>
        <LandingPage
          founderSlotsRemaining={serverFounderRemaining}
          onOpenAuth={(mode) => {
            setAuthModalMode(mode);
            setAuthModalOpen(true);
          }}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(u, isNew) => void handleAuthenticated(u, isNew)}
        />
      </>
    );
  }

  // Show onboarding when signed-in user has no company yet or clicks "Dodaj kolejną firmę"
  if (!activeCompany || creatingCompany) {
    return (
      <OnboardingView
        existingCompanies={store.companies}
        founderSlotsRemaining={Math.min(founderSlotsRemaining, serverFounderRemaining)}
        onComplete={handleOnboardingComplete}
        onCancel={activeCompany ? () => setCreatingCompany(false) : undefined}
        onSelectExisting={(id) => {
          setStore((prev) => ({ ...prev, activeCompanyId: id }));
          setCreatingCompany(false);
        }}
      />
    );
  }

  const pendingApprovalsCount = activeWorkspace.approvals.filter(
    (a) => a.status === 'oczekuje'
  ).length;
  const aiHalted = activeCompany.emergencyStop || store.settings.globalAiEmergencyStop;

  return (
    <div className="min-h-screen flex bg-[#F6F7F8] text-[#17181C]">
      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dark Graphite Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[252px] bg-[#17181C] text-[#D4D7DD] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-[56px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <BrandMark inverted />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Zamknij menu"
            className="lg:hidden p-1.5 rounded-lg text-[#C5C8CE] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-[#8A8F9A]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2C3039] text-white'
                          : 'text-[#C5C8CE] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-white bg-[#B91C1C] px-1.5 py-0.5 rounded">
                          {pendingApprovalsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
          <button
            type="button"
            onClick={() => setCreatingCompany(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/15 text-[13px] font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Dodaj kolejną firmę
          </button>
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <span className="text-[11px] text-[#9BA1AE] truncate" title={authUser.email}>
              {authUser.email}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4D7DD] hover:text-white shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Wyloguj
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean single-row top bar */}
        <header className="h-[56px] sticky top-0 z-30 bg-white border-b border-[#E4E6EA] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Otwórz menu"
              className="lg:hidden p-1.5 rounded-lg text-[#4A4F5A] hover:bg-[#EFF0F2] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-[13px] text-[#646872] hidden sm:inline whitespace-nowrap">
              BiznesPilot AI
            </span>
            <span className="text-[#C5C8CE] hidden sm:inline">/</span>
            <span className="text-[14px] font-semibold text-[#17181C] truncate">
              {MODULE_LABELS[activeModule]}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Wybierz aktywną firmę"
              value={activeCompany.id}
              onChange={(e) => {
                setStore((prev) => ({ ...prev, activeCompanyId: e.target.value }));
                setActiveModule('dashboard');
              }}
              className="max-w-[140px] sm:max-w-[210px] rounded-lg border border-[#E4E6EA] bg-[#F6F7F8] px-2.5 py-1.5 text-[13px] font-medium text-[#17181C] focus:border-[#17181C] focus:outline-none truncate"
            >
              {store.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <Button
              size="sm"
              variant={aiHalted ? 'primary' : 'danger'}
              onClick={handleToggleEmergencyStop}
              disabled={store.settings.globalAiEmergencyStop}
              title={
                store.settings.globalAiEmergencyStop
                  ? 'Globalne zatrzymanie włączone przez administratora'
                  : undefined
              }
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {aiHalted ? 'Wznów AI' : 'Stop AI'}
              </span>
            </Button>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeCompany.blocked && activeModule !== 'admin' && activeModule !== 'billing' ? (
            <div className="max-w-lg mx-auto mt-12 p-8 bg-white border border-[#FECACA] rounded-xl text-center space-y-4">
              <ShieldAlert className="w-8 h-8 text-[#B91C1C] mx-auto" />
              <h1 className="text-[20px] font-bold text-[#17181C]">Konto firmy jest zablokowane</h1>
              <p className="text-[14px] text-[#646872]">
                Dostęp do tej przestrzeni roboczej został wstrzymany przez administratora platformy. Nadal masz prawo do eksportu danych RODO.
              </p>
              <Button variant="secondary" onClick={() => setActiveModule('billing')}>
                Przejdź do RODO i subskrypcji
              </Button>
            </div>
          ) : (
            <>
              {activeModule === 'dashboard' && (
                <DashboardModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  aiStatus={aiStatus}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onNavigate={handleNavigate}
                  onOpenAgentChat={handleOpenAgentChat}
                />
              )}

              {activeModule === 'agents' && (
                <AgentsModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  onToggleAgent={(agentId) => {
                    mutateActiveCompany((c) => ({
                      ...c,
                      enabledAgents: c.enabledAgents.includes(agentId)
                        ? c.enabledAgents.filter((a) => a !== agentId)
                        : [...c.enabledAgents, agentId],
                    }));
                  }}
                  onOpenChat={(agentId) => handleOpenAgentChat(agentId)}
                  onDelegateTask={handleDelegateTask}
                />
              )}

              {activeModule === 'chat' && (
                <ChatModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  aiStatus={aiStatus}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  initialAgentId={chatAgentId}
                  initialPrompt={chatStarterPrompt}
                  onConsumeInitialPrompt={() => setChatStarterPrompt(undefined)}
                  onSaveMessage={(agentId: AgentId, message: ChatMessageItem) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      chatsByAgent: {
                        ...ws.chatsByAgent,
                        [agentId]: [...(ws.chatsByAgent[agentId] ?? []), message],
                      },
                    }));
                  }}
                  onClearHistory={(agentId: AgentId) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit(
                        {
                          ...ws,
                          chatsByAgent: {
                            ...ws.chatsByAgent,
                            [agentId]: [],
                          },
                        },
                        cmp.id,
                        {
                          actor: cmp.ownerName,
                          actorType: 'uzytkownik',
                          action: `Wyczyszczono historię czatu z agentem: ${agentId}`,
                          category: 'Prywatność',
                          details: 'Usunięto lokalną historię wątku',
                        }
                      )
                    );
                    notify('Wyczyszczono historię rozmowy.');
                  }}
                  onToggleMemory={() => {
                    mutateActiveCompany((c) => ({ ...c, aiMemoryEnabled: !c.aiMemoryEnabled }));
                  }}
                  onDelegateTask={handleDelegateTask}
                  onSendToApproval={createApprovalItem}
                  onIncrementAiUsage={() => {
                    mutateActiveCompany((c) => ({
                      ...c,
                      aiRequestsUsed: c.aiRequestsUsed + 1,
                    }));
                  }}
                />
              )}

              {activeModule === 'crm' && (
                <CrmModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  onAddContact={(contact: CrmContact) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, contacts: [contact, ...ws.contacts] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Dodano klienta CRM: ${contact.fullName}`,
                        category: 'CRM',
                        details: contact.segment,
                      })
                    );
                    notify('Dodano klienta do CRM.');
                  }}
                  onUpdateContact={(updated: CrmContact) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      contacts: ws.contacts.map((c) => (c.id === updated.id ? updated : c)),
                    }));
                  }}
                  onRequestDeleteContact={(contact: CrmContact) => {
                    void createApprovalItem(
                      'crm',
                      'usuniecie_danych',
                      `Usunięcie kontaktu CRM: ${contact.fullName}`,
                      'Usuwanie danych wymaga zatwierdzenia zgodnie z zasadami kontrolowanej autonomii i RODO.',
                      `ID kontaktu: ${contact.id}\nImię i nazwisko: ${contact.fullName}\nE-mail: ${contact.email || 'brak'}\nFirma: ${contact.businessName || 'brak'}`
                    );
                  }}
                  onAddTask={(task: CrmTask) => {
                    mutateActiveWorkspace((ws) => ({ ...ws, tasks: [task, ...ws.tasks] }));
                    notify('Dodano zadanie CRM.');
                  }}
                  onToggleTaskStatus={(taskId: string) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      tasks: ws.tasks.map((t) =>
                        t.id === taskId
                          ? { ...t, status: t.status === 'gotowe' ? 'do_zrobienia' : 'gotowe' }
                          : t
                      ),
                    }));
                  }}
                  onDeleteTask={(taskId: string) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      tasks: ws.tasks.filter((t) => t.id !== taskId),
                    }));
                  }}
                />
              )}

              {activeModule === 'sales' && (
                <SalesModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onAddDeal={(deal: SalesDeal) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, deals: [deal, ...ws.deals] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Nowa szansa sprzedaży: ${deal.title}`,
                        category: 'Sprzedaż',
                        details: `${deal.valuePln.toFixed(2)} zł`,
                      })
                    );
                    notify('Dodano szansę do lejka.');
                  }}
                  onUpdateDealStage={(dealId, stage) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      deals: ws.deals.map((d) => (d.id === dealId ? { ...d, stage } : d)),
                    }));
                  }}
                  onAddOffer={(offer: SalesOffer) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, offers: [offer, ...ws.offers] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Utworzono szkic oferty: ${offer.number}`,
                        category: 'Sprzedaż',
                        details: offer.clientName,
                      })
                    );
                    notify(`Zapisano szkic oferty ${offer.number}.`);
                  }}
                  onAddProduct={(product: ProductOrService) => {
                    mutateActiveWorkspace((ws) => ({ ...ws, products: [product, ...ws.products] }));
                    notify('Dodano pozycję do katalogu.');
                  }}
                  onAddOrder={(order: SalesOrder) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, orders: [order, ...ws.orders] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Zarejestrowano zamówienie: ${order.number}`,
                        category: 'Sprzedaż',
                        details: `${order.totalGrossPln.toFixed(2)} zł brutto`,
                      })
                    );
                    notify(`Zapisano zamówienie ${order.number}.`);
                  }}
                  onUpdateOrderStatus={(orderId, status) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      orders: ws.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
                    }));
                  }}
                  onSendToApproval={createApprovalItem}
                  onIncrementAiUsage={() => {
                    mutateActiveCompany((c) => ({ ...c, aiRequestsUsed: c.aiRequestsUsed + 1 }));
                  }}
                />
              )}

              {(activeModule === 'marketing' || activeModule === 'social') && (
                <MarketingSocialModule
                  mode={activeModule}
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onAddCampaign={(campaign: MarketingCampaign) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, campaigns: [campaign, ...ws.campaigns] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Dodano szkic kampanii: ${campaign.name}`,
                        category: 'Marketing',
                        details: campaign.channel,
                      })
                    );
                    notify('Zapisano szkic kampanii.');
                  }}
                  onUpdateCampaignStatus={(campaignId, status) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      campaigns: ws.campaigns.map((c) =>
                        c.id === campaignId ? { ...c, status } : c
                      ),
                    }));
                  }}
                  onDeleteCampaign={(campaignId) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      campaigns: ws.campaigns.filter((c) => c.id !== campaignId),
                    }));
                    notify('Usunięto kampanię.');
                  }}
                  onAddSocialPost={(post: SocialPost) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, socialPosts: [post, ...ws.socialPosts] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Zaplanowano szkic posta: ${post.title}`,
                        category: 'Social Media',
                        details: post.platform,
                      })
                    );
                    notify('Dodano szkic publikacji do kolejki.');
                  }}
                  onUpdateSocialPostStatus={(postId, status) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      socialPosts: ws.socialPosts.map((p) =>
                        p.id === postId ? { ...p, status } : p
                      ),
                    }));
                  }}
                  onDeleteSocialPost={(postId) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      socialPosts: ws.socialPosts.filter((p) => p.id !== postId),
                    }));
                    notify('Usunięto szkic publikacji.');
                  }}
                  onSendToApproval={createApprovalItem}
                  onIncrementAiUsage={() => {
                    mutateActiveCompany((c) => ({ ...c, aiRequestsUsed: c.aiRequestsUsed + 1 }));
                  }}
                />
              )}

              {(activeModule === 'support' || activeModule === 'ecommerce') && (
                <SupportEcommerceModule
                  mode={activeModule}
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onAddThread={(thread: SupportThread) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      supportThreads: [thread, ...ws.supportThreads],
                    }));
                    notify('Zarejestrowano zgłoszenie klienta.');
                  }}
                  onUpdateThread={(thread: SupportThread) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      supportThreads: ws.supportThreads.map((t) =>
                        t.id === thread.id ? thread : t
                      ),
                    }));
                  }}
                  onAddProduct={(product: ProductOrService) => {
                    mutateActiveWorkspace((ws) => ({ ...ws, products: [product, ...ws.products] }));
                    notify('Dodano produkt.');
                  }}
                  onSendToApproval={createApprovalItem}
                  onIncrementAiUsage={() => {
                    mutateActiveCompany((c) => ({ ...c, aiRequestsUsed: c.aiRequestsUsed + 1 }));
                  }}
                />
              )}

              {activeModule === 'analytics' && (
                <AnalyticsModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onAddExpense={(expense: ExpenseRecord) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, expenses: [expense, ...ws.expenses] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Zapisano koszt: ${expense.description}`,
                        category: 'Analityka',
                        details: `${expense.amountPln.toFixed(2)} zł`,
                      })
                    );
                    notify('Dodano koszt operacyjny.');
                  }}
                  onDeleteExpense={(expenseId) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      expenses: ws.expenses.filter((e) => e.id !== expenseId),
                    }));
                    notify('Usunięto koszt.');
                  }}
                  onIncrementAiUsage={() => {
                    mutateActiveCompany((c) => ({ ...c, aiRequestsUsed: c.aiRequestsUsed + 1 }));
                  }}
                />
              )}

              {activeModule === 'automations' && (
                <AutomationsModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onAddRule={(rule: AutomationRule) => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit({ ...ws, automations: [rule, ...ws.automations] }, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: `Utworzono automatyzację: ${rule.name}`,
                        category: 'Automatyzacje',
                        details: rule.actionDetail,
                      })
                    );
                    notify(`Dodano regułę: ${rule.name}`);
                  }}
                  onToggleRule={(ruleId) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      automations: ws.automations.map((a) =>
                        a.id === ruleId ? { ...a, active: !a.active } : a
                      ),
                    }));
                  }}
                  onDeleteRule={(ruleId) => {
                    mutateActiveWorkspace((ws) => ({
                      ...ws,
                      automations: ws.automations.filter((a) => a.id !== ruleId),
                    }));
                    notify('Usunięto regułę automatyzacji.');
                  }}
                  onRunRuleTest={handleRunAutomationTest}
                />
              )}

              {activeModule === 'approvals' && (
                <ApprovalsModule
                  company={activeCompany}
                  workspace={activeWorkspace}
                  globalEmergencyStop={store.settings.globalAiEmergencyStop}
                  onToggleEmergencyStop={handleToggleEmergencyStop}
                  onDecideApproval={handleDecideApproval}
                  onEditApprovalPayload={handleEditApprovalPayload}
                />
              )}

              {activeModule === 'settings' && (
                <CompanySettingsModule
                  key={activeCompany.id}
                  company={activeCompany}
                  onSaveProfile={(updates) => {
                    mutateActiveCompany((c) => ({ ...c, ...updates }));
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit(ws, cmp.id, {
                        actor: updates.ownerName ?? cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: 'Zaktualizowano profil i ustawienia firmy',
                        category: 'Konto i konfiguracja',
                        details: `Branża: ${updates.industryId ?? cmp.industryId}`,
                      })
                    );
                    notify('Zapisano zmiany w profilu firmy.');
                  }}
                />
              )}

              {(activeModule === 'billing' || activeModule === 'architecture') && (
                <BillingAndDocsModule
                  mode={activeModule}
                  company={activeCompany}
                  workspace={activeWorkspace}
                  allCompaniesCount={store.companies.length}
                  settings={store.settings}
                  aiStatus={aiStatus}
                  onCancelSubscription={() => {
                    mutateActiveCompany((c) => ({ ...c, subscriptionStatus: 'cancelled' }));
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit(ws, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: 'Zrezygnowano z subskrypcji',
                        category: 'Subskrypcja',
                        details: 'Zachowano prawa wynikające z obowiązujących przepisów',
                      })
                    );
                    notify('Status subskrypcji zmieniony na anulowaną.');
                  }}
                  onExportData={() => {
                    mutateActiveWorkspace((ws, cmp) =>
                      appendAudit(ws, cmp.id, {
                        actor: cmp.ownerName,
                        actorType: 'uzytkownik',
                        action: 'Wyeksportowano dane firmy (RODO JSON)',
                        category: 'Prywatność',
                        details: 'Pełna kopia przestrzeni firmy',
                      })
                    );
                    notify('Pobrano eksport danych firmy (JSON).');
                  }}
                  onImportBackupText={(rawJson) => {
                    const { company: importedCompany, workspace: importedWorkspace } =
                      parseCompanyBackupJson(rawJson, store);
                    setStore((prev) => ({
                      ...prev,
                      companies: [...prev.companies, importedCompany],
                      activeCompanyId: importedCompany.id,
                      workspaces: {
                        ...prev.workspaces,
                        [importedCompany.id]: importedWorkspace,
                      },
                    }));
                    setActiveModule('dashboard');
                    notify(`Przywrócono firmę: ${importedCompany.name}`);
                  }}
                  onDeleteCompany={() => {
                    const idToDelete = activeCompany.id;
                    setStore((prev) => {
                      const remaining = prev.companies.filter((c) => c.id !== idToDelete);
                      const nextWorkspaces = { ...prev.workspaces };
                      delete nextWorkspaces[idToDelete];
                      return {
                        ...prev,
                        companies: remaining,
                        activeCompanyId: remaining[0]?.id ?? null,
                        workspaces: nextWorkspaces,
                      };
                    });
                    notify('Usunięto dane firmy.');
                  }}
                />
              )}

              {activeModule === 'admin' && (
                <AdminModule
                  companies={store.companies}
                  workspaces={store.workspaces}
                  settings={store.settings}
                  adminToken={adminToken}
                  onSetAdminToken={setAdminToken}
                  onUpdateSettings={(next: PlatformSettings) => {
                    setStore((prev) => ({ ...prev, settings: next }));
                    notify('Zapisano ustawienia platformy.');
                  }}
                  onToggleCompanyBlocked={(companyId) => {
                    setStore((prev) => ({
                      ...prev,
                      companies: prev.companies.map((c) =>
                        c.id === companyId ? { ...c, blocked: !c.blocked } : c
                      ),
                    }));
                    notify('Zaktualizowano status dostępu firmy.');
                  }}
                  onUpdateCompanyAiLimit={(companyId, limit) => {
                    setStore((prev) => ({
                      ...prev,
                      companies: prev.companies.map((c) =>
                        c.id === companyId ? { ...c, aiMonthlyLimit: limit } : c
                      ),
                    }));
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Transient toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg bg-[#17181C] text-white text-[13px] font-medium shadow-lg max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
