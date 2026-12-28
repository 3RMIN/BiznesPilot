import { useState } from 'react';
import { ArrowRight, Play, Plus, Trash2 } from 'lucide-react';
import { AUTOMATION_TEMPLATES } from '../shared/catalogs.ts';
import type { AutomationRule, CompanyProfile, CompanyWorkspaceData } from '../shared/types.ts';
import { createId, formatDateTime } from '../utils/storage.ts';
import { Button, Card, Field, Input, MetaRow, Modal, SectionHeader, Select, Textarea } from './ui.tsx';

interface AutomationsModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onAddRule: (rule: AutomationRule) => void;
  onToggleRule: (ruleId: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onRunRuleTest: (rule: AutomationRule) => void;
}

const TRIGGER_LABELS: Record<string, string> = {
  nowy_lead: 'Nowy lead w CRM / formularzu',
  status_oferty_wyslana: 'Oferta zmieniona na: wysłana',
  zamowienie_zakonczone: 'Zamówienie oznaczone jako zakończone',
  przekroczenie_budzetu: 'Koszt kampanii >= 80% budżetu',
  cykl_tygodniowy: 'Harmonogram tygodniowy (ręczny test)',
};

const ACTION_LABELS: Record<string, string> = {
  utworz_zadanie_crm: 'Utwórz zadanie i follow-up w CRM',
  kwalifikuj_i_zaproponuj_odpowiedz: 'Szkic wiadomości powitalnej do zgody',
  szkic_wiadomosci_google: 'Szkic prośby o opinię w Google',
  raport_analityki: 'Zleć raport Agentowi Analityki',
  powiadomienie_i_pauza: 'Wniosek w Centrum Zatwierdzeń',
};

export function AutomationsModule({
  company,
  workspace,
  globalEmergencyStop,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onRunRuleTest,
}: AutomationsModuleProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('nowy_lead');
  const [conditionLabel, setConditionLabel] = useState('');
  const [actionType, setActionType] = useState('utworz_zadanie_crm');
  const [actionDetail, setActionDetail] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(true);

  const halted = company.emergencyStop || globalEmergencyStop;

  function submitRule(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onAddRule({
      id: createId('aut'),
      companyId: company.id,
      name: name.trim(),
      triggerEvent,
      conditionLabel: conditionLabel.trim() || 'Zawsze przy wystąpieniu zdarzenia',
      actionType,
      actionDetail: actionDetail.trim() || ACTION_LABELS[actionType],
      requiresApproval,
      active: true,
      runsCount: 0,
      lastRunAt: null,
      createdAt: new Date().toISOString(),
    });
    setName('');
    setConditionLabel('');
    setActionDetail('');
    setModalOpen(false);
  }

  function addFromTemplate(tpl: (typeof AUTOMATION_TEMPLATES)[number]) {
    onAddRule({
      ...tpl,
      id: createId('aut'),
      companyId: company.id,
      active: true,
      runsCount: 0,
      lastRunAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Automatyzacje (JEŻELI → WYKONAJ)"
        description="Wizualne scenariusze automatyzacji powtarzalnych zadań. W środowisku bez stałych procesów cron/Redis testy scenariuszy uruchamiasz bezpiecznie jednym kliknięciem."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Nowa reguła
          </Button>
        }
      />

      {/* Active company rules */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-[#17181C]">
          Twoje reguły ({workspace.automations.length})
        </h2>
        {workspace.automations.length === 0 ? (
          <Card className="p-6 text-[14px] text-[#646872]">
            Nie masz jeszcze aktywnych automatyzacji. Utwórz własny scenariusz lub dodaj jeden z gotowych szablonów poniżej.
          </Card>
        ) : (
          <div className="space-y-3">
            {workspace.automations.map((rule) => (
              <Card key={rule.id} className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-[15px] font-semibold text-[#17181C]">{rule.name}</h3>
                      <span
                        className={`text-[12px] font-medium ${
                          rule.active ? 'text-[#17181C]' : 'text-[#8A8F9A]'
                        }`}
                      >
                        {rule.active ? 'Aktywna' : 'Wstrzymana'}
                      </span>
                    </div>

                    {/* Visual IF -> THEN flow */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-[13px]">
                      <div className="px-3 py-1.5 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[#17181C]">
                        <strong>JEŻELI:</strong> {TRIGGER_LABELS[rule.triggerEvent] ?? rule.triggerEvent}
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#8A8F9A] hidden sm:block shrink-0" />
                      <div className="px-3 py-1.5 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[#17181C]">
                        <strong>WYKONAJ:</strong> {ACTION_LABELS[rule.actionType] ?? rule.actionType}
                      </div>
                    </div>

                    <MetaRow
                      items={[
                        rule.conditionLabel,
                        rule.requiresApproval ? 'Wymaga zatwierdzenia' : 'Wewnętrzna',
                        `Uruchomień: ${rule.runsCount}`,
                        rule.lastRunAt ? `Ostatnie: ${formatDateTime(rule.lastRunAt)}` : undefined,
                      ]}
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!rule.active || halted}
                      onClick={() => onRunRuleTest(rule)}
                    >
                      <Play className="w-3.5 h-3.5" />
                      Uruchom test
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onToggleRule(rule.id)}
                    >
                      {rule.active ? 'Wstrzymaj' : 'Włącz'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label="Usuń regułę"
                      className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Ready templates */}
      <div className="space-y-3 pt-2">
        <h2 className="text-[16px] font-semibold text-[#17181C]">Gotowe szablony</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AUTOMATION_TEMPLATES.map((tpl) => (
            <Card key={tpl.name} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-[15px] font-semibold text-[#17181C]">{tpl.name}</h3>
                <p className="text-[13px] text-[#4A4F5A]">{tpl.actionDetail}</p>
                <MetaRow
                  items={[
                    `Warunek: ${tpl.conditionLabel}`,
                    tpl.requiresApproval ? 'Z kontrolą zgody' : 'Bezpieczna wewnętrzna',
                  ]}
                />
              </div>
              <div>
                <Button size="sm" variant="secondary" onClick={() => addFromTemplate(tpl)}>
                  <Plus className="w-3.5 h-3.5" />
                  Dodaj do firmy
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Modal open={modalOpen} title="Nowy scenariusz JEŻELI → WYKONAJ" onClose={() => setModalOpen(false)}>
        <form onSubmit={submitRule} className="space-y-4">
          <Field label="Nazwa scenariusza *">
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Przypomnienie o wycenie" />
          </Field>
          <Field label="JEŻELI wystąpi zdarzenie">
            <Select value={triggerEvent} onChange={(e) => setTriggerEvent(e.target.value)}>
              {Object.entries(TRIGGER_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
          </Field>
          <Field label="Dodatkowy warunek">
            <Input value={conditionLabel} onChange={(e) => setConditionLabel(e.target.value)} placeholder="np. Wartość > 1000 zł" />
          </Field>
          <Field label="WYKONAJ działanie">
            <Select value={actionType} onChange={(e) => setActionType(e.target.value)}>
              {Object.entries(ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
          </Field>
          <Field label="Opis działania">
            <Textarea rows={2} value={actionDetail} onChange={(e) => setActionDetail(e.target.value)} />
          </Field>
          <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
              className="mt-0.5 accent-[#17181C]"
            />
            <span>Wymagaj zatwierdzenia użytkownika przed działaniem zewnętrznym</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Anuluj</Button>
            <Button type="submit">Utwórz regułę</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
