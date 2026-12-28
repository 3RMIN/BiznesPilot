import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { AI_AGENTS, INDUSTRY_PROFILES } from '../shared/catalogs.ts';
import type { AgentId, CompanyProfile, IndustryId, ProductOrService } from '../shared/types.ts';
import { createId } from '../utils/storage.ts';
import { BrandMark } from './BrandMark.tsx';
import { Button, Field, Input, Select, Textarea } from './ui.tsx';

interface OnboardingViewProps {
  existingCompanies: CompanyProfile[];
  founderSlotsRemaining: number;
  onComplete: (company: CompanyProfile, initialProducts: ProductOrService[]) => void;
  onCancel?: () => void;
  onSelectExisting?: (companyId: string) => void;
}

export function OnboardingView({
  existingCompanies,
  founderSlotsRemaining,
  onComplete,
  onCancel,
  onSelectExisting,
}: OnboardingViewProps) {
  const [step, setStep] = useState(1);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerRole, setOwnerRole] = useState('Właściciel / Prezes');
  const [companyName, setCompanyName] = useState('');
  const [nip, setNip] = useState('');
  const [industryId, setIndustryId] = useState<IndustryId>('profesjonalne');
  const [activityScope, setActivityScope] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [cityOrRegion, setCityOrRegion] = useState('');
  const [website, setWebsite] = useState('');
  const [toneOfVoice, setToneOfVoice] = useState<CompanyProfile['toneOfVoice']>('profesjonalny');
  const [offerDraftName, setOfferDraftName] = useState('');
  const [offerDraftPrice, setOfferDraftPrice] = useState('');
  const [offerDraftType, setOfferDraftType] = useState<'produkt' | 'usluga'>('usluga');
  const [addedOffers, setAddedOffers] = useState<{ name: string; price: number; type: 'produkt' | 'usluga' }[]>([]);
  const [enabledAgents, setEnabledAgents] = useState<AgentId[]>(AI_AGENTS.map((a) => a.id));
  const [aiMemoryEnabled, setAiMemoryEnabled] = useState(true);
  const [requireApprovalAll, setRequireApprovalAll] = useState(true);
  const [error, setError] = useState('');

  const selectedIndustry = INDUSTRY_PROFILES.find((i) => i.id === industryId) ?? INDUSTRY_PROFILES[0];
  const assignedPlan = founderSlotsRemaining > 0 ? 'founder' : 'standard';
  const assignedPrice = assignedPlan === 'founder' ? 49.99 : 129.99;

  function toggleAgent(id: AgentId) {
    if (id === 'manager') return;
    setEnabledAgents((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  }

  function addInitialOffer() {
    const cleanName = offerDraftName.trim();
    const price = Number(offerDraftPrice.replace(',', '.'));
    if (!cleanName) return;
    setAddedOffers((prev) => [
      ...prev,
      { name: cleanName, price: Number.isFinite(price) && price >= 0 ? price : 0, type: offerDraftType },
    ]);
    setOfferDraftName('');
    setOfferDraftPrice('');
  }

  function nextStep() {
    setError('');
    if (step === 1) {
      if (!companyName.trim() || !ownerName.trim() || !ownerEmail.trim()) {
        setError('Uzupełnij nazwę firmy, imię i nazwisko oraz adres e-mail.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
        setError('Podaj poprawny adres e-mail.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  }

  function finishSetup() {
    const now = new Date();
    const nextMonth = new Date(now);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const companyId = createId('cmp');

    const company: CompanyProfile = {
      id: companyId,
      name: companyName.trim(),
      nip: nip.trim(),
      ownerName: ownerName.trim(),
      ownerEmail: ownerEmail.trim(),
      ownerRole: ownerRole.trim() || 'Właściciel',
      industryId,
      activityScope: activityScope.trim() || selectedIndustry.shortDescription,
      targetAudience: targetAudience.trim(),
      cityOrRegion: cityOrRegion.trim() || 'Polska',
      website: website.trim(),
      toneOfVoice,
      aiMemoryEnabled,
      enabledAgents,
      emergencyStop: false,
      autonomyRequireApprovalForAll: requireApprovalAll,
      planTier: assignedPlan,
      planPricePln: assignedPrice,
      subscriptionStatus: 'trial',
      billingCycleStart: now.toISOString(),
      billingCycleEnd: nextMonth.toISOString(),
      blocked: false,
      aiRequestsUsed: 0,
      aiMonthlyLimit: 500,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const products: ProductOrService[] = addedOffers.map((item) => ({
      id: createId('prd'),
      companyId,
      name: item.name,
      type: item.type,
      sku: '',
      category: selectedIndustry.name,
      priceNetPln: item.price,
      vatRate: 23,
      costPln: 0,
      stockQty: item.type === 'produkt' ? 0 : null,
      active: true,
      channel: 'stacjonarny',
      description: '',
      createdAt: now.toISOString(),
    }));

    onComplete(company, products);
  }

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial panel */}
      <div className="relative lg:col-span-5 bg-[#17181C] text-white overflow-hidden flex flex-col justify-between p-8 lg:p-12 min-h-[280px] lg:min-h-screen">
        <img
          src="/src/assets/images/onboarding_studio_hero_1798466943468.jpg"
          alt="Nowoczesne biuro przedsiębiorcy w kolorach ciemnego grafitu i bieli"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#111216] via-[#17181C]/75 to-[#17181C]/50"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandMark inverted />
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-[13px] text-[#C5C8CE] hover:text-white cursor-pointer whitespace-nowrap"
            >
              Wróć do panelu
            </button>
          )}
        </div>

        <div className="relative z-10 mt-10 lg:mt-0 space-y-5 max-w-md">
          <p className="text-[12px] text-[#C5C8CE] tracking-wide">
            Wielofirmowa platforma SaaS
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight leading-[1.15] text-white">
            Twój biznes. Nasza inteligencja. Wspólny rozwój.
          </h1>
          <p className="text-[14px] text-[#D4D7DD] leading-relaxed">
            Połącz CRM, sprzedaż, marketing, obsługę klienta, automatyzacje oraz zespół 10 wyspecjalizowanych agentów AI — z pełną kontrolą nad każdą zewnętrzną decyzją.
          </p>

          <div className="pt-5 border-t border-white/15 grid grid-cols-2 gap-4 text-[13px]">
            <div>
              <p className="font-mono tabular-nums text-[20px] font-semibold text-white">
                {founderSlotsRemaining > 0 ? '49,99 zł' : '129,99 zł'}
              </p>
              <p className="text-[#C5C8CE] text-[12px] mt-0.5">
                {founderSlotsRemaining > 0
                  ? `Plan założycielski (${founderSlotsRemaining}/20 miejsc)`
                  : 'Plan standardowy / mies.'}
              </p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-[20px] font-semibold text-white">10</p>
              <p className="text-[#C5C8CE] text-[12px] mt-0.5">Agentów AI i profili branż</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:block text-[12px] text-[#9EA3AE] pt-8">
          Dane wprowadzone w tym podglądzie są zapisywane lokalnie w przeglądarce (bez fikcyjnych klientów ani sprzedaży).
        </div>
      </div>

      {/* Right wizard panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-white">
        <div className="max-w-xl w-full mx-auto">
          {existingCompanies.length > 0 && onSelectExisting && !onCancel && (
            <div className="mb-8 pb-6 border-b border-[#E4E6EA]">
              <p className="text-[13px] font-medium text-[#17181C] mb-3">
                Twoje zapisane firmy
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {existingCompanies.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectExisting(c.id)}
                    className="text-left px-4 py-3 border border-[#E4E6EA] rounded-lg hover:border-[#17181C] transition-colors cursor-pointer"
                  >
                    <p className="text-[14px] font-semibold text-[#17181C] truncate">{c.name}</p>
                    <p className="text-[12px] text-[#646872] truncate mt-0.5">{c.ownerEmail}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step progress */}
          <div className="flex items-center gap-3 text-[12px] text-[#646872] mb-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-semibold ${
                    n < step
                      ? 'bg-[#17181C] text-white'
                      : n === step
                        ? 'bg-[#C82828] text-white'
                        : 'bg-[#EFF0F2] text-[#646872]'
                  }`}
                >
                  {n < step ? <Check className="w-3.5 h-3.5" /> : n}
                </span>
                <span className={n === step ? 'text-[#17181C] font-medium hidden sm:inline' : 'hidden sm:inline'}>
                  {n === 1 ? 'Firma' : n === 2 ? 'Branża' : n === 3 ? 'Oferta' : 'Agenci'}
                </span>
              </div>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[22px] font-bold text-[#17181C]">Utwórz przestrzeń firmy</h2>
                <p className="text-[14px] text-[#646872] mt-1">
                  Każda firma posiada osobne dane CRM, sprzedaż, historię rozmów i uprawnienia.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Nazwa firmy *">
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="np. Pracownia Nowak"
                  />
                </Field>
                <Field label="NIP (opcjonalnie)">
                  <Input
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="000-000-00-00"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Imię i nazwisko *">
                  <Input
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Jan Nowak"
                  />
                </Field>
                <Field label="Rola w firmie">
                  <Input
                    value={ownerRole}
                    onChange={(e) => setOwnerRole(e.target.value)}
                    placeholder="Właściciel / Prezes"
                  />
                </Field>
              </div>
              <Field label="Adres e-mail *">
                <Input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="kontakt@twojafirma.pl"
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[22px] font-bold text-[#17181C]">Profil branżowy</h2>
                <p className="text-[14px] text-[#646872] mt-1">
                  Na tej podstawie agenci AI dostosują język, strategie i rekomendacje.
                </p>
              </div>
              <Field label="Wybierz branżę">
                <Select
                  value={industryId}
                  onChange={(e) => setIndustryId(e.target.value as IndustryId)}
                >
                  {INDUSTRY_PROFILES.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {ind.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="p-4 bg-[#F6F7F8] rounded-lg border border-[#E4E6EA] text-[13px] text-[#4A4F5A] leading-relaxed">
                <p className="font-medium text-[#17181C] mb-1">Zakres wsparcia AI dla branży</p>
                <p>{selectedIndustry.aiFocus}</p>
              </div>
              <Field label="Zakres działalności">
                <Textarea
                  rows={2}
                  value={activityScope}
                  onChange={(e) => setActivityScope(e.target.value)}
                  placeholder={selectedIndustry.shortDescription}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Grupa docelowa">
                  <Input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="np. Klienci indywidualni, firmy B2B"
                  />
                </Field>
                <Field label="Miasto / zasięg działania">
                  <Input
                    value={cityOrRegion}
                    onChange={(e) => setCityOrRegion(e.target.value)}
                    placeholder="np. Kraków i okolice"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Strona WWW (opcjonalnie)">
                  <Input
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://twojafirma.pl"
                  />
                </Field>
                <Field label="Ton komunikacji AI">
                  <Select
                    value={toneOfVoice}
                    onChange={(e) => setToneOfVoice(e.target.value as CompanyProfile['toneOfVoice'])}
                  >
                    <option value="profesjonalny">Profesjonalny</option>
                    <option value="bezposredni">Bezpośredni i konkretny</option>
                    <option value="ekspercki">Ekspercki / B2B</option>
                    <option value="cieply">Przyjazny i relacyjny</option>
                  </Select>
                </Field>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[22px] font-bold text-[#17181C]">Pierwsze produkty lub usługi</h2>
                <p className="text-[14px] text-[#646872] mt-1">
                  Krok opcjonalny. Możesz dodać pozycje teraz albo uzupełnić katalog później w module Sprzedaż.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <Field label="Nazwa">
                    <Input
                      value={offerDraftName}
                      onChange={(e) => setOfferDraftName(e.target.value)}
                      placeholder={selectedIndustry.offerExamples[0] || 'np. Usługa główna'}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Field label="Typ">
                    <Select
                      value={offerDraftType}
                      onChange={(e) => setOfferDraftType(e.target.value as 'produkt' | 'usluga')}
                    >
                      <option value="usluga">Usługa</option>
                      <option value="produkt">Produkt</option>
                    </Select>
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Netto (zł)">
                    <Input
                      value={offerDraftPrice}
                      onChange={(e) => setOfferDraftPrice(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Button type="button" variant="secondary" className="w-full" onClick={addInitialOffer}>
                    Dodaj
                  </Button>
                </div>
              </div>

              {addedOffers.length > 0 ? (
                <div className="border-t border-[#E4E6EA] divide-y divide-[#E4E6EA]">
                  {addedOffers.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="py-2.5 flex items-center justify-between text-[14px]">
                      <div>
                        <span className="font-medium text-[#17181C]">{item.name}</span>
                        <span className="ml-2 text-[12px] text-[#646872]">
                          {item.type === 'produkt' ? 'Produkt' : 'Usługa'}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono tabular-nums text-[13px] text-[#17181C]">
                          {item.price.toFixed(2)} zł
                        </span>
                        <button
                          type="button"
                          onClick={() => setAddedOffers((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[12px] text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Usuń
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-5 px-4 bg-[#F6F7F8] rounded-lg border border-[#E4E6EA] text-[13px] text-[#646872]">
                  Brak dodanych pozycji. Platforma nie wpisuje fikcyjnych produktów ani kwot.
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-[22px] font-bold text-[#17181C]">Zespół AI i zasady kontroli</h2>
                <p className="text-[14px] text-[#646872] mt-1">
                  Wybierz aktywnych agentów oraz domyślny poziom nadzoru nad działaniami zewnętrznymi.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {AI_AGENTS.map((agent) => {
                  const checked = enabledAgents.includes(agent.id);
                  return (
                    <label
                      key={agent.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        checked ? 'border-[#17181C] bg-[#F6F7F8]' : 'border-[#E4E6EA] bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={agent.id === 'manager'}
                        onChange={() => toggleAgent(agent.id)}
                        className="mt-0.5 accent-[#17181C]"
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#17181C]">{agent.name}</p>
                        <p className="text-[12px] text-[#646872] truncate">{agent.role}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="space-y-3 pt-2 border-t border-[#E4E6EA]">
                <label className="flex items-start gap-3 cursor-pointer text-[13px]">
                  <input
                    type="checkbox"
                    checked={aiMemoryEnabled}
                    onChange={(e) => setAiMemoryEnabled(e.target.checked)}
                    className="mt-0.5 accent-[#17181C]"
                  />
                  <span>
                    <strong className="text-[#17181C]">Pamięć kontekstu rozmów</strong>
                    <span className="block text-[#646872]">
                      Pozwala agentom uwzględniać ostatnie wiadomości w prywatnym czacie (możesz wyłączyć w dowolnej chwili).
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 cursor-pointer text-[13px]">
                  <input
                    type="checkbox"
                    checked={requireApprovalAll}
                    onChange={(e) => setRequireApprovalAll(e.target.checked)}
                    className="mt-0.5 accent-[#17181C]"
                  />
                  <span>
                    <strong className="text-[#17181C]">Kontrolowana autonomia (zalecane)</strong>
                    <span className="block text-[#646872]">
                      Publikacje, wiadomości do klientów, kampanie, wydatki, zmiany cen i usuwanie danych wymagają Twojej zgody na dokładną wersję (SHA-256).
                    </span>
                  </span>
                </label>
              </div>

              <div className="p-4 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[13px] flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#17181C]">
                    {assignedPlan === 'founder' ? 'Plan Założycielski (stała cena)' : 'Plan Standardowy'}
                  </p>
                  <p className="text-[#646872] text-[12px]">
                    {assignedPlan === 'founder'
                      ? `Jedno z pierwszych 20 miejsc. Pozostało: ${founderSlotsRemaining}.`
                      : 'Limit 20 firm założycielskich został wykorzystany.'}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-[16px] font-bold text-[#17181C]">{assignedPrice.toFixed(2)} zł</p>
                  <p className="text-[11px] text-[#646872]">/ miesiąc</p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="mt-4 text-[13px] text-[#B91C1C] font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="mt-8 flex items-center justify-between gap-3 pt-5 border-t border-[#E4E6EA]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
            >
              <ArrowLeft className="w-4 h-4" />
              Wstecz
            </Button>

            {step < 4 ? (
              <Button type="button" onClick={nextStep}>
                Dalej
                <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button type="button" onClick={finishSetup}>
                Utwórz firmę i przejdź do panelu
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
