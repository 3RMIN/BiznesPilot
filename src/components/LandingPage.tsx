import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  Image as ImageIcon,
  Inbox,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AI_AGENTS, INDUSTRY_PROFILES } from '../shared/catalogs.ts';
import { BrandMark } from './BrandMark.tsx';
import { Button, Modal } from './ui.tsx';

interface LandingPageProps {
  founderSlotsRemaining: number;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

const FEATURES = [
  {
    icon: Bot,
    title: 'Zespół 10 agentów AI',
    description:
      'Główny Menedżer AI koordynuje specjalistów od marketingu, sprzedaży, social media, obsługi klienta, CRM, analityki, Google, e-commerce i strategii.',
  },
  {
    icon: ImageIcon,
    title: 'Social Media i Kreator grafiki PNG',
    description:
      'Gotowe posty bez zbędnych ozdobników, bezpłatny projektant grafik we wszystkich formatach oraz publikacja przez API na Facebooka i Instagrama.',
  },
  {
    icon: Users,
    title: 'CRM i historia relacji',
    description:
      'Baza klientów, segmenty, notatki, zadania i przypomnienia przypisane osobno do każdej firmy z eksportem CSV.',
  },
  {
    icon: Briefcase,
    title: 'Lejek sprzedaży i oferty',
    description:
      'Od pierwszego zapytania, przez wycenę i zamówienie, aż po raport przychodów oraz kosztów — zawsze z prawdziwych danych.',
  },
  {
    icon: Inbox,
    title: 'Obsługa klienta i odpowiedzi AI',
    description:
      'Wspólna skrzynka wątków z propozycjami uprzejmych, rzeczowych odpowiedzi przygotowanych przez agenta pod profil Twojej branży.',
  },
  {
    icon: ShieldCheck,
    title: 'Kontrola i zatwierdzenia SHA-256',
    description:
      'Żadna ważna wysyłka ani wydatek nie wyjdzie bez Twojej zgody. Do dyspozycji masz także natychmiastowe zatrzymanie awaryjne AI.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Czy moi pracownicy lub klienci muszą kupować własny klucz do AI?',
    a: 'Nie. BiznesPilot AI korzysta z jednego wspólnego dostępu AI po stronie serwera. Zakładasz konto, konfigurujesz profil firmy i od razu pracujesz z agentami bez technicznej konfiguracji.',
  },
  {
    q: 'Czy mogę zalogować się na swoje konto z telefonu i komputera?',
    a: 'Tak. Konto i dane firmy są zapisywane po stronie serwera na bezpiecznie szyfrowanej sesji, więc po zalogowaniu tym samym adresem e-mail i hasłem masz dostęp do tych samych danych.',
  },
  {
    q: 'Jak działa publikacja na Facebooku i Instagramie dla firm?',
    a: 'W panelu Social Media generujesz czysty tekst posta oraz grafikę PNG. Platforma obsługuje publikację przez oficjalne Meta Graph API (na etapie produkcyjnym każda firma podpina własny fanpage przez logowanie Meta OAuth 2.0).',
  },
  {
    q: 'Jak wyglądają płatności i czy mogę zrezygnować?',
    a: 'Plan Założycielski kosztuje 49,99 zł miesięcznie dla pierwszych 20 firm (cena standardowa to 129,99 zł). Płatności online w Polsce przygotowaliśmy pod bramkę HotPay (BLIK i szybkie przelewy).',
  },
  {
    q: 'Czy mogę pobrać lub usunąć dane swojej firmy (RODO)?',
    a: 'Tak. W module Subskrypcja i RODO w dowolnym momencie wyeksportujesz pełną kopię danych w formacie JSON lub CSV albo trwale usuniesz dane wybranej firmy.',
  },
];

type LegalDocId = 'regulamin' | 'prywatnosc' | 'kontakt' | null;

export function LandingPage({ founderSlotsRemaining, onOpenAuth }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalDoc, setLegalDoc] = useState<LegalDocId>(null);

  return (
    <div className="min-h-screen bg-white text-[#17181C] flex flex-col">
      {/* Top sticky navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E4E6EA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#start" className="shrink-0">
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#4A4F5A]">
            <a href="#funkcje" className="hover:text-[#17181C] transition-colors">
              Funkcje
            </a>
            <a href="#agenci" className="hover:text-[#17181C] transition-colors">
              Agenci AI
            </a>
            <a href="#branze" className="hover:text-[#17181C] transition-colors">
              Branże
            </a>
            <a href="#cennik" className="hover:text-[#17181C] transition-colors">
              Cennik
            </a>
            <a href="#faq" className="hover:text-[#17181C] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => onOpenAuth('login')}>
              Zaloguj się
            </Button>
            <Button size="sm" onClick={() => onOpenAuth('register')}>
              Załóż konto
            </Button>
          </div>
        </div>
      </header>

      {/* Editorial dark graphite hero */}
      <section id="start" className="relative bg-[#17181C] text-white overflow-hidden">
        <img
          src="/src/assets/images/onboarding_studio_hero_1798466943468.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#17181C]/75 via-[#17181C]/85 to-[#17181C]" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl space-y-6">
            <p className="text-[12px] font-medium tracking-wider uppercase text-[#E4E6EA]">
              Platforma SaaS do zarządzania firmą z AI
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.08] text-white">
              Twój biznes. Nasza inteligencja. Wspólny rozwój.
            </h1>
            <p className="text-[16px] sm:text-[18px] text-[#C5C8CE] leading-relaxed max-w-2xl">
              Jeden system, który łączy 10 wyspecjalizowanych agentów AI, CRM, sprzedaż,
              kreator grafik PNG, publikację w social media, analitykę i pełną kontrolę nad
              zatwierdzaniem działań firmy.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#C82828] hover:bg-[#B91C1C] text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Załóż konto firmy
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/25 hover:bg-white/10 text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Zaloguj się
              </button>
            </div>
            <p className="text-[12px] text-[#9BA1AE] pt-1">
              Interfejs w języku polskim · Wspólne AI po stronie serwera (bez wklejania kluczy) ·
              Dostęp z telefonu i komputera
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities strip */}
      <section className="border-b border-[#E4E6EA] bg-[#F6F7F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-mono text-2xl font-semibold text-[#17181C] tabular-nums">10</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">Wyspecjalizowanych agentów AI</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-[#17181C] tabular-nums">10</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">Gotowych profili branżowych</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-[#17181C] tabular-nums">7</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">Formatów grafik social media PNG</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-[#17181C] tabular-nums">
              {founderSlotsRemaining} / 20
            </p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">Wolnych miejsc w Planie Założycielskim</p>
          </div>
        </div>
      </section>

      {/* Core features */}
      <section id="funkcje" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#B91C1C]">
            Co zyskujesz od pierwszego dnia
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#17181C]">
            Wszystkie działy firmy w jednym uporządkowanym panelu
          </h2>
          <p className="text-[15px] text-[#4A4F5A]">
            Bez przełączania się między dziesięcioma narzędziami i bez oddawania kontroli nad
            komunikacją z klientami.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="p-6 rounded-xl border border-[#E4E6EA] bg-white space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] flex items-center justify-center text-[#17181C]">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-[16px] font-semibold text-[#17181C]">{feat.title}</h3>
                <p className="text-[14px] text-[#4A4F5A] leading-relaxed">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10 AI Agents */}
      <section id="agenci" className="bg-[#F6F7F8] border-y border-[#E4E6EA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#B91C1C]">
              Zespół AI
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#17181C]">
              10 agentów AI, każdy z własną rolą i zakresem danych
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {AI_AGENTS.map((agent) => (
              <div
                key={agent.id}
                className="p-4 rounded-xl bg-white border border-[#E4E6EA] space-y-2"
              >
                <p className="text-[14px] font-semibold text-[#17181C]">{agent.name}</p>
                <p className="text-[12px] font-medium text-[#B91C1C]">{agent.role}</p>
                <p className="text-[12px] text-[#4A4F5A] leading-relaxed">{agent.specialization}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10 Industries */}
      <section id="branze" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#B91C1C]">
            Dopasowanie branżowe
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#17181C]">
            System dostosowany do specyfiki Twojej działalności
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {INDUSTRY_PROFILES.map((ind) => (
            <div
              key={ind.id}
              className="p-4 rounded-xl border border-[#E4E6EA] bg-[#F6F7F8]/60 space-y-1.5"
            >
              <p className="text-[14px] font-semibold text-[#17181C]">{ind.name}</p>
              <p className="text-[12px] text-[#4A4F5A] leading-relaxed">{ind.shortDescription}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="cennik" className="bg-[#17181C] text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#F87171]">
              Cennik bez ukrytych kosztów
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Proste zasady dla przedsiębiorców
            </h2>
            <p className="text-[15px] text-[#C5C8CE]">
              Każdy plan zawiera dostęp do wszystkich modułów oraz wspólnego AI po stronie serwera.
              Płatności online przygotowane są pod bramkę HotPay (BLIK i szybkie przelewy).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            {/* Founder plan */}
            <div className="p-8 rounded-2xl bg-white text-[#17181C] border border-white flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[16px] font-bold">Plan Założycielski</p>
                  <span className="text-[12px] font-semibold text-[#B91C1C]">
                    Pozostało: {founderSlotsRemaining} / 20
                  </span>
                </div>
                <p className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-bold tabular-nums">49,99 zł</span>
                  <span className="text-[14px] text-[#646872]">/ miesiąc</span>
                </p>
                <p className="text-[13px] text-[#4A4F5A]">
                  Stała cena dla pierwszych 20 firm, które dołączą na etapie startu platformy.
                </p>
                <ul className="space-y-2.5 text-[13px] text-[#17181C] pt-2">
                  {[
                    'Wszystkie moduły: CRM, Sprzedaż, Marketing, Social Media, Analityka',
                    '10 agentów AI (wspólny klucz po stronie serwera)',
                    'Kreator grafiki PNG pod 7 formatów społecznościowych',
                    'Publikacja API Facebook / Instagram oraz Google Business Profile',
                    'Centrum Zatwierdzeń SHA-256 i zatrzymanie awaryjne AI',
                    'Eksport i usuwanie danych zgodnie z RODO',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="w-full py-3 rounded-lg bg-[#C82828] hover:bg-[#B91C1C] text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Zarejestruj firmę w cenie 49,99 zł
              </button>
            </div>

            {/* Standard plan */}
            <div className="p-8 rounded-2xl bg-[#202228] text-white border border-white/15 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-[16px] font-bold">Plan Standardowy</p>
                <p className="flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-bold tabular-nums">129,99 zł</span>
                  <span className="text-[14px] text-[#9BA1AE]">/ miesiąc</span>
                </p>
                <p className="text-[13px] text-[#C5C8CE]">
                  Docelowy abonament obowiązujący po wyczerpaniu pierwszych 20 miejsc założycielskich.
                </p>
                <ul className="space-y-2.5 text-[13px] text-[#E4E6EA] pt-2">
                  {[
                    'Pełny zakres funkcji i wszystkich 10 agentów AI',
                    'Do 500 zapytań AI miesięcznie na firmę (z możliwością rozszerzenia)',
                    'Wielofirmowe zarządzanie z jednego konta właściciela',
                    'Priorytetowe wsparcie wdrożeniowe',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#9BA1AE] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="w-full py-3 rounded-lg border border-white/25 hover:bg-white/10 text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                Załóż konto
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Security strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-3 gap-6 border-b border-[#E4E6EA]">
        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-[#17181C] shrink-0 mt-0.5" />
          <div>
            <p className="text-[14px] font-semibold text-[#17181C]">Klucze tylko na serwerze</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">
              Hasła są szyfrowane, a klucze AI i integracji nigdy nie trafiają do przeglądarki.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#17181C] shrink-0 mt-0.5" />
          <div>
            <p className="text-[14px] font-semibold text-[#17181C]">Zawsze pod Twoją kontrolą</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">
              Każda zewnętrzna publikacja lub zobowiązanie może wymagać Twojego zatwierdzenia.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <BarChart3 className="w-5 h-5 text-[#17181C] shrink-0 mt-0.5" />
          <div>
            <p className="text-[14px] font-semibold text-[#17181C]">Wyłącznie realne dane</p>
            <p className="text-[13px] text-[#4A4F5A] mt-0.5">
              Zero sztucznych statystyk — raporty i wykresy powstają tylko z danych Twojej firmy.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-20 space-y-8 w-full">
        <h2 className="font-display text-3xl font-bold tracking-tight text-[#17181C] text-center">
          Najczęstsze pytania
        </h2>
        <div className="divide-y divide-[#E4E6EA] border-y border-[#E4E6EA]">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-[#17181C]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#646872] shrink-0 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <p className="pb-4 text-[14px] text-[#4A4F5A] leading-relaxed">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-[#17181C] text-[#9BA1AE] border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <BrandMark inverted />
            <p className="text-[12px]">Twój biznes. Nasza inteligencja. Wspólny rozwój.</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-[13px]">
            <button
              type="button"
              onClick={() => setLegalDoc('regulamin')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Regulamin
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('prywatnosc')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Polityka prywatności (RODO)
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('kontakt')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Kontakt
            </button>
          </div>
        </div>
      </footer>

      {/* Legal baseline modal — clearly marked for owner details before launch */}
      <Modal
        open={Boolean(legalDoc)}
        onClose={() => setLegalDoc(null)}
        title={
          legalDoc === 'regulamin'
            ? 'Regulamin serwisu BiznesPilot AI'
            : legalDoc === 'prywatnosc'
              ? 'Polityka prywatności i RODO'
              : 'Dane kontaktowe'
        }
        wide
      >
        <div className="space-y-3 text-[13px] text-[#4A4F5A] leading-relaxed">
          {legalDoc === 'regulamin' && (
            <>
              <p className="text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 text-[12px]">
                Szablon startowy — przed uruchomieniem płatnej sprzedaży uzupełnij dane firmy
                (nazwa, adres, NIP, e-mail reklamacyjny) i skonsultuj treść z prawnikiem.
              </p>
              <p>
                <strong>1. Usługodawca:</strong> [UZUPEŁNIJ: Nazwa firmy, adres siedziby, NIP,
                REGON, adres e-mail].
              </p>
              <p>
                <strong>2. Zakres usługi:</strong> BiznesPilot AI udostępnia w modelu SaaS narzędzia
                do zarządzania firmą, CRM, sprzedaży, planowania marketingu, kreacji grafik oraz
                wsparcia przez agentów AI.
              </p>
              <p>
                <strong>3. Konto i bezpieczeństwo:</strong> Użytkownik odpowiada za zachowanie
                poufności danych logowania. Decyzje biznesowe i publikacje zewnętrzne generowane z
                udziałem AI wymagają weryfikacji użytkownika.
              </p>
              <p>
                <strong>4. Subskrypcja i płatności:</strong> Opłaty miesięczne (49,99 zł w Planie
                Założycielskim dla pierwszych 20 firm lub 129,99 zł w Planie Standardowym)
                realizowane będą za pośrednictwem bramki płatności HotPay.
              </p>
              <p>
                <strong>5. Reklamacje i rezygnacja:</strong> Zgłoszenia można kierować na adres
                [UZUPEŁNIJ: kontakt@twojadomena.pl]. Czas rozpatrzenia reklamacji wynosi 14 dni.
              </p>
            </>
          )}
          {legalDoc === 'prywatnosc' && (
            <>
              <p className="text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 text-[12px]">
                Szablon RODO — przed sprzedażą uzupełnij dane administratora danych osobowych.
              </p>
              <p>
                <strong>1. Administrator danych:</strong> [UZUPEŁNIJ: Nazwa firmy, adres, NIP,
                kontakt IOD/e-mail].
              </p>
              <p>
                <strong>2. Zakres przetwarzanych danych:</strong> Imię i nazwisko, adres e-mail,
                zaszyfrowane hasło (scrypt), dane firmowe oraz treści wprowadzone w ramach konta.
              </p>
              <p>
                <strong>3. Cel i podstawa:</strong> Świadczenie usługi SaaS (art. 6 ust. 1 lit. b
                RODO), bezpieczeństwo sesji (lit. f) oraz obowiązki księgowe przy płatnościach
                (lit. c).
              </p>
              <p>
                <strong>4. Prawa użytkownika:</strong> Dostęp do danych, sprostowanie, eksport kopii
                JSON/CSV oraz trwałe usunięcie danych firmy bezpośrednio w module Subskrypcja i RODO.
              </p>
            </>
          )}
          {legalDoc === 'kontakt' && (
            <>
              <p>
                <strong>Nazwa firmy:</strong> [UZUPEŁNIJ przed startem sprzedaży]
              </p>
              <p>
                <strong>Adres:</strong> [UZUPEŁNIJ ulica, kod pocztowy, miasto]
              </p>
              <p>
                <strong>NIP:</strong> [UZUPEŁNIJ]
              </p>
              <p>
                <strong>E-mail wsparcia:</strong> [UZUPEŁNIJ: kontakt@twojadomena.pl]
              </p>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
