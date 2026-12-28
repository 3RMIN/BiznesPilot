import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { AI_AGENTS } from '../shared/catalogs.ts';
import type { AgentId, CompanyProfile, CompanyWorkspaceData } from '../shared/types.ts';
import { formatDateTime } from '../utils/storage.ts';
import { Button, Card, Field, Input, MetaRow, Modal, SectionHeader, Select } from './ui.tsx';

interface AgentsModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  onToggleAgent: (agentId: AgentId) => void;
  onOpenChat: (agentId: AgentId) => void;
  onDelegateTask: (agentId: AgentId, title: string, summary: string) => void;
}

export function AgentsModule({
  company,
  workspace,
  onToggleAgent,
  onOpenChat,
  onDelegateTask,
}: AgentsModuleProps) {
  const [selectedId, setSelectedId] = useState<AgentId>('manager');
  const [delegateOpen, setDelegateOpen] = useState(false);
  const [delegateTarget, setDelegateTarget] = useState<AgentId>('marketing');
  const [delegateTitle, setDelegateTitle] = useState('');
  const [delegateNotes, setDelegateNotes] = useState('');

  const selected = AI_AGENTS.find((a) => a.id === selectedId) ?? AI_AGENTS[0];
  const agentHistory = workspace.agentWorkLog.filter((w) => w.agentId === selected.id);

  function submitDelegation(e: React.FormEvent) {
    e.preventDefault();
    if (!delegateTitle.trim()) return;
    onDelegateTask(delegateTarget, delegateTitle.trim(), delegateNotes.trim());
    setDelegateTitle('');
    setDelegateNotes('');
    setDelegateOpen(false);
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Agenci AI"
        description="Główny Menedżer AI koordynuje zespół 9 wyspecjalizowanych agentów. Każdy agent posiada odrębne instrukcje, zakres danych oraz historię pracy."
        actions={
          <Button variant="secondary" onClick={() => setDelegateOpen(true)}>
            <Send className="w-4 h-4" />
            Przekaż zadanie agentowi
          </Button>
        }
      />

      {/* Architectural visual banner */}
      <div className="relative h-36 rounded-xl overflow-hidden bg-[#17181C] border border-[#E4E6EA]">
        <img
          src="/src/assets/images/graphite_planes_bg_1798466943050.jpg"
          alt="Architektoniczna struktura zespołu agentów AI"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#111216]/90 via-[#17181C]/70 to-transparent"
          aria-hidden="true"
        />
        <div className="relative z-10 h-full flex flex-col justify-center px-6 sm:px-8 text-white max-w-2xl">
          <p className="text-[12px] text-[#D4D7DD]">Orkiestracja pod nadzorem właściciela</p>
          <p className="mt-1 text-[19px] sm:text-[21px] font-semibold tracking-tight">
            {company.enabledAgents.length} z {AI_AGENTS.length} agentów aktywnych dla firmy {company.name}
          </p>
          <p className="mt-1 text-[13px] text-[#C5C8CE]">
            {company.emergencyStop
              ? 'Zatrzymanie awaryjne jest włączone — żaden agent nie wysyła zapytań.'
              : 'Działania zewnętrzne wymagają zatwierdzenia dokładnej wersji treści.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Agent list */}
        <div className="lg:col-span-5 divide-y divide-[#E4E6EA] bg-white border border-[#E4E6EA] rounded-xl overflow-hidden">
          {AI_AGENTS.map((agent, index) => {
            const enabled = company.enabledAgents.includes(agent.id);
            const isSelected = agent.id === selected.id;
            const workCount = workspace.agentWorkLog.filter((w) => w.agentId === agent.id).length;

            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => setSelectedId(agent.id)}
                className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#F6F7F8]' : 'bg-white hover:bg-[#FAFAFB]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#17181C]">
                      <span className="font-mono text-[12px] text-[#646872] mr-2">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      {agent.name}
                    </p>
                    <p className="text-[12px] text-[#646872] mt-0.5 truncate">{agent.role}</p>
                  </div>
                  <span
                    className={`text-[12px] shrink-0 ${
                      enabled ? 'text-[#17181C] font-medium' : 'text-[#8A8F9A]'
                    }`}
                  >
                    {enabled ? 'Aktywny' : 'Wyłączony'}
                  </span>
                </div>
                {workCount > 0 && (
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-[#646872]">
                    Wpisy historii: {workCount}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Agent details */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E4E6EA]">
              <div>
                <h2 className="text-[20px] font-bold text-[#17181C]">{selected.name}</h2>
                <p className="text-[13px] text-[#646872] mt-0.5">{selected.role}</p>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                {selected.id !== 'manager' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onToggleAgent(selected.id)}
                  >
                    {company.enabledAgents.includes(selected.id) ? 'Wyłącz agenta' : 'Włącz agenta'}
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={!company.enabledAgents.includes(selected.id)}
                  onClick={() => onOpenChat(selected.id)}
                >
                  <MessageSquare className="w-4 h-4" />
                  Porozmawiaj
                </Button>
              </div>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#17181C]">Specjalizacja</h3>
              <p className="mt-1 text-[14px] text-[#4A4F5A] leading-relaxed">
                {selected.specialization}
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#17181C]">Instrukcje systemowe</h3>
              <p className="mt-1.5 p-3.5 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[13px] text-[#4A4F5A] leading-relaxed">
                {selected.systemInstructions}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#E4E6EA]">
              <div>
                <h3 className="text-[13px] font-semibold text-[#17181C]">Działania samodzielne</h3>
                <ul className="mt-2 space-y-1 text-[13px] text-[#4A4F5A]">
                  {selected.autonomousCapabilities.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-[13px] font-semibold text-[#B91C1C]">
                  Wymagają zatwierdzenia
                </h3>
                <ul className="mt-2 space-y-1 text-[13px] text-[#4A4F5A]">
                  {selected.approvalRequiredCapabilities.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E4E6EA]">
              <h3 className="text-[13px] font-semibold text-[#17181C] mb-1.5">
                Dostęp do danych firmy
              </h3>
              <MetaRow items={selected.dataScopes} />
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-[15px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
              Historia pracy: {selected.name}
            </h3>
            {agentHistory.length === 0 ? (
              <p className="py-5 text-[13px] text-[#646872]">
                Brak zapisanych operacji tego agenta. Rozpocznij rozmowę lub przekaż mu zadanie.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E6EA]">
                {agentHistory.map((entry) => (
                  <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-medium text-[#17181C]">{entry.title}</p>
                      <MetaRow
                        items={[
                          entry.status === 'wykonane'
                            ? 'Wykonane'
                            : entry.status === 'przekazane'
                              ? 'Przekazane'
                              : 'Czeka na zgodę',
                          entry.summary,
                        ]}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-[12px] text-[#646872] shrink-0">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={delegateOpen}
        title="Przekaż zadanie agentowi"
        onClose={() => setDelegateOpen(false)}
      >
        <form onSubmit={submitDelegation} className="space-y-4">
          <Field label="Agent docelowy">
            <Select
              value={delegateTarget}
              onChange={(e) => setDelegateTarget(e.target.value as AgentId)}
            >
              {AI_AGENTS.filter((a) => company.enabledAgents.includes(a.id)).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {a.role}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tytuł zadania *">
            <Input
              required
              value={delegateTitle}
              onChange={(e) => setDelegateTitle(e.target.value)}
              placeholder="np. Przygotuj szkic posta o nowej usłudze"
            />
          </Field>
          <Field label="Dodatkowy kontekst">
            <Input
              value={delegateNotes}
              onChange={(e) => setDelegateNotes(e.target.value)}
              placeholder="Grupa docelowa, termin lub cel"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDelegateOpen(false)}>
              Anuluj
            </Button>
            <Button type="submit">Zapisz delegację</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
