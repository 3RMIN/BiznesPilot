import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { AI_AGENTS, APPROVAL_CATEGORY_LABELS } from '../shared/catalogs.ts';
import type {
  AgentId,
  ApiAiStatus,
  ApprovalCategory,
  ChatMessageItem,
  CompanyProfile,
  CompanyWorkspaceData,
} from '../shared/types.ts';
import { sendAiChatMessage } from '../utils/api.ts';
import { createId, formatDateTime, getCompanyContext } from '../utils/storage.ts';
import { Button, Card, MetaRow, SectionHeader } from './ui.tsx';

interface ChatModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  aiStatus: ApiAiStatus | null;
  globalEmergencyStop: boolean;
  initialAgentId: AgentId;
  initialPrompt?: string;
  onConsumeInitialPrompt: () => void;
  onSaveMessage: (agentId: AgentId, message: ChatMessageItem) => void;
  onClearHistory: (agentId: AgentId) => void;
  onToggleMemory: () => void;
  onDelegateTask: (agentId: AgentId, title: string, summary: string) => void;
  onSendToApproval: (
    agentId: AgentId,
    category: ApprovalCategory,
    title: string,
    summary: string,
    exactPayload: string
  ) => void;
  onIncrementAiUsage: () => void;
}

export function ChatModule({
  company,
  workspace,
  aiStatus,
  globalEmergencyStop,
  initialAgentId,
  initialPrompt,
  onConsumeInitialPrompt,
  onSaveMessage,
  onClearHistory,
  onToggleMemory,
  onDelegateTask,
  onSendToApproval,
  onIncrementAiUsage,
}: ChatModuleProps) {
  const [activeAgentId, setActiveAgentId] = useState<AgentId>(initialAgentId);
  const [input, setInput] = useState(initialPrompt ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveAgentId(initialAgentId);
  }, [initialAgentId]);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  const activeAgent = AI_AGENTS.find((a) => a.id === activeAgentId) ?? AI_AGENTS[0];
  const messages = workspace.chatsByAgent[activeAgentId] ?? [];
  const aiHalted = company.emergencyStop || globalEmergencyStop;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    if (aiHalted) {
      setError('Zatrzymanie awaryjne jest aktywne. Wznów agentów, aby wysyłać wiadomości do AI.');
      return;
    }

    if (company.aiRequestsUsed >= company.aiMonthlyLimit) {
      setError('Osiągnięto miesięczny limit zapytań AI dla tej firmy.');
      return;
    }

    setError('');
    setInput('');

    const userMsg: ChatMessageItem = {
      id: createId('msg'),
      role: 'user',
      agentId: activeAgentId,
      text,
      createdAt: new Date().toISOString(),
    };
    onSaveMessage(activeAgentId, userMsg);

    setLoading(true);
    try {
      const response = await sendAiChatMessage({
        agentId: activeAgentId,
        message: text,
        companyContext: getCompanyContext(company, workspace),
        history: [...messages, userMsg].slice(-10).map((m) => ({
          role: m.role,
          text: m.text,
        })),
        rememberContext: company.aiMemoryEnabled,
      });

      const assistantMsg: ChatMessageItem = {
        id: createId('msg'),
        role: 'assistant',
        agentId: activeAgentId,
        text: response.reply,
        suggestedDelegations: response.suggestedDelegations,
        suggestedApproval: response.suggestedApproval,
        providerLabel: response.providerLabel,
        createdAt: new Date().toISOString(),
      };
      onSaveMessage(activeAgentId, assistantMsg);
      onIncrementAiUsage();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się połączyć z usługą AI. Spróbuj ponownie.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Prywatny czat AI"
        description={`Rozmawiaj po polsku przez całą dobę. Aktywny kontekst: ${company.name} · pamięć rozmowy: ${
          company.aiMemoryEnabled ? 'włączona' : 'wyłączona'
        }.`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={onToggleMemory}>
              {company.aiMemoryEnabled ? 'Wyłącz pamięć' : 'Włącz pamięć'}
            </Button>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onClearHistory(activeAgentId)}
              >
                <Trash2 className="w-4 h-4" />
                Wyczyść czat
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Agent selector column */}
        <Card className="lg:col-span-3 p-2 max-h-[260px] lg:max-h-[640px] overflow-y-auto scrollbar-thin">
          <p className="px-3 py-2 text-[12px] font-medium text-[#646872]">
            Wybierz agenta
          </p>
          <div className="space-y-0.5">
            {AI_AGENTS.filter((a) => company.enabledAgents.includes(a.id)).map((agent) => {
              const active = agent.id === activeAgentId;
              const count = workspace.chatsByAgent[agent.id]?.length ?? 0;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => {
                    setActiveAgentId(agent.id);
                    setError('');
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    active ? 'bg-[#17181C] text-white' : 'hover:bg-[#F6F7F8] text-[#17181C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium truncate">{agent.name}</span>
                    {count > 0 && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-[#C5C8CE]' : 'text-[#646872]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      active ? 'text-[#C5C8CE]' : 'text-[#646872]'
                    }`}
                  >
                    {agent.role}
                  </p>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Chat window */}
        <Card className="lg:col-span-9 flex flex-col min-h-[520px] max-h-[640px]">
          <div className="px-5 py-3.5 border-b border-[#E4E6EA] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#17181C]">{activeAgent.name}</h2>
              <MetaRow
                items={[
                  activeAgent.role,
                  aiStatus?.geminiConfigured ? aiStatus.activeProvider : 'AI niedostępne',
                ]}
              />
            </div>
            <span className="font-mono tabular-nums text-[12px] text-[#646872]">
              {company.aiRequestsUsed}/{company.aiMonthlyLimit}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="py-10 max-w-lg mx-auto text-center space-y-4">
                <h3 className="text-[16px] font-semibold text-[#17181C]">
                  Jak mogę pomóc firmie {company.name}?
                </h3>
                <p className="text-[13px] text-[#646872] leading-relaxed">
                  {activeAgent.specialization} Odpowiedzi uwzględniają profil branżowy oraz wyłącznie realne dane zapisane w Twojej firmie.
                </p>
                <div className="grid grid-cols-1 gap-2 pt-2 text-left">
                  {[
                    'Przeanalizuj obecny stan mojej firmy i wskaż 3 priorytety na ten tydzień.',
                    'Przygotuj plan działania na pozyskanie pierwszych 5 klientów.',
                    'Jakie dane powinienem uzupełnić w systemie, abyś lepiej mi doradzał?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setInput(prompt)}
                      className="px-4 py-2.5 rounded-lg border border-[#E4E6EA] text-[13px] text-[#17181C] hover:border-[#17181C] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-[14px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#17181C] text-white'
                        : 'bg-[#F6F7F8] text-[#17181C] border border-[#E4E6EA]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <div className="mt-1 px-1">
                    <MetaRow
                      items={[
                        msg.role === 'user' ? company.ownerName : activeAgent.name,
                        msg.providerLabel,
                        formatDateTime(msg.createdAt),
                      ]}
                    />
                  </div>

                  {msg.role === 'assistant' &&
                    msg.suggestedDelegations &&
                    msg.suggestedDelegations.length > 0 && (
                      <div className="mt-2.5 max-w-[85%] space-y-1.5 w-full">
                        {msg.suggestedDelegations.map((del, i) => {
                          const target = AI_AGENTS.find((a) => a.id === del.targetAgentId);
                          return (
                            <div
                              key={`${msg.id}-del-${i}`}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-[#E4E6EA] bg-white text-[13px]"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#17181C]">
                                  Przekaż do: {target?.name ?? del.targetAgentId}
                                </p>
                                <p className="text-[12px] text-[#646872]">{del.taskTitle}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  onDelegateTask(del.targetAgentId, del.taskTitle, del.reason)
                                }
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                Deleguj
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                  {msg.role === 'assistant' && msg.suggestedApproval && (
                    <div className="mt-2.5 max-w-[85%] w-full px-4 py-3 rounded-lg border border-[#E4E6EA] bg-[#FEF2F2]/60 text-[13px]">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#991B1B]">
                            Propozycja do zatwierdzenia:{' '}
                            {APPROVAL_CATEGORY_LABELS[msg.suggestedApproval.category]}
                          </p>
                          <p className="text-[12px] text-[#4A4F5A] mt-0.5">
                            {msg.suggestedApproval.title}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            if (!msg.suggestedApproval) return;
                            onSendToApproval(
                              activeAgentId,
                              msg.suggestedApproval.category,
                              msg.suggestedApproval.title,
                              `Propozycja utworzona w prywatnym czacie przez: ${activeAgent.name}`,
                              msg.suggestedApproval.exactPayload
                            );
                          }}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Do zatwierdzenia
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="text-[13px] text-[#646872] px-1">
                {activeAgent.name} analizuje zapytanie…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-5 mb-2 px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="p-4 border-t border-[#E4E6EA] flex items-end gap-2.5"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder={
                aiHalted
                  ? 'Agenci zostali zatrzymani awaryjnie'
                  : `Napisz do: ${activeAgent.name}… (Enter wysyła)`
              }
              disabled={loading || aiHalted}
              className="flex-1 resize-none rounded-lg border border-[#D4D7DD] bg-white px-3.5 py-2 text-[14px] text-[#17181C] placeholder:text-[#8A8F9A] focus:border-[#17181C] focus:outline-none disabled:bg-[#F6F7F8]"
            />
            <Button type="submit" disabled={loading || !input.trim() || aiHalted}>
              <Send className="w-4 h-4" />
              Wyślij
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
