import { useState } from 'react';
import { Download, Plus, ShieldCheck, Wand2 } from 'lucide-react';
import type {
  AgentId,
  ApprovalCategory,
  CompanyProfile,
  CompanyWorkspaceData,
  ProductOrService,
  SalesDeal,
  SalesOffer,
  SalesOrder,
} from '../shared/types.ts';
import { generateAiContent } from '../utils/api.ts';
import { createId, formatDate, formatPln, getCompanyContext } from '../utils/storage.ts';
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

interface SalesModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onAddDeal: (deal: SalesDeal) => void;
  onUpdateDealStage: (dealId: string, stage: SalesDeal['stage']) => void;
  onAddOffer: (offer: SalesOffer) => void;
  onAddProduct: (product: ProductOrService) => void;
  onAddOrder: (order: SalesOrder) => void;
  onUpdateOrderStatus: (orderId: string, status: SalesOrder['status']) => void;
  onSendToApproval: (
    agentId: AgentId,
    category: ApprovalCategory,
    title: string,
    summary: string,
    exactPayload: string
  ) => void;
  onIncrementAiUsage: () => void;
}

const STAGES: { id: SalesDeal['stage']; label: string }[] = [
  { id: 'nowa', label: 'Nowa szansa' },
  { id: 'kontakt', label: 'Kontakt' },
  { id: 'oferta', label: 'Wysłana oferta' },
  { id: 'negocjacje', label: 'Negocjacje' },
  { id: 'wygrana', label: 'Wygrana' },
  { id: 'przegrana', label: 'Przegrana' },
];

export function SalesModule({
  company,
  workspace,
  globalEmergencyStop,
  onAddDeal,
  onUpdateDealStage,
  onAddOffer,
  onAddProduct,
  onAddOrder,
  onUpdateOrderStatus,
  onSendToApproval,
  onIncrementAiUsage,
}: SalesModuleProps) {
  const [tab, setTab] = useState<'lejek' | 'oferty' | 'produkty' | 'zamowienia'>('lejek');
  const [dealModal, setDealModal] = useState(false);
  const [offerModal, setOfferModal] = useState(false);
  const [productModal, setProductModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Deal form
  const [dealTitle, setDealTitle] = useState('');
  const [dealClient, setDealClient] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [dealFollowUp, setDealFollowUp] = useState('');

  // Offer form
  const [offerTitle, setOfferTitle] = useState('');
  const [offerClient, setOfferClient] = useState('');
  const [offerAmount, setOfferAmount] = useState('');
  const [offerValid, setOfferValid] = useState('');
  const [offerContent, setOfferContent] = useState('');

  // Product form
  const [prodName, setProdName] = useState('');
  const [prodType, setProdType] = useState<ProductOrService['type']>('usluga');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCost, setProdCost] = useState('');
  const [prodCat, setProdCat] = useState('');

  // Order form
  const [orderClient, setOrderClient] = useState('');
  const [orderTotal, setOrderTotal] = useState('');
  const [orderCost, setOrderCost] = useState('');
  const [orderSource, setOrderSource] = useState<SalesOrder['source']>('bezposrednie');

  async function generateOfferDraft() {
    if (company.emergencyStop || globalEmergencyStop) {
      setAiError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await generateAiContent({
        agentId: 'sales',
        taskType: 'sales_offer',
        brief: `Przygotuj szkic oferty handlowej: "${offerTitle || 'Oferta współpracy'}" dla klienta: "${offerClient || 'klient docelowy'}". Kwota netto do uwzględnienia: ${offerAmount ? `${offerAmount} zł` : 'do uzupełnienia'}.`,
        companyContext: getCompanyContext(company, workspace),
      });
      setOfferContent(res.text);
      onIncrementAiUsage();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Nie udało się wygenerować szkicu.');
    } finally {
      setAiLoading(false);
    }
  }

  function submitDeal(e: React.FormEvent) {
    e.preventDefault();
    if (!dealTitle.trim()) return;
    onAddDeal({
      id: createId('deal'),
      companyId: company.id,
      title: dealTitle.trim(),
      contactName: dealClient.trim() || 'Bez nazwy',
      valuePln: Number(dealValue.replace(',', '.')) || 0,
      stage: 'nowa',
      expectedClose: '',
      followUpDate: dealFollowUp,
      notes: '',
      createdAt: new Date().toISOString(),
    });
    setDealTitle('');
    setDealClient('');
    setDealValue('');
    setDealFollowUp('');
    setDealModal(false);
  }

  function submitOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!offerTitle.trim()) return;
    const number = `OF/${new Date().getFullYear()}/${String(workspace.offers.length + 1).padStart(3, '0')}`;
    const offer: SalesOffer = {
      id: createId('off'),
      companyId: company.id,
      number,
      title: offerTitle.trim(),
      clientName: offerClient.trim() || 'Klient',
      amountNetPln: Number(offerAmount.replace(',', '.')) || 0,
      vatRate: 23,
      status: 'szkic',
      validUntil: offerValid,
      content: offerContent.trim(),
      createdAt: new Date().toISOString(),
    };
    onAddOffer(offer);
    setOfferTitle('');
    setOfferClient('');
    setOfferAmount('');
    setOfferValid('');
    setOfferContent('');
    setOfferModal(false);
  }

  function submitProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!prodName.trim()) return;
    onAddProduct({
      id: createId('prd'),
      companyId: company.id,
      name: prodName.trim(),
      type: prodType,
      sku: '',
      category: prodCat.trim() || 'Ogólna',
      priceNetPln: Number(prodPrice.replace(',', '.')) || 0,
      vatRate: 23,
      costPln: Number(prodCost.replace(',', '.')) || 0,
      stockQty: prodType === 'produkt' ? 0 : null,
      active: true,
      channel: 'stacjonarny',
      description: '',
      createdAt: new Date().toISOString(),
    });
    setProdName('');
    setProdPrice('');
    setProdCost('');
    setProdCat('');
    setProductModal(false);
  }

  function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    const total = Number(orderTotal.replace(',', '.'));
    if (!orderClient.trim() || !Number.isFinite(total)) return;
    onAddOrder({
      id: createId('ord'),
      companyId: company.id,
      number: `ZAM/${new Date().getFullYear()}/${String(workspace.orders.length + 1).padStart(4, '0')}`,
      clientName: orderClient.trim(),
      source: orderSource,
      totalGrossPln: total,
      costPln: Number(orderCost.replace(',', '.')) || 0,
      status: 'nowe',
      createdAt: new Date().toISOString(),
    });
    setOrderClient('');
    setOrderTotal('');
    setOrderCost('');
    setOrderModal(false);
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Sprzedaż"
        description="Lejek szans, oferty handlowe (z asystentem AI i zatwierdzaniem), katalog produktów/usług oraz rejestr zamówień."
        actions={
          <>
            {tab === 'zamowienia' && workspace.orders.length > 0 && (
              <Button
                variant="secondary"
                onClick={() =>
                  downloadCsv(
                    `biznespilot-zamowienia-${company.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`,
                    ['Numer', 'Klient', 'Źródło', 'Status', 'Brutto (PLN)', 'Koszt (PLN)', 'Data'],
                    workspace.orders.map((o) => [
                      o.number,
                      o.clientName,
                      o.source,
                      o.status,
                      o.totalGrossPln.toFixed(2),
                      o.costPln.toFixed(2),
                      o.createdAt.slice(0, 10),
                    ])
                  )
                }
              >
                <Download className="w-4 h-4" />
                Eksport CSV
              </Button>
            )}
            <Button
              onClick={() => {
                if (tab === 'lejek') setDealModal(true);
                else if (tab === 'oferty') setOfferModal(true);
                else if (tab === 'produkty') setProductModal(true);
                else setOrderModal(true);
              }}
            >
              <Plus className="w-4 h-4" />
              {tab === 'lejek'
                ? 'Nowa szansa'
                : tab === 'oferty'
                  ? 'Nowa oferta'
                  : tab === 'produkty'
                    ? 'Dodaj pozycję'
                    : 'Nowe zamówienie'}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF0F2] rounded-lg w-fit">
        {[
          { id: 'lejek', label: `Lejek (${workspace.deals.length})` },
          { id: 'oferty', label: `Oferty (${workspace.offers.length})` },
          { id: 'produkty', label: `Produkty i usługi (${workspace.products.length})` },
          { id: 'zamowienia', label: `Zamówienia (${workspace.orders.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-1.5 text-[13px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#17181C] shadow-xs' : 'text-[#646872] hover:text-[#17181C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'lejek' && (
        workspace.deals.length === 0 ? (
          <EmptyState
            title="Lejek sprzedaży jest pusty"
            description="Dodaj pierwszą szansę sprzedaży, aby monitorować etapy, follow-upy i przewidywaną wartość przychodów."
            action={<Button onClick={() => setDealModal(true)}>Dodaj pierwszą szansę</Button>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {STAGES.map((stage) => {
              const items = workspace.deals.filter((d) => d.stage === stage.id);
              const stageSum = items.reduce((s, d) => s + d.valuePln, 0);
              return (
                <Card key={stage.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E4E6EA]">
                    <h3 className="text-[13px] font-semibold text-[#17181C]">
                      {stage.label} ({items.length})
                    </h3>
                    <span className="font-mono tabular-nums text-[12px] text-[#646872]">
                      {formatPln(stageSum)}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[12px] text-[#8A8F9A] py-2">Brak szans</p>
                  ) : (
                    <div className="divide-y divide-[#E4E6EA]">
                      {items.map((d) => (
                        <div key={d.id} className="py-3 space-y-2">
                          <div>
                            <p className="text-[14px] font-medium text-[#17181C]">{d.title}</p>
                            <MetaRow
                              items={[
                                d.contactName,
                                formatPln(d.valuePln),
                                d.followUpDate ? `Follow-up: ${formatDate(d.followUpDate)}` : undefined,
                              ]}
                            />
                          </div>
                          <Select
                            value={d.stage}
                            onChange={(e) => onUpdateDealStage(d.id, e.target.value as SalesDeal['stage'])}
                            className="py-1 text-[12px]"
                          >
                            {STAGES.map((s) => (
                              <option key={s.id} value={s.id}>
                                Etap: {s.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      )}

      {tab === 'oferty' && (
        workspace.offers.length === 0 ? (
          <EmptyState
            title="Brak utworzonych ofert"
            description="Utwórz projekt oferty ręcznie lub wygeneruj szkic przy pomocy Agenta Sprzedaży. Wysyłka do klienta i zobowiązania cenowe wymagają zatwierdzenia."
            action={<Button onClick={() => setOfferModal(true)}>Utwórz pierwszą ofertę</Button>}
          />
        ) : (
          <Card className="divide-y divide-[#E4E6EA]">
            {workspace.offers.map((offer) => (
              <div key={offer.id} className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <p className="text-[15px] font-semibold text-[#17181C]">
                    {offer.number} — {offer.title}
                  </p>
                  <MetaRow
                    items={[
                      offer.clientName,
                      `${formatPln(offer.amountNetPln)} netto`,
                      offer.validUntil ? `Ważna do: ${formatDate(offer.validUntil)}` : undefined,
                      `Status: ${offer.status}`,
                    ]}
                  />
                  {offer.content && (
                    <p className="text-[13px] text-[#4A4F5A] whitespace-pre-wrap pt-2 max-w-2xl">
                      {offer.content.slice(0, 320)}{offer.content.length > 320 ? '…' : ''}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onSendToApproval(
                      'sales',
                      'zmiana_ceny_zobowiazanie',
                      `Zatwierdź ofertę ${offer.number} dla: ${offer.clientName}`,
                      `Oferta na kwotę ${formatPln(offer.amountNetPln)} netto (+${offer.vatRate}% VAT).`,
                      `${offer.number} — ${offer.title}\nKlient: ${offer.clientName}\nKwota netto: ${offer.amountNetPln.toFixed(2)} zł (+${offer.vatRate}% VAT)\n\n${offer.content}`
                    )
                  }
                >
                  <ShieldCheck className="w-4 h-4" />
                  Do zatwierdzenia
                </Button>
              </div>
            ))}
          </Card>
        )
      )}

      {tab === 'produkty' && (
        workspace.products.length === 0 ? (
          <EmptyState
            title="Brak produktów i usług w katalogu"
            description="Dodaj ofertę swojej firmy, aby wyceniać zamówienia i dostarczać agentom AI dokładnych informacji."
            action={<Button onClick={() => setProductModal(true)}>Dodaj pierwszy produkt lub usługę</Button>}
          />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                  <th className="py-3 px-4 font-medium">Nazwa</th>
                  <th className="py-3 px-4 font-medium">Typ</th>
                  <th className="py-3 px-4 font-medium hidden sm:table-cell">Kategoria</th>
                  <th className="py-3 px-4 font-medium text-right">Cena netto</th>
                  <th className="py-3 px-4 font-medium text-right">Koszt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EA] text-[14px]">
                {workspace.products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-medium text-[#17181C]">{p.name}</td>
                    <td className="py-3 px-4 text-[13px] text-[#646872]">
                      {p.type === 'produkt' ? 'Produkt' : 'Usługa'}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#646872] hidden sm:table-cell">
                      {p.category}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-right">
                      {formatPln(p.priceNetPln)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-right text-[#646872]">
                      {formatPln(p.costPln)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      )}

      {tab === 'zamowienia' && (
        workspace.orders.length === 0 ? (
          <EmptyState
            title="Brak zarejestrowanych zamówień"
            description="Wprowadź rzeczywiste zamówienia — na ich podstawie Pulpit i Analityka wyliczą przychody i marżę."
            action={<Button onClick={() => setOrderModal(true)}>Dodaj zamówienie</Button>}
          />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                  <th className="py-3 px-4 font-medium">Numer</th>
                  <th className="py-3 px-4 font-medium">Klient</th>
                  <th className="py-3 px-4 font-medium hidden sm:table-cell">Źródło</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Kwota brutto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EA] text-[14px]">
                {workspace.orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 px-4 font-mono text-[13px] text-[#17181C]">{ord.number}</td>
                    <td className="py-3 px-4 text-[#17181C]">{ord.clientName}</td>
                    <td className="py-3 px-4 text-[13px] text-[#646872] hidden sm:table-cell">
                      {ord.source}
                    </td>
                    <td className="py-3 px-4">
                      <Select
                        value={ord.status}
                        onChange={(e) => onUpdateOrderStatus(ord.id, e.target.value as SalesOrder['status'])}
                        className="py-1 text-[12px] w-36"
                      >
                        <option value="nowe">Nowe</option>
                        <option value="w_realizacji">W realizacji</option>
                        <option value="wyslane">Wysłane</option>
                        <option value="zakonczone">Zakończone</option>
                        <option value="anulowane">Anulowane</option>
                      </Select>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-right font-medium text-[#17181C]">
                      {formatPln(ord.totalGrossPln)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      )}

      {/* Modals */}
      <Modal open={dealModal} title="Nowa szansa sprzedaży" onClose={() => setDealModal(false)}>
        <form onSubmit={submitDeal} className="space-y-4">
          <Field label="Tytuł szansy *">
            <Input required value={dealTitle} onChange={(e) => setDealTitle(e.target.value)} />
          </Field>
          <Field label="Klient">
            <Input value={dealClient} onChange={(e) => setDealClient(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Szacowana wartość (zł)">
              <Input value={dealValue} onChange={(e) => setDealValue(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Data follow-upu">
              <Input type="date" value={dealFollowUp} onChange={(e) => setDealFollowUp(e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDealModal(false)}>Anuluj</Button>
            <Button type="submit">Zapisz szansę</Button>
          </div>
        </form>
      </Modal>

      <Modal open={offerModal} title="Nowa oferta handlowa" onClose={() => setOfferModal(false)} wide>
        <form onSubmit={submitOffer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Tytuł oferty *">
              <Input required value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} />
            </Field>
            <Field label="Klient *">
              <Input required value={offerClient} onChange={(e) => setOfferClient(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kwota netto (zł)">
              <Input value={offerAmount} onChange={(e) => setOfferAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Ważna do">
              <Input type="date" value={offerValid} onChange={(e) => setOfferValid(e.target.value)} />
            </Field>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#17181C]">Treść oferty</span>
            <Button type="button" size="sm" variant="secondary" onClick={generateOfferDraft} disabled={aiLoading}>
              <Wand2 className="w-3.5 h-3.5" />
              {aiLoading ? 'Generowanie…' : 'Szkic od Agenta Sprzedaży'}
            </Button>
          </div>
          {aiError && <p className="text-[12px] text-[#B91C1C]">{aiError}</p>}
          <Textarea
            rows={6}
            value={offerContent}
            onChange={(e) => setOfferContent(e.target.value)}
            placeholder="Zakres, harmonogram, warunki płatności…"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOfferModal(false)}>Anuluj</Button>
            <Button type="submit">Zapisz szkic oferty</Button>
          </div>
        </form>
      </Modal>

      <Modal open={productModal} title="Nowy produkt lub usługa" onClose={() => setProductModal(false)}>
        <form onSubmit={submitProduct} className="space-y-4">
          <Field label="Nazwa *">
            <Input required value={prodName} onChange={(e) => setProdName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Typ">
              <Select value={prodType} onChange={(e) => setProdType(e.target.value as ProductOrService['type'])}>
                <option value="usluga">Usługa</option>
                <option value="produkt">Produkt</option>
              </Select>
            </Field>
            <Field label="Kategoria">
              <Input value={prodCat} onChange={(e) => setProdCat(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Cena netto (zł)">
              <Input value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Koszt własny (zł)">
              <Input value={prodCost} onChange={(e) => setProdCost(e.target.value)} placeholder="0" />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setProductModal(false)}>Anuluj</Button>
            <Button type="submit">Dodaj pozycję</Button>
          </div>
        </form>
      </Modal>

      <Modal open={orderModal} title="Rejestracja zamówienia" onClose={() => setOrderModal(false)}>
        <form onSubmit={submitOrder} className="space-y-4">
          <Field label="Klient *">
            <Input required value={orderClient} onChange={(e) => setOrderClient(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kwota brutto (zł) *">
              <Input required value={orderTotal} onChange={(e) => setOrderTotal(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Koszt realizacji (zł)">
              <Input value={orderCost} onChange={(e) => setOrderCost(e.target.value)} placeholder="0" />
            </Field>
          </div>
          <Field label="Źródło">
            <Select value={orderSource} onChange={(e) => setOrderSource(e.target.value as SalesOrder['source'])}>
              <option value="bezposrednie">Bezpośrednie</option>
              <option value="oferta">Z oferty</option>
              <option value="woocommerce">WooCommerce (ręcznie)</option>
              <option value="shopify">Shopify (ręcznie)</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOrderModal(false)}>Anuluj</Button>
            <Button type="submit">Zapisz zamówienie</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
