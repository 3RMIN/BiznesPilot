import { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import type { CompanyProfile, CompanyWorkspaceData, CrmContact, CrmTask } from '../shared/types.ts';
import { createId, formatDate, formatDateTime, formatPln } from '../utils/storage.ts';
import { downloadCsv } from '../utils/exportImport.ts';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  MetaRow,
  Modal,
  SectionHeader,
  Select,
  Textarea,
} from './ui.tsx';

interface CrmModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  onAddContact: (contact: CrmContact) => void;
  onUpdateContact: (contact: CrmContact) => void;
  onRequestDeleteContact: (contact: CrmContact) => void;
  onAddTask: (task: CrmTask) => void;
  onToggleTaskStatus: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

const STATUS_LABELS: Record<CrmContact['status'], string> = {
  lead: 'Lead',
  aktywny: 'Aktywny',
  vip: 'Kluczowy (VIP)',
  nieaktywny: 'Nieaktywny',
};

export function CrmModule({
  company,
  workspace,
  onAddContact,
  onUpdateContact,
  onRequestDeleteContact,
  onAddTask,
  onToggleTaskStatus,
  onDeleteTask,
}: CrmModuleProps) {
  const [tab, setTab] = useState<'kontakty' | 'zadania'>('kontakty');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'wszystkie' | CrmContact['status']>('wszystkie');
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');

  // Contact form
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<CrmContact['status']>('lead');
  const [segment, setSegment] = useState('Ogólny');
  const [source, setSource] = useState('Zapytanie bezpośrednie');
  const [nextReminder, setNextReminder] = useState('');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<CrmTask['priority']>('sredni');
  const [taskContactId, setTaskContactId] = useState('');

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.contacts.filter((c) => {
      if (statusFilter !== 'wszystkie' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.segment.toLowerCase().includes(q)
      );
    });
  }, [workspace.contacts, search, statusFilter]);

  const selectedContact = workspace.contacts.find((c) => c.id === selectedContactId) ?? null;

  function submitContact(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    onAddContact({
      id: createId('cnt'),
      companyId: company.id,
      fullName: fullName.trim(),
      businessName: businessName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      status,
      segment: segment.trim() || 'Ogólny',
      source: source.trim() || 'Ręcznie',
      totalValuePln: 0,
      nextReminder,
      notes: [],
      createdAt: new Date().toISOString(),
    });
    setFullName('');
    setBusinessName('');
    setEmail('');
    setPhone('');
    setNextReminder('');
    setAddContactOpen(false);
  }

  function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedContact || !newNote.trim()) return;
    onUpdateContact({
      ...selectedContact,
      notes: [
        {
          id: createId('note'),
          text: newNote.trim(),
          author: company.ownerName,
          createdAt: new Date().toISOString(),
        },
        ...selectedContact.notes,
      ],
    });
    setNewNote('');
  }

  function submitTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      id: createId('tsk'),
      companyId: company.id,
      title: taskTitle.trim(),
      contactId: taskContactId || undefined,
      dueDate: taskDue,
      priority: taskPriority,
      assignedTo: company.ownerName,
      status: 'do_zrobienia',
      createdAt: new Date().toISOString(),
    });
    setTaskTitle('');
    setTaskDue('');
    setTaskContactId('');
    setAddTaskOpen(false);
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="CRM i relacje z klientami"
        description="Baza kontaktów, segmentacja, historia notatek, przypomnienia oraz zadania handlowe — w pełni odseparowane dla Twojej firmy."
        actions={
          <>
            {workspace.contacts.length > 0 && (
              <Button
                variant="ghost"
                onClick={() =>
                  downloadCsv(
                    `biznespilot-crm-${company.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`,
                    ['Imię i nazwisko', 'Firma', 'E-mail', 'Telefon', 'Status', 'Segment', 'Źródło', 'Przypomnienie'],
                    workspace.contacts.map((c) => [
                      c.fullName,
                      c.businessName,
                      c.email,
                      c.phone,
                      STATUS_LABELS[c.status],
                      c.segment,
                      c.source,
                      c.nextReminder,
                    ])
                  )
                }
              >
                <Download className="w-4 h-4" />
                Eksport CSV
              </Button>
            )}
            <Button variant="secondary" onClick={() => setAddTaskOpen(true)}>
              <Plus className="w-4 h-4" />
              Nowe zadanie
            </Button>
            <Button onClick={() => setAddContactOpen(true)}>
              <Plus className="w-4 h-4" />
              Dodaj klienta
            </Button>
          </>
        }
      />

      {/* Interactive segmented tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#EFF0F2] rounded-lg">
        <button
          type="button"
          onClick={() => setTab('kontakty')}
          className={`px-4 py-1.5 text-[13px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'kontakty' ? 'bg-white text-[#17181C] shadow-xs' : 'text-[#646872] hover:text-[#17181C]'
          }`}
        >
          Kontakty ({workspace.contacts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('zadania')}
          className={`px-4 py-1.5 text-[13px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'zadania' ? 'bg-white text-[#17181C] shadow-xs' : 'text-[#646872] hover:text-[#17181C]'
          }`}
        >
          Zadania i przypomnienia ({workspace.tasks.filter((t) => t.status !== 'gotowe').length})
        </button>
      </div>

      {tab === 'kontakty' ? (
        <div className="space-y-4">
          {workspace.contacts.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8A8F9A] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Szukaj po nazwie, firmie, e-mailu lub segmencie…"
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="sm:w-48"
              >
                <option value="wszystkie">Wszystkie statusy</option>
                <option value="lead">Lead</option>
                <option value="aktywny">Aktywny</option>
                <option value="vip">Kluczowy (VIP)</option>
                <option value="nieaktywny">Nieaktywny</option>
              </Select>
            </div>
          )}

          {workspace.contacts.length === 0 ? (
            <EmptyState
              title="Baza klientów jest pusta"
              description="System nie zawiera fikcyjnych danych. Dodaj pierwszego klienta lub leada, aby śledzić historię kontaktów, notatki oraz przypomnienia."
              action={
                <Button onClick={() => setAddContactOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Dodaj pierwszego klienta
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <Card className={`${selectedContact ? 'lg:col-span-7' : 'lg:col-span-12'} overflow-x-auto`}>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                      <th className="py-3 px-4 font-medium">Klient</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium hidden md:table-cell">Segment</th>
                      <th className="py-3 px-4 font-medium hidden sm:table-cell">Przypomnienie</th>
                      <th className="py-3 px-4 font-medium text-right">Wartość</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EA] text-[14px]">
                    {filteredContacts.map((contact) => {
                      const active = selectedContactId === contact.id;
                      const relatedOrders = workspace.orders
                        .filter((o) =>
                          o.clientName.toLowerCase() === contact.fullName.toLowerCase() ||
                          (contact.businessName && o.clientName.toLowerCase() === contact.businessName.toLowerCase())
                        )
                        .reduce((sum, o) => sum + o.totalGrossPln, 0);
                      return (
                        <tr
                          key={contact.id}
                          onClick={() => setSelectedContactId(contact.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-[#F6F7F8]' : 'hover:bg-[#FAFAFB]'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#17181C]">{contact.fullName}</p>
                            <MetaRow items={[contact.businessName, contact.email || contact.phone]} />
                          </td>
                          <td className="py-3 px-4 text-[13px] text-[#4A4F5A]">
                            {STATUS_LABELS[contact.status]}
                          </td>
                          <td className="py-3 px-4 text-[13px] text-[#646872] hidden md:table-cell">
                            {contact.segment}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[12px] text-[#646872] hidden sm:table-cell">
                            {contact.nextReminder ? formatDate(contact.nextReminder) : '—'}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-right text-[#17181C]">
                            {formatPln(relatedOrders || contact.totalValuePln)}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredContacts.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[13px] text-[#646872]">
                          Brak wyników spełniających kryteria wyszukiwania.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>

              {selectedContact && (
                <Card className="lg:col-span-5 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E4E6EA]">
                    <div>
                      <h3 className="text-[17px] font-semibold text-[#17181C]">
                        {selectedContact.fullName}
                      </h3>
                      <MetaRow
                        items={[
                          selectedContact.businessName,
                          STATUS_LABELS[selectedContact.status],
                          selectedContact.source,
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteContact(selectedContact)}
                      title="Poproś o usunięcie kontaktu (Centrum Zatwierdzeń)"
                      className="p-1.5 rounded-lg text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[13px]">
                    <div>
                      <p className="text-[#646872] text-[12px]">E-mail</p>
                      <p className="text-[#17181C] break-all">{selectedContact.email || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#646872] text-[12px]">Telefon</p>
                      <p className="font-mono text-[#17181C]">{selectedContact.phone || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#646872] text-[12px]">Status</p>
                      <Select
                        value={selectedContact.status}
                        onChange={(e) =>
                          onUpdateContact({
                            ...selectedContact,
                            status: e.target.value as CrmContact['status'],
                          })
                        }
                        className="mt-1 py-1.5 text-[13px]"
                      >
                        <option value="lead">Lead</option>
                        <option value="aktywny">Aktywny</option>
                        <option value="vip">Kluczowy (VIP)</option>
                        <option value="nieaktywny">Nieaktywny</option>
                      </Select>
                    </div>
                    <div>
                      <p className="text-[#646872] text-[12px]">Następne przypomnienie</p>
                      <Input
                        type="date"
                        value={selectedContact.nextReminder}
                        onChange={(e) =>
                          onUpdateContact({
                            ...selectedContact,
                            nextReminder: e.target.value,
                          })
                        }
                        className="mt-1 py-1.5 text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E4E6EA] space-y-3">
                    <h4 className="text-[13px] font-semibold text-[#17181C]">Historia kontaktów i notatki</h4>
                    <form onSubmit={submitNote} className="space-y-2">
                      <Textarea
                        rows={2}
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="Dodaj notatkę po rozmowie lub spotkaniu…"
                      />
                      <Button type="submit" size="sm" variant="secondary" disabled={!newNote.trim()}>
                        Zapisz notatkę
                      </Button>
                    </form>
                    <div className="divide-y divide-[#E4E6EA]">
                      {selectedContact.notes.length === 0 ? (
                        <p className="text-[12px] text-[#646872] py-2">Brak notatek.</p>
                      ) : (
                        selectedContact.notes.map((n) => (
                          <div key={n.id} className="py-2.5">
                            <p className="text-[13px] text-[#17181C]">{n.text}</p>
                            <MetaRow items={[n.author, formatDateTime(n.createdAt)]} />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          {workspace.tasks.length === 0 ? (
            <EmptyState
              title="Brak zadań i przypomnień"
              description="Dodaj pierwsze zadanie handlowe lub przypomnienie powiązane z klientem."
              action={
                <Button onClick={() => setAddTaskOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Dodaj zadanie
                </Button>
              }
            />
          ) : (
            <Card className="divide-y divide-[#E4E6EA]">
              {workspace.tasks.map((task) => {
                const contact = workspace.contacts.find((c) => c.id === task.contactId);
                return (
                  <div key={task.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <label className="flex items-start gap-3 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={task.status === 'gotowe'}
                        onChange={() => onToggleTaskStatus(task.id)}
                        className="mt-1 accent-[#17181C]"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-[14px] font-medium ${
                            task.status === 'gotowe' ? 'line-through text-[#8A8F9A]' : 'text-[#17181C]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <MetaRow
                          items={[
                            `Priorytet: ${task.priority}`,
                            contact?.fullName,
                            task.dueDate ? `Termin: ${formatDate(task.dueDate)}` : undefined,
                            task.assignedTo,
                          ]}
                        />
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label="Usuń zadanie"
                      className="p-1.5 rounded-lg text-[#646872] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </Card>
          )}
        </div>
      )}

      {/* Add contact modal */}
      <Modal
        open={addContactOpen}
        title="Nowy kontakt w CRM"
        onClose={() => setAddContactOpen(false)}
      >
        <form onSubmit={submitContact} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Imię i nazwisko *">
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field label="Nazwa firmy">
              <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="E-mail">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Telefon">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as CrmContact['status'])}>
                <option value="lead">Lead</option>
                <option value="aktywny">Aktywny</option>
                <option value="vip">VIP</option>
                <option value="nieaktywny">Nieaktywny</option>
              </Select>
            </Field>
            <Field label="Segment">
              <Input value={segment} onChange={(e) => setSegment(e.target.value)} />
            </Field>
            <Field label="Przypomnienie">
              <Input type="date" value={nextReminder} onChange={(e) => setNextReminder(e.target.value)} />
            </Field>
          </div>
          <Field label="Źródło pozyskania">
            <Input value={source} onChange={(e) => setSource(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddContactOpen(false)}>
              Anuluj
            </Button>
            <Button type="submit">Zapisz klienta</Button>
          </div>
        </form>
      </Modal>

      {/* Add task modal */}
      <Modal open={addTaskOpen} title="Nowe zadanie CRM" onClose={() => setAddTaskOpen(false)}>
        <form onSubmit={submitTask} className="space-y-4">
          <Field label="Treść zadania *">
            <Input
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="np. Oddzwonić z wyceną"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Termin">
              <Input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
            </Field>
            <Field label="Priorytet">
              <Select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as CrmTask['priority'])}
              >
                <option value="niski">Niski</option>
                <option value="sredni">Średni</option>
                <option value="wysoki">Wysoki</option>
              </Select>
            </Field>
          </div>
          {workspace.contacts.length > 0 && (
            <Field label="Powiązany klient">
              <Select value={taskContactId} onChange={(e) => setTaskContactId(e.target.value)}>
                <option value="">Brak</option>
                {workspace.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddTaskOpen(false)}>
              Anuluj
            </Button>
            <Button type="submit">Dodaj zadanie</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
