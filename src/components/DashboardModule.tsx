import { ArrowRight, MessageSquare, ShieldAlert } from 'lucide-react';
import { AI_AGENTS, APPROVAL_CATEGORY_LABELS, INDUSTRY_PROFILES } from '../shared/catalogs.ts';
import type {
  AgentId,
  ApiAiStatus,
  CompanyProfile,
  CompanyWorkspaceData,
  ModuleId,
} from '../shared/types.ts';
import { formatDateTime, formatPln } from '../utils/storage.ts';
import { Button, Card, MetaRow, SectionHeader } from './ui.tsx';

interface DashboardModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  aiStatus: ApiAiStatus | null;
  globalEmergencyStop: boolean;
  onNavigate: (module: ModuleId) => void;
  onOpenAgentChat: (agentId: AgentId, starterPrompt?: string) => void;
}

export function DashboardModule({
  company,
  workspace,
  aiStatus,
  globalEmergencyStop,
  onNavigate,
  onOpenAgentChat,
}: DashboardModuleProps) {
  const industry =
    INDUSTRY_PROFILES.find((i) => i.id === company.industryId) ?? INDUSTRY_PROFILES[9];

  const revenueGross = workspace.orders
    .filter((o) => o.status !== 'anulowane')
    .reduce((sum, o) => sum + o.totalGrossPln, 0);
  const openDealsValue = workspace.deals
    .filter((d) => d.stage !== 'wygrana' && d.stage !== 'przegrana')
    .reduce((sum, d) => sum + d.valuePln, 0);
  const openTasks = workspace.tasks.filter((t) => t.status !== 'gotowe');
  const pendingApprovals = workspace.approvals.filter((a) => a.status === 'oczekuje');
  const openThreads = workspace.supportThreads.filter((t) => t.status !== 'rozwiazane');
  const aiHalted = company.emergencyStop || globalEmergencyStop;

  const recentActivity = workspace.auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Pulpit — ${company.name}`}
        description={`${industry.name} · ${company.cityOrRegion || 'Polska'} · ${
          aiHalted
            ? 'Agenci AI zostali zatrzymani awaryjnie.'
            : aiStatus?.geminiConfigured
              ? `Aktywny dostawca: ${aiStatus.activeProvider}`
              : 'Tryb bez AI (dane i moduły firmy działają normalnie)'
        }`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate('crm')}>
              Dodaj klienta
            </Button>
            <Button onClick={() => onOpenAgentChat('manager')}>
              <MessageSquare className="w-4 h-4" />
              Otwórz czat z Menedżerem AI
            </Button>
          </>
        }
      />

      {aiHalted && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-[14px] font-semibold">Zatrzymanie awaryjne agentów AI jest aktywne</p>
              <p className="text-[13px] mt-0.5">
                {globalEmergencyStop
                  ? 'Wyłączenie globalne ustawione w Panelu Administratora.'
                  : 'Wywołania AI oraz automatyzacje tej firmy są wstrzymane. Możesz wznowić je przyciskiem na górnym pasku.'}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('approvals')}>
            Centrum kontroli
          </Button>
        </div>
      )}

      {/* Primary KPI row — strictly calculated from real user records */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Przychód ze sprzedaży (brutto)</p>
          <p className="mt-2 font-mono tabular-nums text-[26px] font-semibold text-[#17181C]">
            {formatPln(revenueGross)}
          </p>
          <p className="mt-1.5 text-[12px] text-[#646872]">
            Zamówienia: <span className="font-mono tabular-nums text-[#17181C]">{workspace.orders.length}</span>
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Wartość aktywnego lejka</p>
          <p className="mt-2 font-mono tabular-nums text-[26px] font-semibold text-[#17181C]">
            {formatPln(openDealsValue)}
          </p>
          <p className="mt-1.5 text-[12px] text-[#646872]">
            Otwarte szanse:{' '}
            <span className="font-mono tabular-nums text-[#17181C]">
              {workspace.deals.filter((d) => d.stage !== 'wygrana' && d.stage !== 'przegrana').length}
            </span>
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Klienci w CRM</p>
          <p className="mt-2 font-mono tabular-nums text-[26px] font-semibold text-[#17181C]">
            {workspace.contacts.length}
          </p>
          <p className="mt-1.5 text-[12px] text-[#646872]">
            Otwarte wątki obsługi:{' '}
            <span className="font-mono tabular-nums text-[#17181C]">{openThreads.length}</span>
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Oczekuje na zatwierdzenie</p>
          <p
            className={`mt-2 font-mono tabular-nums text-[26px] font-semibold ${
              pendingApprovals.length > 0 ? 'text-[#B91C1C]' : 'text-[#17181C]'
            }`}
          >
            {pendingApprovals.length}
          </p>
          <p className="mt-1.5 text-[12px] text-[#646872]">
            Otwarte zadania:{' '}
            <span className="font-mono tabular-nums text-[#17181C]">{openTasks.length}</span>
          </p>
        </Card>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Pending approvals */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E6EA]">
              <div>
                <h2 className="text-[16px] font-semibold text-[#17181C]">
                  Centrum zatwierdzeń
                </h2>
                <p className="text-[13px] text-[#646872] mt-0.5">
                  Działania wymagające Twojej zgody na dokładną wersję treści.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="text-[13px] font-medium text-[#17181C] hover:underline whitespace-nowrap cursor-pointer"
              >
                Zobacz wszystkie
              </button>
            </div>
            {pendingApprovals.length === 0 ? (
              <p className="py-6 text-[14px] text-[#646872]">
                Brak oczekujących operacji do zatwierdzenia. Każda publikacja, kampania, wydatek czy wiadomość do klienta utworzona przez AI pojawi się tutaj.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E6EA]">
                {pendingApprovals.slice(0, 4).map((item) => {
                  const agent = AI_AGENTS.find((a) => a.id === item.agentId);
                  return (
                    <div key={item.id} className="py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-[#17181C] truncate">
                          {item.title}
                        </p>
                        <MetaRow
                          items={[
                            APPROVAL_CATEGORY_LABELS[item.category],
                            agent?.name ?? item.agentId,
                            `SHA-256: ${item.payloadHash.slice(0, 10)}…`,
                          ]}
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onNavigate('approvals')}
                      >
                        Sprawdź
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent real audit log */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E4E6EA]">
              <h2 className="text-[16px] font-semibold text-[#17181C]">
                Ostatnia aktywność firmy i agentów
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="text-[13px] font-medium text-[#17181C] hover:underline whitespace-nowrap cursor-pointer"
              >
                Pełny dziennik
              </button>
            </div>
            {recentActivity.length === 0 ? (
              <p className="py-6 text-[14px] text-[#646872]">
                Brak zapisanych zdarzeń. Zacznij od dodania pierwszego klienta lub zadania dla agenta AI.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E6EA]">
                {recentActivity.map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <p className="text-[14px] text-[#17181C]">{log.action}</p>
                      <MetaRow items={[log.actor, log.category, log.details]} />
                    </div>
                    <span className="font-mono tabular-nums text-[12px] text-[#646872] shrink-0">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Industry recommendations & AI quick starts */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6">
            <h2 className="text-[16px] font-semibold text-[#17181C]">
              Rekomendacje dla: {industry.name}
            </h2>
            <p className="mt-1.5 text-[13px] text-[#646872] leading-relaxed">
              {industry.aiFocus}
            </p>
            <div className="mt-4 pt-4 border-t border-[#E4E6EA] space-y-2.5">
              <p className="text-[12px] font-medium text-[#646872]">
                Kluczowe wskaźniki branżowe
              </p>
              <ul className="space-y-1.5 text-[13px] text-[#17181C]">
                {industry.kpiHighlights.map((kpi) => (
                  <li key={kpi}>· {kpi}</li>
                ))}
              </ul>
            </div>
            <div className="mt-5 pt-4 border-t border-[#E4E6EA] space-y-2">
              <p className="text-[12px] font-medium text-[#646872]">
                Rozpocznij rozmowę z agentem
              </p>
              <button
                type="button"
                onClick={() =>
                  onOpenAgentChat(
                    'strategy',
                    `Przygotuj realistyczny plan 30 dni dla firmy ${company.name} w branży: ${industry.name}. Wskaż pierwsze kroki pozyskania klientów bez dużych kosztów.`
                  )
                }
                className="w-full text-left px-3.5 py-2.5 rounded-lg border border-[#E4E6EA] hover:border-[#17181C] transition-colors flex items-center justify-between gap-2 text-[13px] text-[#17181C] cursor-pointer"
              >
                <span>Plan rozwoju 30 dni dla branży</span>
                <ArrowRight className="w-4 h-4 text-[#646872] shrink-0" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenAgentChat(
                    'marketing',
                    `Zaproponuj 3 konkretne pomysły na kampanię lokalną dla firmy ${company.name} (${industry.name}, region: ${company.cityOrRegion}).`
                  )
                }
                className="w-full text-left px-3.5 py-2.5 rounded-lg border border-[#E4E6EA] hover:border-[#17181C] transition-colors flex items-center justify-between gap-2 text-[13px] text-[#17181C] cursor-pointer"
              >
                <span>Pomysły na lokalną kampanię</span>
                <ArrowRight className="w-4 h-4 text-[#646872] shrink-0" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenAgentChat(
                    'sales',
                    `Pomóż mi ułożyć skuteczny schemat oferty i follow-upu dla mojej grupy docelowej: ${company.targetAudience || industry.name}.`
                  )
                }
                className="w-full text-left px-3.5 py-2.5 rounded-lg border border-[#E4E6EA] hover:border-[#17181C] transition-colors flex items-center justify-between gap-2 text-[13px] text-[#17181C] cursor-pointer"
              >
                <span>Schemat oferty i follow-up</span>
                <ArrowRight className="w-4 h-4 text-[#646872] shrink-0" />
              </button>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E4E6EA]">
              <h2 className="text-[16px] font-semibold text-[#17181C]">Zespół agentów AI</h2>
              <span className="font-mono tabular-nums text-[12px] text-[#646872]">
                {company.enabledAgents.length}/{AI_AGENTS.length} aktywnych
              </span>
            </div>
            <p className="mt-3 text-[13px] text-[#646872]">
              Zużycie w cyklu rozliczeniowym:{' '}
              <span className="font-mono tabular-nums text-[#17181C]">
                {company.aiRequestsUsed} / {company.aiMonthlyLimit}
              </span>{' '}
              zapytań AI.
            </p>
            <div className="mt-3 h-1.5 bg-[#EFF0F2] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#17181C] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    (company.aiRequestsUsed / Math.max(1, company.aiMonthlyLimit)) * 100
                  )}%`,
                }}
              />
            </div>
            <div className="mt-4 flex gap-2.5 flex-wrap">
              <Button variant="secondary" size="sm" onClick={() => onNavigate('agents')}>
                Zarządzaj agentami
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('billing')}>
                Plan i limity
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
