import { useState } from 'react';
import { Plus, ShieldCheck, Wand2 } from 'lucide-react';
import type {
  AgentId,
  ApprovalCategory,
  CompanyProfile,
  CompanyWorkspaceData,
  ProductOrService,
  SupportChannel,
  SupportThread,
} from '../shared/types.ts';
import { generateAiContent } from '../utils/api.ts';
import { createId, formatDateTime, formatPln, getCompanyContext } from '../utils/storage.ts';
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

interface SupportEcommerceModuleProps {
  mode: 'support' | 'ecommerce';
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onAddThread: (thread: SupportThread) => void;
  onUpdateThread: (thread: SupportThread) => void;
  onAddProduct: (product: ProductOrService) => void;
  onSendToApproval: (
    agentId: AgentId,
    category: ApprovalCategory,
    title: string,
    summary: string,
    exactPayload: string
  ) => void;
  onIncrementAiUsage: () => void;
}

export function SupportEcommerceModule({
  mode,
  company,
  workspace,
  globalEmergencyStop,
  onAddThread,
  onUpdateThread,
  onAddProduct,
  onSendToApproval,
  onIncrementAiUsage,
}: SupportEcommerceModuleProps) {
  const [threadModal, setThreadModal] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // New thread fields
  const [channel, setChannel] = useState<SupportChannel>('email');
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [subject, setSubject] = useState('');
  const [initialMessage, setInitialMessage] = useState('');

  // E-commerce product modal
  const [productModal, setProductModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodChannel, setProdChannel] = useState<ProductOrService['channel']>('woocommerce');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');

  const selectedThread = workspace.supportThreads.find((t) => t.id === selectedThreadId) ?? null;

  async function generateSupportReply() {
    if (!selectedThread) return;
    if (company.emergencyStop || globalEmergencyStop) {
      setAiError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const conversation = selectedThread.messages
        .map((m) => `${m.sender}: ${m.text}`)
        .join('\n');
      const res = await generateAiContent({
        agentId: 'support',
        taskType: 'support_reply',
        brief: `Przygotuj odpowiedź na zgłoszenie klienta ${selectedThread.customerName} (kanał: ${selectedThread.channel}, temat: ${selectedThread.subject}).\nHistoria rozmowy:\n${conversation}`,
        companyContext: getCompanyContext(company, workspace),
      });
      setReplyDraft(res.text);
      onIncrementAiUsage();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Błąd generowania odpowiedzi.');
    } finally {
      setAiLoading(false);
    }
  }

  async function generateProductDesc() {
    if (company.emergencyStop || globalEmergencyStop) {
      setAiError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await generateAiContent({
        agentId: 'ecommerce',
        taskType: 'ecommerce_description',
        brief: `Napisz opis produktu do sklepu (${prodChannel}): ${prodName || 'Produkt'}, cena netto: ${prodPrice || 'do ustalenia'} zł.`,
        companyContext: getCompanyContext(company, workspace),
      });
      setProdDesc(res.text);
      onIncrementAiUsage();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Błąd generowania opisu.');
    } finally {
      setAiLoading(false);
    }
  }

  function submitThread(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !subject.trim() || !initialMessage.trim()) return;
    const now = new Date().toISOString();
    const thread: SupportThread = {
      id: createId('thr'),
      companyId: company.id,
      channel,
      customerName: customerName.trim(),
      customerContact: customerContact.trim(),
      subject: subject.trim(),
      status: 'otwarte',
      messages: [
        {
          id: createId('sm'),
          sender: 'klient',
          text: initialMessage.trim(),
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    onAddThread(thread);
    setSelectedThreadId(thread.id);
    setCustomerName('');
    setCustomerContact('');
    setSubject('');
    setInitialMessage('');
    setThreadModal(false);
  }

  function saveReplyAsDraft() {
    if (!selectedThread || !replyDraft.trim()) return;
    const now = new Date().toISOString();
    onUpdateThread({
      ...selectedThread,
      status: 'czeka_na_zgode',
      updatedAt: now,
      messages: [
        ...selectedThread.messages,
        {
          id: createId('sm'),
          sender: 'ai_szkic',
          text: replyDraft.trim(),
          createdAt: now,
        },
      ],
    });
    onSendToApproval(
      'support',
      'wiadomosc_do_klienta',
      `Odpowiedź (${selectedThread.channel}): ${selectedThread.subject}`,
      `Odbiorca: ${selectedThread.customerName} (${selectedThread.customerContact || 'brak kontaktu'})`,
      `Kanał: ${selectedThread.channel}\nOdbiorca: ${selectedThread.customerName}\nTemat: ${selectedThread.subject}\n\n${replyDraft.trim()}`
    );
    setReplyDraft('');
  }

  function submitProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!prodName.trim()) return;
    onAddProduct({
      id: createId('prd'),
      companyId: company.id,
      name: prodName.trim(),
      type: 'produkt',
      sku: prodSku.trim(),
      category: 'E-commerce',
      priceNetPln: Number(prodPrice.replace(',', '.')) || 0,
      vatRate: 23,
      costPln: 0,
      stockQty: 0,
      active: true,
      channel: prodChannel,
      description: prodDesc.trim(),
      createdAt: new Date().toISOString(),
    });
    setProdName('');
    setProdSku('');
    setProdPrice('');
    setProdDesc('');
    setProductModal(false);
  }

  if (mode === 'support') {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Obsługa klienta"
          description="Wspólna skrzynka zgłoszeń (e-mail, formularz, czat na stronie, SMS). Szkice AI trafiają do Centrum Zatwierdzeń przed wysłaniem."
          actions={
            <Button onClick={() => setThreadModal(true)}>
              <Plus className="w-4 h-4" />
              Dodaj zgłoszenie
            </Button>
          }
        />

        {workspace.supportThreads.length === 0 ? (
          <EmptyState
            title="Skrzynka wiadomości jest pusta"
            description="Automatyczne pobieranie e-maili (IMAP/SMTP), formularzy i SMS wymaga konfiguracji produkcyjnej. Możesz już teraz rejestrować zgłoszenia i tworzyć odpowiedzi z Agentem Obsługi Klienta."
            action={<Button onClick={() => setThreadModal(true)}>Zarejestruj pierwsze zgłoszenie</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-5 divide-y divide-[#E4E6EA]">
              {workspace.supportThreads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedThreadId(t.id);
                    setAiError('');
                  }}
                  className={`w-full text-left p-4 cursor-pointer transition-colors ${
                    selectedThreadId === t.id ? 'bg-[#F6F7F8]' : 'hover:bg-[#FAFAFB]'
                  }`}
                >
                  <p className="text-[14px] font-semibold text-[#17181C] truncate">{t.subject}</p>
                  <MetaRow items={[t.customerName, t.channel.toUpperCase(), t.status]} />
                </button>
              ))}
            </Card>

            <Card className="lg:col-span-7 p-5 space-y-4">
              {!selectedThread ? (
                <p className="text-[14px] text-[#646872] py-8 text-center">
                  Wybierz wątek z listy po lewej stronie.
                </p>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E4E6EA]">
                    <div>
                      <h3 className="text-[16px] font-semibold text-[#17181C]">
                        {selectedThread.subject}
                      </h3>
                      <MetaRow
                        items={[
                          selectedThread.customerName,
                          selectedThread.customerContact,
                          selectedThread.channel,
                        ]}
                      />
                    </div>
                    <Select
                      value={selectedThread.status}
                      onChange={(e) =>
                        onUpdateThread({
                          ...selectedThread,
                          status: e.target.value as SupportThread['status'],
                        })
                      }
                      className="w-40 py-1.5 text-[12px]"
                    >
                      <option value="otwarte">Otwarte</option>
                      <option value="czeka_na_zgode">Czeka na zgodę</option>
                      <option value="rozwiazane">Rozwiązane</option>
                    </Select>
                  </div>

                  <div className="space-y-3 max-h-72 overflow-y-auto scrollbar-thin">
                    {selectedThread.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-lg text-[13px] ${
                          m.sender === 'klient'
                            ? 'bg-[#F6F7F8] border border-[#E4E6EA]'
                            : 'bg-white border border-[#D4D7DD]'
                        }`}
                      >
                        <p className="text-[#17181C] whitespace-pre-wrap">{m.text}</p>
                        <MetaRow
                          items={[
                            m.sender === 'klient'
                              ? 'Klient'
                              : m.sender === 'ai_szkic'
                                ? 'Szkic AI (do zatwierdzenia)'
                                : 'Firma',
                            formatDateTime(m.createdAt),
                          ]}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[#E4E6EA] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#17181C]">Odpowiedź</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={generateSupportReply}
                        disabled={aiLoading}
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        {aiLoading ? 'Przygotowywanie…' : 'Szkic AI'}
                      </Button>
                    </div>
                    {aiError && <p className="text-[12px] text-[#B91C1C]">{aiError}</p>}
                    <Textarea
                      rows={4}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder="Napisz odpowiedź lub użyj przycisku Szkic AI…"
                    />
                    <div className="flex justify-end">
                      <Button size="sm" onClick={saveReplyAsDraft} disabled={!replyDraft.trim()}>
                        <ShieldCheck className="w-4 h-4" />
                        Wyślij do Centrum Zatwierdzeń
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          </div>
        )}

        <Modal open={threadModal} title="Nowe zgłoszenie klienta" onClose={() => setThreadModal(false)}>
          <form onSubmit={submitThread} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Kanał">
                <Select value={channel} onChange={(e) => setChannel(e.target.value as SupportChannel)}>
                  <option value="email">E-mail</option>
                  <option value="formularz">Formularz WWW</option>
                  <option value="czat">Czat na stronie</option>
                  <option value="sms">SMS</option>
                </Select>
              </Field>
              <Field label="Imię i nazwisko klienta *">
                <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </Field>
            </div>
            <Field label="Kontakt (e-mail / telefon)">
              <Input value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} />
            </Field>
            <Field label="Temat *">
              <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>
            <Field label="Treść wiadomości klienta *">
              <Textarea required rows={4} value={initialMessage} onChange={(e) => setInitialMessage(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setThreadModal(false)}>Anuluj</Button>
              <Button type="submit">Zapisz zgłoszenie</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  const ecomProducts = workspace.products.filter(
    (p) => p.channel === 'woocommerce' || p.channel === 'shopify' || p.type === 'produkt'
  );
  const ecomOrders = workspace.orders.filter(
    (o) => o.source === 'woocommerce' || o.source === 'shopify'
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="E-commerce"
        description="Katalog produktów i zamówień dla sprzedaży internetowej oraz przygotowanie pod integracje WooCommerce i Shopify."
        actions={
          <Button onClick={() => setProductModal(true)}>
            <Plus className="w-4 h-4" />
            Dodaj produkt
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-[#17181C]">WooCommerce</h2>
          <p className="mt-1 text-[13px] text-[#646872]">
            Integracja planowana — wymaga produkcyjnego połączenia REST API (Consumer Key/Secret) i bezpiecznych webhooków po stronie backendu.
          </p>
        </Card>
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-[#17181C]">Shopify</h2>
          <p className="mt-1 text-[13px] text-[#646872]">
            Integracja planowana — wymaga utworzenia aplikacji Shopify Admin API i autoryzacji OAuth dla konkretnego sklepu.
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h3 className="text-[15px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
            Produkty ({ecomProducts.length})
          </h3>
          {ecomProducts.length === 0 ? (
            <p className="py-6 text-[13px] text-[#646872]">
              Brak produktów w katalogu e-commerce.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E6EA]">
              {ecomProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#17181C]">{p.name}</p>
                    <MetaRow items={[p.channel, p.sku ? `SKU: ${p.sku}` : undefined]} />
                  </div>
                  <span className="font-mono tabular-nums text-[13px] text-[#17181C] shrink-0">
                    {formatPln(p.priceNetPln)} netto
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="text-[15px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
            Zamówienia ze sklepów ({ecomOrders.length})
          </h3>
          {ecomOrders.length === 0 ? (
            <p className="py-6 text-[13px] text-[#646872]">
              Brak zamówień WooCommerce / Shopify. Zamówienia dodane w module Sprzedaż ze źródłem sklepu pojawią się tutaj.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E6EA]">
              {ecomOrders.map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium text-[#17181C]">{o.number}</p>
                    <MetaRow items={[o.clientName, o.source, o.status]} />
                  </div>
                  <span className="font-mono tabular-nums text-[13px] text-[#17181C]">
                    {formatPln(o.totalGrossPln)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={productModal} title="Nowy produkt e-commerce" onClose={() => setProductModal(false)} wide>
        <form onSubmit={submitProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nazwa produktu *">
              <Input required value={prodName} onChange={(e) => setProdName(e.target.value)} />
            </Field>
            <Field label="Kanał docelowy">
              <Select value={prodChannel} onChange={(e) => setProdChannel(e.target.value as ProductOrService['channel'])}>
                <option value="woocommerce">WooCommerce</option>
                <option value="shopify">Shopify</option>
                <option value="b2b">B2B</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="SKU / kod">
              <Input value={prodSku} onChange={(e) => setProdSku(e.target.value)} />
            </Field>
            <Field label="Cena netto (zł)">
              <Input value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} placeholder="0" />
            </Field>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#17181C]">Opis produktu</span>
            <Button type="button" size="sm" variant="secondary" onClick={generateProductDesc} disabled={aiLoading}>
              <Wand2 className="w-3.5 h-3.5" />
              {aiLoading ? 'Generowanie…' : 'Opis z AI'}
            </Button>
          </div>
          {aiError && <p className="text-[12px] text-[#B91C1C]">{aiError}</p>}
          <Textarea rows={5} value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setProductModal(false)}>Anuluj</Button>
            <Button type="submit">Zapisz produkt</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
