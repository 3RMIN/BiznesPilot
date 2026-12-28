import { useState } from 'react';
import { Check, Edit3, ShieldAlert, X } from 'lucide-react';
import { AI_AGENTS, APPROVAL_CATEGORY_LABELS } from '../shared/catalogs.ts';
import type { ApprovalItem, CompanyProfile, CompanyWorkspaceData } from '../shared/types.ts';
import { formatDateTime } from '../utils/storage.ts';
import { Button, Card, Field, MetaRow, Modal, SectionHeader, Textarea } from './ui.tsx';

interface ApprovalsModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onToggleEmergencyStop: () => void;
  onDecideApproval: (itemId: string, decision: 'zatwierdzone' | 'odrzucone', note: string) => void;
  onEditApprovalPayload: (itemId: string, newPayload: string) => Promise<void>;
}

const STATUS_LABEL: Record<ApprovalItem['status'], string> = {
  oczekuje: 'Oczekuje na decyzję',
  zatwierdzone: 'Zatwierdzone',
  odrzucone: 'Odrzucone',
  uniewaznione: 'Unieważnione (zmieniona wersja)',
};

export function ApprovalsModule({
  company,
  workspace,
  globalEmergencyStop,
  onToggleEmergencyStop,
  onDecideApproval,
  onEditApprovalPayload,
}: ApprovalsModuleProps) {
  const [editingItem, setEditingItem] = useState<ApprovalItem | null>(null);
  const [editedText, setEditedText] = useState('');
  const [decisionNote, setDecisionNote] = useState<Record<string, string>>({});

  const pending = workspace.approvals.filter((a) => a.status === 'oczekuje');
  const resolved = workspace.approvals.filter((a) => a.status !== 'oczekuje');

  async function saveEdit() {
    if (!editingItem || !editedText.trim()) return;
    await onEditApprovalPayload(editingItem.id, editedText.trim());
    setEditingItem(null);
    setEditedText('');
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Centrum zatwierdzeń i dziennik operacji"
        description="Zgoda użytkownika dotyczy wyłącznie dokładnej wersji treści zabezpieczonej skrótem SHA-256. Każda zmiana unieważnia wcześniejszą zgodę i wymaga ponownego zatwierdzenia."
        actions={
          <Button
            variant={company.emergencyStop ? 'primary' : 'danger'}
            onClick={onToggleEmergencyStop}
            disabled={globalEmergencyStop}
          >
            <ShieldAlert className="w-4 h-4" />
            {company.emergencyStop ? 'Wznów agentów AI' : 'Zatrzymaj awaryjnie AI'}
          </Button>
        }
      />

      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-[#17181C]">
          Oczekujące operacje ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <Card className="p-6 text-[14px] text-[#646872]">
            Brak operacji wymagających decyzji. Zgodnie z zasadami bezpieczeństwa, każda publikacja, kampania, wiadomość do klienta, wydatek, zmiana ceny czy usunięcie danych trafią tutaj.
          </Card>
        ) : (
          <div className="space-y-4">
            {pending.map((item) => {
              const agent = AI_AGENTS.find((a) => a.id === item.agentId);
              return (
                <Card key={item.id} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#E4E6EA]">
                    <div>
                      <h3 className="text-[16px] font-semibold text-[#17181C]">{item.title}</h3>
                      <MetaRow
                        items={[
                          APPROVAL_CATEGORY_LABELS[item.category],
                          agent?.name ?? item.agentId,
                          `Wersja v${item.version}`,
                          formatDateTime(item.updatedAt),
                        ]}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingItem(item);
                        setEditedText(item.exactPayload);
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edytuj treść
                    </Button>
                  </div>

                  <p className="text-[13px] text-[#646872]">{item.summary}</p>

                  <div className="p-4 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[13px] text-[#17181C] whitespace-pre-wrap leading-relaxed">
                    {item.exactPayload}
                  </div>

                  <p className="font-mono text-[11px] text-[#646872] break-all">
                    Odcisk wersji (SHA-256): {item.payloadHash}
                  </p>

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center pt-1">
                    <input
                      type="text"
                      value={decisionNote[item.id] ?? ''}
                      onChange={(e) =>
                        setDecisionNote((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Opcjonalna uwaga do decyzji…"
                      className="flex-1 rounded-lg border border-[#D4D7DD] px-3 py-2 text-[13px] focus:border-[#17181C] focus:outline-none"
                    />
                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onDecideApproval(item.id, 'odrzucone', decisionNote[item.id] ?? '')
                        }
                      >
                        <X className="w-4 h-4" />
                        Odrzuć
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          onDecideApproval(item.id, 'zatwierdzone', decisionNote[item.id] ?? '')
                        }
                      >
                        <Check className="w-4 h-4" />
                        Zatwierdź tę wersję
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {resolved.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-[16px] font-semibold text-[#17181C]">
            Historia decyzji ({resolved.length})
          </h2>
          <Card className="divide-y divide-[#E4E6EA]">
            {resolved.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#17181C]">{item.title}</p>
                  <MetaRow
                    items={[
                      STATUS_LABEL[item.status],
                      `v${item.version}`,
                      item.approvedHash ? `Zgoda SHA-256: ${item.approvedHash.slice(0, 12)}…` : undefined,
                      item.decidedBy ?? undefined,
                      item.decisionNote || undefined,
                    ]}
                  />
                </div>
                <span className="font-mono tabular-nums text-[12px] text-[#646872] shrink-0">
                  {item.decidedAt ? formatDateTime(item.decidedAt) : formatDateTime(item.updatedAt)}
                </span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* Immutable Audit Log */}
      <div className="space-y-3 pt-2">
        <h2 className="text-[16px] font-semibold text-[#17181C]">
          Dziennik operacji ({workspace.auditLogs.length})
        </h2>
        <Card className="divide-y divide-[#E4E6EA] max-h-96 overflow-y-auto scrollbar-thin">
          {workspace.auditLogs.length === 0 ? (
            <p className="p-5 text-[13px] text-[#646872]">Brak zapisanych zdarzeń.</p>
          ) : (
            workspace.auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#17181C]">{log.action}</p>
                  <MetaRow
                    items={[
                      log.actor,
                      log.category,
                      log.details,
                      log.payloadHash ? `SHA: ${log.payloadHash.slice(0, 10)}…` : undefined,
                    ]}
                  />
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#646872] shrink-0">
                  {formatDateTime(log.createdAt)}
                </span>
              </div>
            ))
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(editingItem)}
        title="Edytuj treść operacji (zresetuje wersję i skrót SHA-256)"
        onClose={() => setEditingItem(null)}
        wide
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[#646872]">
            Po zapisaniu zmian wygenerujemy nowy skrót SHA-256 i podniesiemy numer wersji. Poprzednie zatwierdzenie przestanie obowiązywać.
          </p>
          <Field label="Dokładna treść operacji">
            <Textarea rows={8} value={editedText} onChange={(e) => setEditedText(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingItem(null)}>Anuluj</Button>
            <Button onClick={saveEdit}>Zapisz nową wersję</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
