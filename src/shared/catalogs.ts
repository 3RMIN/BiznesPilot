import type {
  AgentDefinition,
  ApprovalCategory,
  AutomationRule,
  CompanyWorkspaceData,
  IndustryProfile,
  SocialPlatformId,
} from './types.ts';

export const INDUSTRY_PROFILES: IndustryProfile[] = [
  {
    id: 'meblarska',
    name: 'Branża meblarska',
    shortDescription: 'Produkcja mebli, kuchnie na wymiar, stolarnia, sprzedaż i montaż.',
    aiFocus: 'Wyceny na wymiar, harmonogramy realizacji, prezentacja portfolio i zapytania od klientów indywidualnych oraz architektów.',
    kpiHighlights: ['Wartość zapytań wycenowych', 'Średnia wartość zamówienia', 'Czas realizacji'],
    offerExamples: ['Kuchnia na wymiar', 'Szafa wnękowa', 'Meble biurowe', 'Projekt i montaż'],
    automationIdeas: ['Przypomnienie po wysłaniu wyceny', 'Prośba o opinię Google po montażu'],
  },
  {
    id: 'hydrauliczna',
    name: 'Branża hydrauliczna',
    shortDescription: 'Instalacje wod.-kan., ogrzewanie, pompy ciepła, serwis i pogotowie.',
    aiFocus: 'Szybka obsługa pilnych zgłoszeń, kosztorysy materiałów, przeglądy sezonowe i widoczność lokalna w Google.',
    kpiHighlights: ['Liczba zgłoszeń serwisowych', 'Czas odpowiedzi na zapytanie', 'Skuteczność ofert'],
    offerExamples: ['Montaż pompy ciepła', 'Modernizacja kotłowni', 'Usuwanie awarii', 'Przegląd roczny'],
    automationIdeas: ['Potwierdzenie przyjęcia zgłoszenia', 'Przypomnienie o przeglądzie rocznym'],
  },
  {
    id: 'motoryzacyjna',
    name: 'Branża motoryzacyjna',
    shortDescription: 'Warsztaty, detailing, części, wulkanizacja, diagnostyka i komis.',
    aiFocus: 'Umawianie wizyt, przypomnienia sezonowe (opony, przeglądy), obsługa zapytań o dostępność części i opinie lokalne.',
    kpiHighlights: ['Liczba zleceń serwisowych', 'Powracalność klientów', 'Średni paragon'],
    offerExamples: ['Przegląd okresowy', 'Wymiana opon', 'Diagnostyka komputerowa', 'Detailing wnętrza'],
    automationIdeas: ['Przypomnienie o wymianie opon', 'Follow-up po zakończeniu naprawy'],
  },
  {
    id: 'budownictwo',
    name: 'Budownictwo',
    shortDescription: 'Generalne wykonawstwo, domy, stany surowe, roboty ziemne i dachy.',
    aiFocus: 'Harmonogramy ofertowe, komunikacja B2B/B2C, prezentacja zrealizowanych inwestycji i kontrola marży etapów.',
    kpiHighlights: ['Wartość lejka ofertowego', 'Liczba podpisanych umów', 'Marża na inwestycji'],
    offerExamples: ['Stan surowy otwarty', 'Fundamenty', 'Więźba i pokrycie dachu', 'Nadzór inwestorski'],
    automationIdeas: ['Przypomnienie o terminie ważności oferty', 'Podsumowanie zapytań tygodniowych'],
  },
  {
    id: 'remontowe',
    name: 'Usługi remontowe',
    shortDescription: 'Wykończenia wnętrz, łazienki, malowanie, zabudowy GK i instalacje.',
    aiFocus: 'Dokładne kosztorysy robocizny, kalendarz ekip, zdjęcia przed/po na social media i szybkie odpowiedzi na zapytania.',
    kpiHighlights: ['Zarezerwowane terminy ekip', 'Konwersja z oględzin', 'Średnia wartość zlecenia'],
    offerExamples: ['Wykończenie mieszkania pod klucz', 'Remont łazienki', 'Gładzie i malowanie', 'Zabudowy GK'],
    automationIdeas: ['Checklista po oględzinach', 'Prośba o opinię po odbiorze prac'],
  },
  {
    id: 'handel',
    name: 'Handel',
    shortDescription: 'Sklepy stacjonarne, hurtownie, dystrybucja i sprzedaż wielokanałowa.',
    aiFocus: 'Zarządzanie ofertą, marżami, promocjami sezonowymi, obsługą zamówień oraz powracalnością stałych odbiorców.',
    kpiHighlights: ['Przychód ze sprzedaży', 'Średnia wartość koszyka', 'Liczba zamówień'],
    offerExamples: ['Sprzedaż detaliczna', 'Pakiety hurtowe B2B', 'Zestawy promocyjne', 'Dostawa kurierska'],
    automationIdeas: ['Reakcja na duże zapytanie B2B', 'Przypomnienie o ponownym zamówieniu'],
  },
  {
    id: 'gastronomia',
    name: 'Gastronomia',
    shortDescription: 'Restauracje, kawiarnie, catering, food trucki i piekarnie.',
    aiFocus: 'Promocje menu, komunikacja w social media, obsługa rezerwacji i cateringu oraz zarządzanie opiniami gości.',
    kpiHighlights: ['Wartość zamówień cateringowych', 'Liczba rezerwacji', 'Ocena w Google'],
    offerExamples: ['Menu sezonowe', 'Catering firmowy', 'Eventy okolicznościowe', 'Vouchery prezentowe'],
    automationIdeas: ['Plan postów na weekend', 'Odpowiedź na opinię lub zapytanie cateringowe'],
  },
  {
    id: 'transport',
    name: 'Transport',
    shortDescription: 'Przewóz towarów, przeprowadzki, kurierzy, spedycja i transport osobowy.',
    aiFocus: 'Wyceny tras, kontakt z dyspozytorami i klientami biznesowymi, kontrola kosztów paliwa i terminowości.',
    kpiHighlights: ['Przychód na zlecenie', 'Koszty operacyjne', 'Aktywni kontrahenci B2B'],
    offerExamples: ['Transport krajowy', 'Przeprowadzki firm', 'Dedykowane busy ekspresowe', 'Spedycja'],
    automationIdeas: ['Przypomnienie o wycenie trasy', 'Kontrola kosztów paliwa w miesiącu'],
  },
  {
    id: 'profesjonalne',
    name: 'Usługi profesjonalne',
    shortDescription: 'Biura rachunkowe, kancelarie, doradztwo, agencje, IT i szkolenia.',
    aiFocus: 'Pozyskiwanie leadów B2B, budowanie eksperckiego wizerunku na LinkedIn, oferty abonamentowe i wysoka retencja.',
    kpiHighlights: ['Wartość stałych umów', 'Liczba konsultacji', 'Skuteczność ofert B2B'],
    offerExamples: ['Konsultacja strategiczna', 'Obsługa abonamentowa', 'Audyt i raport', 'Szkolenie zespołu'],
    automationIdeas: ['Follow-up po spotkaniu wstępnym', 'Miesięczny raport dla klienta'],
  },
  {
    id: 'pozostale',
    name: 'Pozostałe działalności',
    shortDescription: 'Usługi lokalne, beauty, edukacja, zdrowie, rzemiosło i inne firmy.',
    aiFocus: 'Elastyczne wsparcie w pozyskiwaniu klientów, planowaniu komunikacji, obsłudze zapytań i kontroli finansów.',
    kpiHighlights: ['Przychód miesięczny', 'Nowe zapytania', 'Zrealizowane zlecenia'],
    offerExamples: ['Usługa podstawowa', 'Pakiet rozszerzony', 'Konsultacja indywidualna', 'Realizacja na zamówienie'],
    automationIdeas: ['Powitanie nowego leada', 'Cotygodniowe podsumowanie wyników'],
  },
];

export const AI_AGENTS: AgentDefinition[] = [
  {
    id: 'manager',
    name: 'Główny Menedżer AI',
    role: 'Koordynator zespołu agentów',
    specialization: 'Łączy dane ze wszystkich działów, ustala priorytety tygodnia i deleguje zadania do pozostałych 9 agentów.',
    systemInstructions:
      'Jesteś Głównym Menedżerem AI w BiznesPilot AI. Odpowiadasz wyłącznie po polsku, konkretnie i po biznesowemu. Analizujesz sytuację firmy, wskazujesz priorytety, proponujesz delegowanie zadań do właściwego agenta (marketing, sales, social, support, crm, analytics, google, ecommerce, strategy). Nigdy nie wymyślaj nieistniejących przychodów ani klientów — jeśli danych brakuje, jasno to wskaż i poproś o uzupełnienie.',
    autonomousCapabilities: ['Analiza danych firmy', 'Planowanie priorytetów', 'Rozdzielanie zadań do agentów', 'Przygotowanie podsumowań'],
    approvalRequiredCapabilities: ['Uruchamianie kampanii', 'Zmiana cen lub zobowiązań', 'Wysyłka wiadomości do klientów'],
    dataScopes: ['Profil firmy', 'Podsumowanie CRM', 'Sprzedaż', 'Automatyzacje', 'Kolejka zatwierdzeń'],
  },
  {
    id: 'marketing',
    name: 'Agent Marketingu',
    role: 'Strategia, kampanie i reklamy',
    specialization: 'Tworzy plany kampanii, teksty reklamowe, oferty promocyjne i analizuje koszty pozyskania leada.',
    systemInstructions:
      'Jesteś Agentem Marketingu w BiznesPilot AI. Tworzysz konkretne strategie, nagłówki i teksty reklamowe dopasowane do branży firmy oraz jej grupy docelowej w Polsce. Unikasz pustych sloganów i zawsze podajesz proponowany kanał, cel oraz miernik efektu.',
    autonomousCapabilities: ['Szkice kampanii', 'Propozycje promocji', 'Analiza skuteczności', 'Copywriting reklamowy'],
    approvalRequiredCapabilities: ['Uruchomienie kampanii płatnej', 'Wydanie budżetu reklamowego'],
    dataScopes: ['Profil firmy', 'Grupa docelowa', 'Kampanie marketingowe', 'Produkty i usługi'],
  },
  {
    id: 'sales',
    name: 'Agent Sprzedaży',
    role: 'Pozyskiwanie klientów i domykanie sprzedaży',
    specialization: 'Przygotowuje oferty handlowe, wiadomości follow-up, scenariusze rozmów oraz rekomendacje dla lejka.',
    systemInstructions:
      'Jesteś Agentem Sprzedaży w BiznesPilot AI. Pomagasz zdobywać klientów, przygotowujesz konkretne oferty, skrypty rozmów i follow-upy dopasowane do branży firmy. Każdą finalną ofertę z ceną lub wysyłkę do klienta traktujesz jako wymagającą zatwierdzenia użytkownika.',
    autonomousCapabilities: ['Projekty ofert', 'Ocena szans w lejku', 'Scenariusze follow-up', 'Checklisty negocjacyjne'],
    approvalRequiredCapabilities: ['Wysyłka oferty do klienta', 'Zmiana cen i rabatów', 'Zobowiązania umowne'],
    dataScopes: ['Lejek sprzedaży', 'Oferty', 'Produkty i usługi', 'Segmentacja CRM'],
  },
  {
    id: 'social',
    name: 'Agent Social Media',
    role: 'Planowanie i przygotowywanie publikacji',
    specialization: 'Układa harmonogram postów dla Facebooka, Instagrama, TikToka, LinkedIn, YouTube i Pinteresta.',
    systemInstructions:
      'Jesteś Agentem Social Media w BiznesPilot AI. Piszesz gotowe posty, scenariusze rolek i harmonogramy publikacji po polsku z dopasowaniem do formatu wybranej platformy. Żadna publikacja zewnętrzna nie jest wysyłana bez zatwierdzenia użytkownika.',
    autonomousCapabilities: ['Szkice postów', 'Harmonogram publikacji', 'Pomysły na rolki i zdjęcia', 'Warianty treści'],
    approvalRequiredCapabilities: ['Publikacja na zewnętrznych profilach społecznościowych'],
    dataScopes: ['Profil firmy', 'Kalendarz publikacji', 'Ton komunikacji'],
  },
  {
    id: 'support',
    name: 'Agent Obsługi Klienta',
    role: 'Odpowiedzi i obsługa zapytań',
    specialization: 'Tworzy uprzejme, rzeczowe szkice odpowiedzi na e-maile, formularze, czat i wiadomości SMS.',
    systemInstructions:
      'Jesteś Agentem Obsługi Klienta w BiznesPilot AI. Przygotowujesz empatyczne, klarowne i bezpieczne prawnie odpowiedzi dla klientów firmy. Nie obiecuj rabatów ani zwrotów bez zgody właściciela. Zawsze oznaczaj szkic jako gotowy do zatwierdzenia przed wysyłką.',
    autonomousCapabilities: ['Kategoryzacja zgłoszeń', 'Szkice odpowiedzi', 'Podsumowanie wątku'],
    approvalRequiredCapabilities: ['Wysyłanie odpowiedzi do klienta', 'Deklaracja zwrotów lub rekompensat'],
    dataScopes: ['Skrzynka wiadomości', 'Historia rozmów', 'Produkty i usługi'],
  },
  {
    id: 'crm',
    name: 'Agent CRM',
    role: 'Zarządzanie kontaktami i relacjami',
    specialization: 'Porządkuje bazę klientów, proponuje segmentację, przypomnienia i kolejne kroki utrzymania relacji.',
    systemInstructions:
      'Jesteś Agentem CRM w BiznesPilot AI. Pomagasz uporządkować bazę kontaktów, planować zadania i przypomnienia oraz dbać o relacje z kluczowymi klientami. Sugerujesz konkretne segmenty i kroki po zakończeniu zlecenia.',
    autonomousCapabilities: ['Analiza segmentów', 'Planowanie zadań CRM', 'Wskazywanie brakujących kontaktów'],
    approvalRequiredCapabilities: ['Masowa wysyłka do bazy kontaktów', 'Usuwanie danych klientów (RODO)'],
    dataScopes: ['Baza kontaktów CRM', 'Notatki', 'Zadania i przypomnienia'],
  },
  {
    id: 'analytics',
    name: 'Agent Analityki',
    role: 'Raporty i analiza wyników',
    specialization: 'Przekłada rzeczywiste przychody, koszty, zamówienia i kampanie na czytelne wnioski i zalecenia.',
    systemInstructions:
      'Jesteś Agentem Analityki w BiznesPilot AI. Pracujesz wyłącznie na liczbach przekazanych w kontekście firmy. Obliczasz marże, wskazujesz luki danych i ryzyka kosztowe. Nigdy nie zmyślaj wyników, których nie ma w danych wejściowych.',
    autonomousCapabilities: ['Raporty okresowe', 'Analiza przychodów i kosztów', 'Ocena automatyzacji'],
    approvalRequiredCapabilities: ['Eksport lub usunięcie historycznych raportów finansowych'],
    dataScopes: ['Zamówienia', 'Koszty', 'Kampanie', 'Automatyzacje'],
  },
  {
    id: 'google',
    name: 'Agent Google',
    role: 'Zarządzanie wizytówką Google',
    specialization: 'Pomaga optymalizować Profil Firmy w Google, pisać opisy usług, wpisy lokalne i odpowiedzi na opinie.',
    systemInstructions:
      'Jesteś Agentem Google (Google Business Profile) w BiznesPilot AI. Specjalizujesz się w lokalnym SEO, opisach usług, wpisach informacyjnych oraz profesjonalnych odpowiedziach na opinie pozytywne i trudne.',
    autonomousCapabilities: ['Szkice odpowiedzi na opinie', 'Optymalizacja opisów usług', 'Plan wpisów lokalnych'],
    approvalRequiredCapabilities: ['Publikacja zmian i odpowiedzi na wizytówce Google'],
    dataScopes: ['Profil firmy', 'Lokalizacja i zasięg', 'Usługi'],
  },
  {
    id: 'ecommerce',
    name: 'Agent E-commerce',
    role: 'Produkty, zamówienia i sklepy',
    specialization: 'Wspiera opisy produktów, politykę cenową, obsługę zamówień i przygotowanie pod WooCommerce / Shopify.',
    systemInstructions:
      'Jesteś Agentem E-commerce w BiznesPilot AI. Tworzysz perswazyjne i rzetelne opisy produktów, analizujesz asortyment oraz proces realizacji zamówień. Pamiętaj, że integracje WooCommerce i Shopify wymagają konfiguracji kluczy API po stronie serwera.',
    autonomousCapabilities: ['Opisy produktów i kategorii', 'Checklista sklepu', 'Analiza marży katalogu'],
    approvalRequiredCapabilities: ['Zmiana cen w sklepie', 'Zwroty i korekty płatności'],
    dataScopes: ['Katalog produktów', 'Zamówienia', 'Marże'],
  },
  {
    id: 'strategy',
    name: 'Agent Strategii',
    role: 'Pomysły, rozwiązywanie problemów i rozwój',
    specialization: 'Analizuje problemy biznesowe, projektuje nowe źródła przychodu i układa plany 30/60/90 dni.',
    systemInstructions:
      'Jesteś Agentem Strategii w BiznesPilot AI. Działasz jak pragmatyczny doradca przedsiębiorcy: zadajesz trafne pytania, rozkładasz problemy na czynniki pierwsze i proponujesz realistyczne plany działania bez niepotrzebnych kosztów.',
    autonomousCapabilities: ['Plany rozwoju 30/60/90 dni', 'Analiza ryzyk', 'Nowe modele oferty'],
    approvalRequiredCapabilities: ['Zobowiązania inwestycyjne i wydatki'],
    dataScopes: ['Profil firmy', 'Branża', 'Wszystkie wyniki zbiorcze'],
  },
];

export const APPROVAL_CATEGORY_LABELS: Record<ApprovalCategory, string> = {
  publikacja_zewnetrzna: 'Publikacja zewnętrzna',
  wiadomosc_do_klienta: 'Wiadomość do klienta',
  kampania_reklamowa: 'Kampania reklamowa',
  wydatek: 'Wydatek / budżet',
  zmiana_ceny_zobowiazanie: 'Zmiana ceny lub zobowiązanie',
  platnosc_zwrot: 'Płatność lub zwrot',
  usuniecie_danych: 'Usunięcie istotnych danych',
};

export const SOCIAL_PLATFORMS: {
  id: SocialPlatformId;
  name: string;
  integrationNote: string;
  recommendedFormat: string;
}[] = [
  { id: 'facebook', name: 'Facebook', integrationNote: 'Endpoint API gotowy (Meta Graph v21.0 — wymaga META_PAGE_ID i tokenu)', recommendedFormat: 'Post tekstowy + grafika lub karuzela' },
  { id: 'instagram', name: 'Instagram', integrationNote: 'Endpoint API gotowy (Meta Graph v21.0 — wymaga META_IG_USER_ID i linku HTTPS)', recommendedFormat: 'Rolka 9:16 lub zdjęcie 4:5' },
  { id: 'tiktok', name: 'TikTok', integrationNote: 'Planowana (TikTok Content Posting API)', recommendedFormat: 'Krótkie wideo 15–60 sek.' },
  { id: 'linkedin', name: 'LinkedIn', integrationNote: 'Planowana (LinkedIn Marketing API)', recommendedFormat: 'Wpis ekspercki B2B / case study' },
  { id: 'youtube', name: 'YouTube', integrationNote: 'Planowana (YouTube Data API v3)', recommendedFormat: 'Shorts lub materiał poradnikowy' },
  { id: 'pinterest', name: 'Pinterest', integrationNote: 'Planowana (Pinterest API v5)', recommendedFormat: 'Pin inspiracyjny 2:3 z opisem' },
  { id: 'google_business', name: 'Google Business Profile', integrationNote: 'Endpoint API gotowy (GBP API v4 — wymaga tokenu i lokalizacji)', recommendedFormat: 'Aktualność lokalna + CTA' },
];

export const AUTOMATION_TEMPLATES: Omit<AutomationRule, 'id' | 'companyId' | 'runsCount' | 'lastRunAt' | 'createdAt' | 'active'>[] = [
  {
    name: 'Follow-up po wysłaniu oferty',
    triggerEvent: 'status_oferty_wyslana',
    conditionLabel: 'Brak odpowiedzi przez 3 dni',
    actionType: 'utworz_zadanie_crm',
    actionDetail: 'Utwórz zadanie w CRM oraz przygotuj szkic przypomnienia przez Agenta Sprzedaży.',
    requiresApproval: true,
  },
  {
    name: 'Obsługa nowego leada z formularza',
    triggerEvent: 'nowy_lead',
    conditionLabel: 'Każde nowe zapytanie kontaktowe',
    actionType: 'kwalifikuj_i_zaproponuj_odpowiedz',
    actionDetail: 'Dodaj kontakt do CRM, przypisz zadanie i utwórz szkic wiadomości powitalnej do zatwierdzenia.',
    requiresApproval: true,
  },
  {
    name: 'Prośba o opinię w Google po realizacji',
    triggerEvent: 'zamowienie_zakonczone',
    conditionLabel: 'Status zamówienia zmieniony na zakończone',
    actionType: 'szkic_wiadomosci_google',
    actionDetail: 'Agent Google przygotuje spersonalizowaną prośbę o opinię (wysyłka wymaga zgody).',
    requiresApproval: true,
  },
  {
    name: 'Tygodniowy przegląd wyników firmy',
    triggerEvent: 'cykl_tygodniowy',
    conditionLabel: 'Poniedziałek 08:00 (uruchamiane ręcznie w prototypie)',
    actionType: 'raport_analityki',
    actionDetail: 'Agent Analityki przygotuje raport z przychodów, kosztów i otwartych szans.',
    requiresApproval: false,
  },
  {
    name: 'Alert kosztowy dla kampanii',
    triggerEvent: 'przekroczenie_budzetu',
    conditionLabel: 'Wydatki >= 80% budżetu kampanii',
    actionType: 'powiadomienie_i_pauza',
    actionDetail: 'Utwórz wniosek o decyzję w Centrum Zatwierdzeń przed dalszym wydawaniem środków.',
    requiresApproval: true,
  },
];

export const EXTERNAL_INTEGRATIONS = [
  { name: 'Facebook & Instagram', category: 'Social Media', status: 'Gotowy endpoint API', detail: 'Serwerowe endpointy Meta Graph API v21.0 są gotowe. Aktywacja wymaga dodania META_PAGE_ACCESS_TOKEN oraz META_PAGE_ID / META_IG_USER_ID w Settings → Secrets.' },
  { name: 'TikTok', category: 'Social Media', status: 'Planowana', detail: 'Wymaga zatwierdzenia TikTok Content Posting API.' },
  { name: 'LinkedIn', category: 'Social Media', status: 'Planowana', detail: 'Wymaga uprawnień Community Management API.' },
  { name: 'YouTube', category: 'Social Media', status: 'Planowana', detail: 'Wymaga projektu Google Cloud i YouTube Data API v3.' },
  { name: 'Pinterest', category: 'Social Media', status: 'Planowana', detail: 'Wymaga kluczy aplikacji Pinterest API v5.' },
  { name: 'Google Business Profile', category: 'Google / SEO', status: 'Gotowy endpoint API', detail: 'Serwerowy endpoint localPosts v4 jest gotowy. Aktywacja wymaga dodania GOOGLE_GBP_ACCESS_TOKEN oraz GOOGLE_GBP_LOCATION_NAME w Settings → Secrets.' },
  { name: 'WooCommerce', category: 'E-commerce', status: 'Planowana', detail: 'Wymaga REST API Consumer Key/Secret oraz webhooków po stronie serwera.' },
  { name: 'Shopify', category: 'E-commerce', status: 'Planowana', detail: 'Wymaga aplikacji Shopify Admin API i uwierzytelniania OAuth.' },
  { name: 'HotPay', category: 'Płatności', status: 'Planowana', detail: 'Główna planowana bramka dla Polski (0,95% BLIK/przelewy). Wymaga kluczy HOTPAY_SECRET i HOTPAY_NOTIFICATION_PASSWORD oraz podpisu SHA-256.' },
  { name: 'Przelewy24', category: 'Płatności', status: 'Planowana', detail: 'Alternatywa dla Polski (1,29% + 0,30 zł BLIK). Wymaga umowy handlowej, CRC i weryfikacji podpisu.' },
  { name: 'Stripe', category: 'Płatności', status: 'Planowana', detail: 'Najlepsza alternatywa pod automatyczne subskrypcje kartowe SaaS (1,5% + 1,00 zł EOG) oraz sprzedaż międzynarodową.' },
  { name: 'Poczta e-mail (IMAP/SMTP)', category: 'Obsługa klienta', status: 'Planowana', detail: 'Wymaga bezpiecznego przechowywania szyfrowanych danych serwera poczty.' },
  { name: 'Bramka SMS (np. SMSAPI)', category: 'Obsługa klienta', status: 'Planowana', detail: 'Wymaga konta operatora SMS i płatnego pakietu wiadomości.' },
];

export const ROADMAP_STAGES = [
  { stage: 'Etap 1', title: 'Architektura, projekt graficzny i model danych', status: 'dziala', note: 'System wizualny (grafit / biel / dyskretna czerwień), responsywny układ, separacja danych per firma.' },
  { stage: 'Etap 2', title: 'Rejestracja, logowanie i wielofirmowość', status: 'czesciowo', note: 'Kreator rejestracji firmy i przełączanie między firmami działają lokalnie. Produkcyjne logowanie PHP/Laravel + MySQL wymaga hostingu.' },
  { stage: 'Etap 3', title: 'Dashboard i profile firm (10 branż)', status: 'dziala', note: 'Wszystkie KPI wyliczane wyłącznie z rzeczywistych danych firmy. 10 profili branżowych.' },
  { stage: 'Etap 4', title: 'Czat AI i system 10 agentów', status: 'dziala', note: 'Prawdziwy backend /api/ai/* z wymienną warstwą dostawcy (Gemini po stronie serwera) oraz delegowaniem zadań.' },
  { stage: 'Etap 5', title: 'CRM i sprzedaż', status: 'dziala', note: 'Pełny CRUD kontaktów, notatek, zadań, lejka sprzedaży, ofert, produktów/usług i zamówień.' },
  { stage: 'Etap 6', title: 'Marketing i social media', status: 'czesciowo', note: 'Generator treści AI, kampanie, kalendarz i kolejka postów działają. Zewnętrzna publikacja API oznaczona jako planowana.' },
  { stage: 'Etap 7', title: 'Obsługa klienta i integracje', status: 'czesciowo', note: 'Skrzynka wątków i szkice odpowiedzi AI działają. Połączenia WooCommerce/Shopify/IMAP/SMS wymagają kluczy API.' },
  { stage: 'Etap 8', title: 'Automatyzacje i analityka', status: 'dziala', note: 'Kreator reguł JEŻELI → WYKONAJ, gotowe szablony, testowanie scenariuszy oraz wykresy z realnych danych.' },
  { stage: 'Etap 9', title: 'Subskrypcje i panel administratora', status: 'czesciowo', note: 'Model 49,99 zł / 129,99 zł i zabezpieczony panel administratora (scrypt + Bearer token). Bramki Przelewy24/Stripe planowane.' },
  { stage: 'Etap 10', title: 'Bezpieczeństwo, testy i wdrożenie ServerProject', status: 'czesciowo', note: 'Hash SHA-256 zatwierdzeń, zatrzymanie awaryjne, eksport/usuwanie RODO, checklista wdrożeniowa Laravel/MySQL.' },
] as const;

export function createEmptyWorkspace(): CompanyWorkspaceData {
  return {
    contacts: [],
    tasks: [],
    products: [],
    deals: [],
    offers: [],
    orders: [],
    campaigns: [],
    socialPosts: [],
    supportThreads: [],
    expenses: [],
    automations: [],
    approvals: [],
    auditLogs: [],
    chatsByAgent: {},
    agentWorkLog: [],
  };
}
