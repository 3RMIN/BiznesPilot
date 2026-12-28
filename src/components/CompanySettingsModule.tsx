import { useState } from 'react';
import { Check } from 'lucide-react';
import { INDUSTRY_PROFILES } from '../shared/catalogs.ts';
import type { CompanyProfile, IndustryId } from '../shared/types.ts';
import { Button, Card, Field, Input, SectionHeader, Select, Textarea } from './ui.tsx';

interface CompanySettingsModuleProps {
  company: CompanyProfile;
  onSaveProfile: (updates: Partial<CompanyProfile>) => void;
}

export function CompanySettingsModule({
  company,
  onSaveProfile,
}: CompanySettingsModuleProps) {
  const [name, setName] = useState(company.name);
  const [nip, setNip] = useState(company.nip);
  const [ownerName, setOwnerName] = useState(company.ownerName);
  const [ownerEmail, setOwnerEmail] = useState(company.ownerEmail);
  const [ownerRole, setOwnerRole] = useState(company.ownerRole);
  const [industryId, setIndustryId] = useState<IndustryId>(company.industryId);
  const [activityScope, setActivityScope] = useState(company.activityScope);
  const [targetAudience, setTargetAudience] = useState(company.targetAudience);
  const [cityOrRegion, setCityOrRegion] = useState(company.cityOrRegion);
  const [website, setWebsite] = useState(company.website);
  const [toneOfVoice, setToneOfVoice] = useState<CompanyProfile['toneOfVoice']>(company.toneOfVoice);
  const [aiMemoryEnabled, setAiMemoryEnabled] = useState(company.aiMemoryEnabled);
  const [autonomyStrict, setAutonomyStrict] = useState(company.autonomyRequireApprovalForAll);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const selectedIndustry =
    INDUSTRY_PROFILES.find((i) => i.id === industryId) ?? INDUSTRY_PROFILES[9];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaved(false);

    if (!name.trim() || !ownerName.trim() || !ownerEmail.trim()) {
      setError('Nazwa firmy, imię i nazwisko oraz adres e-mail są wymagane.');
      return;
    }

    const cleanWebsite = website.trim();
    if (cleanWebsite && !/^https?:\/\//i.test(cleanWebsite)) {
      setError('Adres strony WWW powinien zaczynać się od https:// lub http://.');
      return;
    }

    onSaveProfile({
      name: name.trim(),
      nip: nip.trim(),
      ownerName: ownerName.trim(),
      ownerEmail: ownerEmail.trim(),
      ownerRole: ownerRole.trim() || 'Właściciel',
      industryId,
      activityScope: activityScope.trim(),
      targetAudience: targetAudience.trim(),
      cityOrRegion: cityOrRegion.trim() || 'Polska',
      website: cleanWebsite,
      toneOfVoice,
      aiMemoryEnabled,
      autonomyRequireApprovalForAll: autonomyStrict,
    });
    setSaved(true);
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <SectionHeader
        title="Profil i ustawienia firmy"
        description="Aktualizuj dane firmy, branżę, grupę docelową i preferencje prywatności. Agenci AI natychmiast uwzględnią zmiany w kolejnych rozmowach."
      />

      <form onSubmit={handleSubmit}>
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nazwa firmy *">
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="NIP">
              <Input value={nip} onChange={(e) => setNip(e.target.value)} placeholder="000-000-00-00" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Imię i nazwisko właściciela *">
              <Input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
            </Field>
            <Field label="Adres e-mail *">
              <Input type="email" required value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
            </Field>
            <Field label="Rola">
              <Input value={ownerRole} onChange={(e) => setOwnerRole(e.target.value)} />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E4E6EA]">
            <Field label="Branża">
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

          <p className="text-[12px] text-[#646872] bg-[#F6F7F8] border border-[#E4E6EA] rounded-lg px-3.5 py-2.5">
            Fokus AI dla branży <strong>{selectedIndustry.name}</strong>: {selectedIndustry.aiFocus}
          </p>

          <Field label="Zakres działalności">
            <Textarea
              rows={3}
              value={activityScope}
              onChange={(e) => setActivityScope(e.target.value)}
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
            <Field label="Miasto / region działania">
              <Input
                value={cityOrRegion}
                onChange={(e) => setCityOrRegion(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Strona WWW">
            <Input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://twojafirma.pl"
            />
          </Field>

          <div className="pt-3 border-t border-[#E4E6EA] space-y-3 text-[13px]">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={aiMemoryEnabled}
                onChange={(e) => setAiMemoryEnabled(e.target.checked)}
                className="mt-0.5 accent-[#17181C]"
              />
              <span>
                <strong className="text-[#17181C]">Pamięć kontekstu rozmów AI</strong>
                <span className="block text-[#646872]">
                  Pozwala agentom uwzględniać ostatnie wiadomości w bieżącym wątku czatu.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autonomyStrict}
                onChange={(e) => setAutonomyStrict(e.target.checked)}
                className="mt-0.5 accent-[#17181C]"
              />
              <span>
                <strong className="text-[#17181C]">Wymagaj zgody na działania zewnętrzne</strong>
                <span className="block text-[#646872]">
                  Publikacje, kampanie, wiadomości do klientów, zmiany cen i usuwanie danych trafiają do Centrum Zatwierdzeń (SHA-256).
                </span>
              </span>
            </label>
          </div>

          {error && (
            <p className="text-[13px] text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E4E6EA]">
            <span className="text-[13px] text-[#17181C] inline-flex items-center gap-1.5">
              {saved && (
                <>
                  <Check className="w-4 h-4 text-[#17181C]" />
                  Zapisano ustawienia firmy
                </>
              )}
            </span>
            <Button type="submit">Zapisz zmiany</Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
