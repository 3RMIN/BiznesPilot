import { useEffect, useRef, useState } from 'react';
import { CreditCard, Download, Trash2, Upload } from 'lucide-react';
import { EXTERNAL_INTEGRATIONS, ROADMAP_STAGES } from '../shared/catalogs.ts';
import type {
  ApiAiStatus,
  CompanyProfile,
  CompanyWorkspaceData,
  PlatformSettings,
} from '../shared/types.ts';
import { fetchPaymentStatus, prepareHotPayCheckout } from '../utils/api.ts';
import { exportCompanyJson, formatDate, formatPln } from '../utils/storage.ts';
import { downloadLaravelMySqlSchema } from '../utils/exportImport.ts';
import { Button, Card, MetaRow, Modal, SectionHeader } from './ui.tsx';

interface BillingAndDocsModuleProps {
  mode: 'billing' | 'architecture';
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  allCompaniesCount: number;
  settings: PlatformSettings;
  aiStatus: ApiAiStatus | null;
  onCancelSubscription: () => void;
  onExportData: () => void;
  onImportBackupText: (rawJson: string) => void;
  onDeleteCompany: () => void;
}

export function BillingAndDocsModule({
  mode,
  company,
  workspace,
  allCompaniesCount,
  settings,
  aiStatus,
  onCancelSubscription,
  onExportData,
  onImportBackupText,
  onDeleteCompany,
}: BillingAndDocsModuleProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [importError, setImportError] = useState('');
  const [hotpayConfigured, setHotpayConfigured] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [payMessage, setPayMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== 'billing') return;
    let active = true;
    fetchPaymentStatus()
      .then((s) => {
        if (active) setHotpayConfigured(s.hotpayConfigured);
      })
      .catch(() => {
        if (active) setHotpayConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  async function handleHotPayCheckout() {
    setPayMessage('');
    setPayLoading(true);
    try {
      const prepared = await prepareHotPayCheckout({
        companyId: company.id,
        companyName: company.name,
        ownerEmail: company.ownerEmail,
        planTier: company.planTier,
      });
      // Build safe POST form targeting HotPay official gateway endpoint
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = prepared.endpoint;
      form.target = '_blank';
      form.rel = 'noopener noreferrer';
      Object.entries(prepared.fields).forEach(([k, v]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = v;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
      document.body.removeChild(form);
      setPayMessage(`Otwarto formularz płatności HotPay dla zamówienia ${prepared.orderId} (${prepared.amountPln} zł).`);
    } catch (err) {
      setPayMessage(err instanceof Error ? err.message : 'Nie udało się rozpocząć płatności HotPay.');
    } finally {
      setPayLoading(false);
    }
  }

  function handleBackupFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    if (file.size > 5 * 1024 * 1024) {
      setImportError('Plik kopii zapasowej przekracza dozwolony rozmiar 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportBackupText(String(reader.result || ''));
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Nie udało się odczytać kopii.');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  if (mode === 'billing') {
    const founderUsed = Math.min(settings.founderLimit, allCompaniesCount);
    const founderLeft = Math.max(0, settings.founderLimit - founderUsed);

    return (
      <div className="space-y-6">
        <SectionHeader
          title="Subskrypcja i RODO"
          description="Przejrzysty model płatności dla pierwszych 20 firm i kolejnych, zgodne z prawem zasady rezygnacji oraz pełna kontrola nad eksportem i usunięciem danych."
        />

        {/* Plans */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className={`p-6 space-y-4 ${company.planTier === 'founder' ? 'border-[#17181C]' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold text-[#17181C]">Plan Założycielski</h2>
                <p className="text-[13px] text-[#646872]">Pierwsze {settings.founderLimit} firm na stałych warunkach</p>
              </div>
              {company.planTier === 'founder' && (
                <span className="text-[12px] font-semibold text-[#B91C1C]">Aktywny plan</span>
              )}
            </div>
            <p className="font-mono tabular-nums text-[30px] font-bold text-[#17181C]">
              {formatPln(settings.founderPricePln)}
              <span className="text-[13px] font-sans font-normal text-[#646872]"> / mies.</span>
            </p>
            <ul className="space-y-1.5 text-[13px] text-[#4A4F5A]">
              <li>· Zespół 10 agentów AI (w miarę dostępności dostawcy)</li>
              <li>· Limit domyślny: {settings.defaultAiMonthlyLimit} zapytań AI / mies.</li>
              <li>· Wszystkie moduły CRM, Sprzedaż, Marketing, Automatyzacje</li>
              <li>· Pozostało miejsc założycielskich: {founderLeft} z {settings.founderLimit}</li>
            </ul>
          </Card>

          <Card className={`p-6 space-y-4 ${company.planTier === 'standard' ? 'border-[#17181C]' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold text-[#17181C]">Plan Standardowy</h2>
                <p className="text-[13px] text-[#646872]">Kolejne firmy od {settings.founderLimit + 1}. konta</p>
              </div>
              {company.planTier === 'standard' && (
                <span className="text-[12px] font-semibold text-[#B91C1C]">Aktywny plan</span>
              )}
            </div>
            <p className="font-mono tabular-nums text-[30px] font-bold text-[#17181C]">
              {formatPln(settings.standardPricePln)}
              <span className="text-[13px] font-sans font-normal text-[#646872]"> / mies.</span>
            </p>
            <ul className="space-y-1.5 text-[13px] text-[#4A4F5A]">
              <li>· Pełny zestaw modułów i 10 agentów AI</li>
              <li>· Centrum zatwierdzeń SHA-256 i dziennik operacji</li>
              <li>· Możliwość rozszerzenia limitu AI w Panelu Administratora</li>
            </ul>
          </Card>
        </div>

        {/* Current billing state & legal cancellation */}
        <Card className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E6EA]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#17181C]">Status bieżącego okresu</h2>
              <MetaRow
                items={[
                  `Status: ${company.subscriptionStatus}`,
                  `Cena: ${formatPln(company.planPricePln)} / mies.`,
                  `Cykl: ${formatDate(company.billingCycleStart)} – ${formatDate(company.billingCycleEnd)}`,
                ]}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={handleHotPayCheckout}
                disabled={payLoading}
              >
                <CreditCard className="w-4 h-4" />
                {payLoading ? 'Przygotowanie…' : 'Opłać przez HotPay'}
              </Button>
              {company.subscriptionStatus !== 'cancelled' && (
                <Button variant="secondary" size="sm" onClick={onCancelSubscription}>
                  Zrezygnuj z subskrypcji
                </Button>
              )}
            </div>
          </div>

          {payMessage && (
            <p className="text-[13px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
              {payMessage}
            </p>
          )}

          {/* Shared AI key notice */}
          <div className="p-4 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[13px] text-[#4A4F5A]">
            <p className="font-semibold text-[#17181C] mb-1">
              Wspólny klucz AI platformy — bez wklejania kluczy przez klientów
            </p>
            <p>
              Każda firma korzysta z jednego, centralnego klucza AI ustawionego wyłącznie po stronie serwera (<code className="font-mono text-[12px]">GEMINI_API_KEY</code>). Firmy nie konfigurują własnych kluczy API — zużycie jest kontrolowane miesięcznym limitem zapytań per firma ({company.aiRequestsUsed}/{company.aiMonthlyLimit}).
              {' '}Status bramki HotPay:{' '}
              <strong className="text-[#17181C]">
                {hotpayConfigured ? 'skonfigurowana' : 'wymaga kluczy na serwerze'}
              </strong>.
            </p>
          </div>

          {/* Gateway comparison table */}
          <div className="space-y-2.5 pt-2">
            <h3 className="text-[14px] font-semibold text-[#17181C]">
              Porównanie bramek płatności w Polsce (orientacyjne stawki dla firm)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                    <th className="py-2 pr-4 font-medium">Operator</th>
                    <th className="py-2 pr-4 font-medium">Prowizja BLIK / przelew</th>
                    <th className="py-2 pr-4 font-medium">Abonament</th>
                    <th className="py-2 pr-4 font-medium text-right">Koszt przy 49,99 zł</th>
                    <th className="py-2 font-medium">Najlepsze zastosowanie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EA]">
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-[#17181C]">HotPay (główna)</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#17181C]">0,95% (min. 0,30 zł)</td>
                    <td className="py-2.5 pr-4 text-[#4A4F5A]">0 zł</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-[#17181C]">~0,47 zł</td>
                    <td className="py-2.5 text-[#4A4F5A]">Najniższa prowizja na start w Polsce; weryfikacja ok. 10 zł</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#17181C]">Przelewy24</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#4A4F5A]">1,29% + 0,30 zł</td>
                    <td className="py-2.5 pr-4 text-[#4A4F5A]">0 zł</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-[#4A4F5A]">~0,94 zł</td>
                    <td className="py-2.5 text-[#4A4F5A]">Bardzo wysoka rozpoznawalność w Polsce, zwrotna opłata aktywacyjna</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#17181C]">Stripe</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#4A4F5A]">1,5% + 1,00 zł (karty)</td>
                    <td className="py-2.5 pr-4 text-[#4A4F5A]">0 zł</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-[#4A4F5A]">~1,75 zł</td>
                    <td className="py-2.5 text-[#4A4F5A]">Najlepszy silnik do automatycznych subskrypcji SaaS i ponawiania płatności</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-medium text-[#17181C]">Tpay (Starter / Business)</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#4A4F5A]">1,59% + 0,41 zł / 0,99%</td>
                    <td className="py-2.5 pr-4 text-[#4A4F5A]">0 zł / 99 zł</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-right text-[#4A4F5A]">~1,20 zł</td>
                    <td className="py-2.5 text-[#4A4F5A]">Pakiet Business opłaca się dopiero przy dużym miesięcznym wolumenie</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px] text-[#4A4F5A] pt-2 border-t border-[#E4E6EA]">
            <div>
              <h3 className="font-semibold text-[#17181C] mb-1">Wymagania do uruchomienia HotPay</h3>
              <p>
                Zarejestruj konto firmowe w HotPay, ustaw adres notyfikacji na <code className="font-mono text-[11px]">/api/payments/hotpay/webhook</code> oraz wprowadź <code className="font-mono text-[11px]">HOTPAY_SECRET</code> i <code className="font-mono text-[11px]">HOTPAY_NOTIFICATION_PASSWORD</code> po stronie serwera.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-[#17181C] mb-1">Zasady rezygnacji i prawa konsumenta</h3>
              <p>
                Rezygnacja jest dostępna w dowolnym momencie bez ukrytych opłat. Konsument oraz przedsiębiorca na prawach konsumenta zachowują ustawowe prawo odstąpienia od umowy zawartej na odległość w terminie 14 dni oraz pełne prawa reklamacyjne wynikające z obowiązujących przepisów prawa.
              </p>
            </div>
          </div>
        </Card>

        {/* RODO controls */}
        <Card className="p-6 space-y-4">
          <h2 className="text-[16px] font-semibold text-[#17181C]">Prywatność i RODO</h2>
          <p className="text-[13px] text-[#646872] max-w-2xl">
            Masz pełne prawo do eksportu wszystkich danych swojej firmy w formacie JSON oraz do trwałego usunięcia przestrzeni firmy z tej przeglądarki.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                exportCompanyJson(company, workspace);
                onExportData();
              }}
            >
              <Download className="w-4 h-4" />
              Eksportuj dane firmy (JSON)
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleBackupFileChange}
              className="hidden"
            />
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              Importuj kopię (JSON)
            </Button>
            <Button variant="danger" onClick={() => setConfirmDeleteOpen(true)}>
              <Trash2 className="w-4 h-4" />
              Usuń dane firmy
            </Button>
          </div>
          {importError && (
            <p className="text-[13px] text-[#B91C1C]" role="alert">
              {importError}
            </p>
          )}
        </Card>

        <Modal
          open={confirmDeleteOpen}
          title="Potwierdź trwałe usunięcie firmy"
          onClose={() => setConfirmDeleteOpen(false)}
        >
          <div className="space-y-4 text-[14px] text-[#4A4F5A]">
            <p>
              Operacja usunie firmę <strong>{company.name}</strong> wraz ze wszystkimi kontaktami, ofertami, zamówieniami, automatyzacjami i historią rozmów zapisanymi lokalnie. Tej operacji nie można cofnąć.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>Anuluj</Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteCompany();
                }}
              >
                Usuwam bezpowrotnie
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Architektura, AI i plan wdrożenia"
        description="Rzeczywisty status realizacji etapów 1–10, architektura wymiennych dostawców AI oraz checklista migracji na hosting ServerProject + domenę home.pl."
      />

      {/* AI provider abstraction */}
      <Card className="p-6 space-y-4">
        <h2 className="text-[16px] font-semibold text-[#17181C]">Warstwa dostawców AI</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(aiStatus?.providers ?? []).map((provider) => (
            <div key={provider.id} className="p-4 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#17181C]">{provider.name}</p>
                <span className="text-[11px] font-medium text-[#646872]">
                  {provider.status === 'active'
                    ? 'Aktywny'
                    : provider.status === 'available'
                      ? 'Dostępny'
                      : 'Planowany'}
                </span>
              </div>
              <p className="text-[12px] text-[#4A4F5A]">{provider.description}</p>
              <p className="text-[11px] text-[#646872] pt-1">{provider.pricingNote}</p>
            </div>
          ))}
        </div>
        <p className="text-[12px] text-[#646872]">
          Podstawowe moduły (CRM, Sprzedaż, Zadania, Koszty, Automatyzacje, Centrum Zatwierdzeń) działają niezależnie od dostępności API AI.
        </p>
      </Card>

      {/* Stages 1-10 */}
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
          Postęp etapów (1–10)
        </h2>
        <div className="divide-y divide-[#E4E6EA]">
          {ROADMAP_STAGES.map((s) => (
            <div key={s.stage} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#17181C]">
                  {s.stage} — {s.title}
                </p>
                <p className="text-[13px] text-[#646872] mt-0.5">{s.note}</p>
              </div>
              <span
                className={`text-[12px] font-medium shrink-0 ${
                  s.status === 'dziala' ? 'text-[#17181C]' : 'text-[#B91C1C]'
                }`}
              >
                {s.status === 'dziala' ? 'Działa' : 'Częściowo / planowane API'}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* External integrations honesty table */}
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
          Integracje zewnętrzne (stan rzeczywisty)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                <th className="py-2.5 pr-4 font-medium">Usługa</th>
                <th className="py-2.5 pr-4 font-medium">Obszar</th>
                <th className="py-2.5 pr-4 font-medium">Status</th>
                <th className="py-2.5 font-medium">Wymagania do uruchomienia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EA] text-[13px]">
              {EXTERNAL_INTEGRATIONS.map((int) => (
                <tr key={int.name}>
                  <td className="py-2.5 pr-4 font-medium text-[#17181C]">{int.name}</td>
                  <td className="py-2.5 pr-4 text-[#646872]">{int.category}</td>
                  <td className="py-2.5 pr-4 text-[#B91C1C] font-medium">{int.status}</td>
                  <td className="py-2.5 text-[#4A4F5A]">{int.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ServerProject / home.pl Laravel deployment guide */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[#17181C]">
            Checklista wdrożenia: home.pl + ServerProject (PHP / Laravel / MySQL)
          </h2>
          <Button variant="secondary" size="sm" onClick={downloadLaravelMySqlSchema}>
            <Download className="w-4 h-4" />
            Pobierz schemat MySQL (.sql)
          </Button>
        </div>
        <p className="text-[13px] text-[#4A4F5A] leading-relaxed">
          Ten podgląd działa w środowisku React + TypeScript + Express z warstwą serwerową dla AI. Aby uruchomić docelową wersję produkcyjną na hostingu współdzielonym lub VPS ServerProject z domeną w home.pl, przed migracją zweryfikuj:
        </p>
        <ul className="space-y-1.5 text-[13px] text-[#4A4F5A]">
          <li>· Wersję PHP (zalecane 8.2/8.3), Composer, dostęp SSH oraz możliwość uruchomienia migracji Laravel.</li>
          <li>· Bazę danych MariaDB / MySQL (osobne tabele z kolumną <code className="font-mono text-[12px]">tenant_id</code> / global scope dla separacji firm).</li>
          <li>· Dostępność zadań cron (bez zakładania stałych workerów Redis — w razie braku Redis użyj drivera <code className="font-mono text-[12px]">database</code> dla kolejek i cache).</li>
          <li>· Certyfikat SSL dla domeny z home.pl (wymagany przez webhooki Przelewy24 / Stripe oraz OAuth 2.0).</li>
          <li>· Kopie zapasowe bazy danych poza katalogiem publicznym oraz rotację logów operacji i kluczy API w zmiennych środowiskowych (<code className="font-mono text-[12px]">.env</code>).</li>
        </ul>
      </Card>
    </div>
  );
}
