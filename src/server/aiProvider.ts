import { GoogleGenAI } from '@google/genai';
import type { ApiAiStatus, AgentId } from '../shared/types.ts';
import { AI_AGENTS } from '../shared/catalogs.ts';

export interface AiChatRequest {
  agentId: AgentId;
  message: string;
  companyContext: {
    name: string;
    industryName: string;
    industryFocus: string;
    activityScope: string;
    targetAudience: string;
    cityOrRegion: string;
    toneOfVoice: string;
    metricsSummary: string;
  };
  history: { role: 'user' | 'assistant'; text: string }[];
  rememberContext: boolean;
}

export interface AiChatResponse {
  reply: string;
  providerLabel: string;
  suggestedDelegations: {
    targetAgentId: AgentId;
    taskTitle: string;
    reason: string;
  }[];
  suggestedApproval?: {
    category:
      | 'publikacja_zewnetrzna'
      | 'wiadomosc_do_klienta'
      | 'kampania_reklamowa'
      | 'wydatek'
      | 'zmiana_ceny_zobowiazanie'
      | 'platnosc_zwrot'
      | 'usuniecie_danych';
    title: string;
    exactPayload: string;
  };
}

const DEFAULT_MODEL = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getAiStatus(): ApiAiStatus {
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
  );

  return {
    geminiConfigured,
    activeProvider: geminiConfigured ? 'Google Gemini (serwer)' : 'Niedostępny (tryb bez AI)',
    modelName: DEFAULT_MODEL,
    providers: [
      {
        id: 'gemini_server',
        name: 'Gemini API (warstwa serwerowa)',
        type: 'cloud',
        status: geminiConfigured ? 'active' : 'available',
        pricingNote: 'Warstwa bezpłatna / rozliczenie wg limitów dostawcy',
        description:
          'Aktywny dostawca w tym środowisku podglądu. Klucz API pozostaje wyłącznie po stronie serwera.',
      },
      {
        id: 'ollama_local',
        name: 'Lokalne modele (Ollama / vLLM)',
        type: 'local',
        status: 'planned',
        pricingNote: 'Koszt infrastruktury własnej (bez opłat za tokeny)',
        description:
          'Adapter przewidziany dla serwerów VPS / dedykowanych. Wymaga sprawdzenia zasobów RAM/CPU na hostingu.',
      },
      {
        id: 'open_weights_api',
        name: 'Dostawcy open-weight / OpenAI-compatible',
        type: 'cloud',
        status: 'planned',
        pricingNote: 'Zależne od cennika wybranego dostawcy',
        description:
          'Możliwość podpięcia zewnętrznego endpointu kompatybilnego z OpenAI w wersji Laravel / produkcyjnej.',
      },
    ],
  };
}

function buildSystemInstruction(agentId: AgentId, company: AiChatRequest['companyContext']): string {
  const agent = AI_AGENTS.find((a) => a.id === agentId) ?? AI_AGENTS[0];
  const validIds = AI_AGENTS.filter((a) => a.id !== agentId)
    .map((a) => a.id)
    .join(', ');

  return [
    agent.systemInstructions,
    '',
    'Kontekst firmy użytkownika (rzeczywiste dane wprowadzone w systemie):',
    `- Nazwa firmy: ${company.name}`,
    `- Branża: ${company.industryName}`,
    `- Specyfika branży: ${company.industryFocus}`,
    `- Zakres działalności: ${company.activityScope || 'nie podano'}`,
    `- Grupa docelowa: ${company.targetAudience || 'nie podano'}`,
    `- Region działania: ${company.cityOrRegion || 'Polska'}`,
    `- Preferowany ton komunikacji: ${company.toneOfVoice}`,
    `- Rzeczywisty stan danych: ${company.metricsSummary}`,
    '',
    'Zasady bezwzględne:',
    '1. Odpowiadaj wyłącznie w języku polskim, rzeczowo i praktycznie.',
    '2. Nie zmyślaj liczb, klientów, opinii ani wyników sprzedaży. Jeśli danych jest 0, powiedz to wprost i zaproponuj konkretny pierwszy krok.',
    '3. Jeśli zadanie lepiej wykona inny agent, zasugeruj delegowanie w polu suggestedDelegations (dozwolone targetAgentId: ' + validIds + ').',
    '4. Jeśli proponujesz treść do publikacji, wysłania do klienta, kampanii, zmiany ceny lub wydatku, umieść dokładną wersję roboczą w polu suggestedApproval — użytkownik musi ją zatwierdzić.',
    '5. Jeśli nie jest wymagane zatwierdzenie, ustaw suggestedApproval na null.',
  ].join('\n');
}

export async function runAgentChat(req: AiChatRequest): Promise<AiChatResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('AI_NOT_CONFIGURED');
  }

  const systemInstruction = buildSystemInstruction(req.agentId, req.companyContext);
  const recentHistory = req.rememberContext ? req.history.slice(-10) : [];
  const transcript = recentHistory
    .map((m) => `${m.role === 'user' ? 'Przedsiębiorca' : 'Agent'}: ${m.text}`)
    .join('\n\n');

  const prompt = transcript
    ? `Dotychczasowa rozmowa (pamięć włączona przez użytkownika):\n${transcript}\n\nNowa wiadomość przedsiębiorcy:\n${req.message}`
    : req.message;

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: prompt,
    system_instruction: systemInstruction,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Pełna, przejrzysta odpowiedź po polsku z konkretnymi krokami działania.',
          },
          suggestedDelegations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                targetAgentId: { type: 'string' },
                taskTitle: { type: 'string' },
                reason: { type: 'string' },
              },
              required: ['targetAgentId', 'taskTitle', 'reason'],
            },
          },
          suggestedApproval: {
            type: ['object', 'null'],
            properties: {
              category: { type: 'string' },
              title: { type: 'string' },
              exactPayload: { type: 'string' },
            },
            required: ['category', 'title', 'exactPayload'],
          },
        },
        required: ['reply', 'suggestedDelegations'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('AI_EMPTY_RESPONSE');
  }

  const parsed = JSON.parse(raw) as {
    reply: string;
    suggestedDelegations?: { targetAgentId: string; taskTitle: string; reason: string }[];
    suggestedApproval?: { category: string; title: string; exactPayload: string } | null;
  };

  const validAgentIds = new Set<string>(AI_AGENTS.map((a) => a.id));
  const validCategories = new Set<string>([
    'publikacja_zewnetrzna',
    'wiadomosc_do_klienta',
    'kampania_reklamowa',
    'wydatek',
    'zmiana_ceny_zobowiazanie',
    'platnosc_zwrot',
    'usuniecie_danych',
  ]);

  const delegations = (parsed.suggestedDelegations ?? [])
    .filter((d) => validAgentIds.has(d.targetAgentId) && d.targetAgentId !== req.agentId)
    .slice(0, 3)
    .map((d) => ({
      targetAgentId: d.targetAgentId as AgentId,
      taskTitle: String(d.taskTitle).slice(0, 120),
      reason: String(d.reason).slice(0, 260),
    }));

  const approvalCandidate =
    parsed.suggestedApproval &&
    validCategories.has(parsed.suggestedApproval.category) &&
    parsed.suggestedApproval.title &&
    parsed.suggestedApproval.exactPayload
      ? {
          category: parsed.suggestedApproval.category as NonNullable<
            AiChatResponse['suggestedApproval']
          >['category'],
          title: String(parsed.suggestedApproval.title).slice(0, 140),
          exactPayload: String(parsed.suggestedApproval.exactPayload).slice(0, 4000),
        }
      : undefined;

  return {
    reply: String(parsed.reply || '').trim(),
    providerLabel: `Gemini (${DEFAULT_MODEL})`,
    suggestedDelegations: delegations,
    suggestedApproval: approvalCandidate,
  };
}

export function cleanPublishText(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    // Remove horizontal rules and markdown headings
    .replace(/^\s*[-_=*]{3,}\s*$/gm, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    // Strip markdown bold/italic wrappers (***text***, **text**, *text*, __text__)
    .replace(/\*{2,3}([^*\n]+?)\*{2,3}/g, '$1')
    .replace(/_{2}([^_\n]+?)_{2}/g, '$1')
    .replace(/\*([^*\n]+?)\*/g, '$1')
    // Remove any leftover bare asterisks used for emphasis or dividers
    .replace(/\*{2,}/g, '')
    // Remove entire internal AI image/draft commentary paragraphs (up to next blank line)
    .replace(
      /(?:^|\n)[ \t]*(?:Propozycja grafiki|Sugestia grafiki|Pomysł na grafikę|Opis grafiki|Materiał wizualny|Format grafiki)[^\n]*(?:\n(?![ \t]*\n)[^\n]*)*/gim,
      '\n'
    )
    .replace(
      /(?:^|\n)[ \t]*(?:Publikacja jest gotowa jako wersja robocza|To jest wersja robocza|Szkic gotowy do zatwierdzenia|Daj znać,?\s*czy zatwierdzasz|Czy chcesz coś zmodyfikować)[^\n]*(?:\n(?![ \t]*\n)[^\n]*)*/gim,
      '\n'
    )
    // Remove standalone label lines or prefixes like "CTA:", "Hashtagi:", "Hook:", "Treść:"
    .replace(
      /^\s*(?:Hook|Nagłówek|Wstęp|Treść(?: główna)?|CTA|Wezwanie do działania|Hashtagi|Opis)\s*:\s*/gim,
      ''
    )
    // Turn markdown list markers into clean typographic bullets
    .split('\n')
    .map((line) => {
      const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
      if (bulletMatch) return `• ${bulletMatch[1].trim()}`;
      return line.replace(/[ \t]+$/g, '');
    });

  return lines
    .join('\n')
    // Collapse excess blank lines and remove trailing stray asterisks
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const POST_STYLE_INSTRUCTIONS: Record<string, string> = {
  aida: 'Styl SPRZEDAŻOWY (AIDA): 1) zaczepiający nagłówek zatrzymujący scroll, 2) konkretna obietnica korzyści, 3) 3 krótkie punkty "• " budujące chęć skorzystania, 4) mocne i naturalne zaproszenie do kontaktu.',
  pas: 'Styl PROBLEM → ROZWIĄZANIE (PAS): 1) zacznij od trafnego pytania lub problemu, który zna klient, 2) pokaż w 2 zdaniach, czemu warto go szybko rozwiązać, 3) przedstaw ofertę firmy jako proste rozwiązanie w 3 punktach "• ", 4) zaproś do wiadomości lub telefonu.',
  poradnik: 'Styl PORADNIKOWY (budowanie eksperta): 1) intrygujący tytuł typu „3 rzeczy, na które warto zwrócić uwagę…”, 2) 3 konkretne, praktyczne wskazówki z punktami "• " dopasowane do branży, 3) jedno zdanie zachęcające do zapisania posta lub zadania pytania w komentarzu.',
  storytelling: 'Styl STORYTELLING / KULISY: krótka, ludzka i wiarygodna historia z codziennej pracy firmy (bez wymyślania fałszywych danych liczbowych ani imion klientów). Pokaż podejście do jakości, rzemiosła i relacji z klientem, zakończ ciepłym pytaniem.',
  realizacja: 'Styl REALIZACJA / EFEKT: opisz typową udaną realizację lub usługę firmy krok po kroku (wyzwanie → podejście → efekt dla klienta) z użyciem 3 krótkich punktów "• ". Bez wymyślonych nazwisk czy fałszywych statystyk.',
  promocja: 'Styl OFERTA / PROMOCJA: dynamiczne otwarcie, konkretne podkreślenie korzyści z kontaktu teraz, 3 krótkie powody dlaczego warto skorzystać z usług firmy ("• "), wyraźne CTA do wysłania wiadomości prywatnej lub umówienia terminu.',
};

const POST_LENGTH_INSTRUCTIONS: Record<string, string> = {
  krotki: 'Długość: KRÓTKI (ok. 40–70 słów, szybki do przeczytania w telefonie).',
  sredni: 'Długość: ŚREDNI (ok. 80–130 słów, dobrze zbalansowany).',
  dlugi: 'Długość: ROZBUDOWANY (ok. 150–210 słów, bogaty w konkretne argumenty i wartość).',
};

export async function runContentGeneration(params: {
  agentId: AgentId;
  taskType:
    | 'marketing_copy'
    | 'social_post'
    | 'sales_offer'
    | 'support_reply'
    | 'analytics_report'
    | 'google_response'
    | 'ecommerce_description';
  brief: string;
  postStyle?: string;
  postLength?: string;
  companyContext: AiChatRequest['companyContext'];
}): Promise<{ text: string; providerLabel: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('AI_NOT_CONFIGURED');
  }

  const styleRule =
    params.postStyle && POST_STYLE_INSTRUCTIONS[params.postStyle]
      ? POST_STYLE_INSTRUCTIONS[params.postStyle]
      : POST_STYLE_INSTRUCTIONS.aida;
  const lengthRule =
    params.postLength && POST_LENGTH_INSTRUCTIONS[params.postLength]
      ? POST_LENGTH_INSTRUCTIONS[params.postLength]
      : POST_LENGTH_INSTRUCTIONS.sredni;

  const taskLabels: Record<typeof params.taskType, string> = {
    marketing_copy: 'Przygotuj gotowy tekst kampanii marketingowej (nagłówek, treść główna, wezwanie do działania, rekomendowany kanał).',
    social_post: [
      'Wciel się w topowego polskiego copywritera social media i napisz GOTOWY, oryginalny, przyciągający klientów post do bezpośredniej publikacji.',
      styleRule,
      lengthRule,
      'Użyj 2–4 naturalnych, dopasowanych do branży ikon emoji (np. na początku nagłówka i przy CTA, nie przy każdym słowie).',
      'Zadbaj o przejrzyste odstępy (pusta linia między akapitami) i 3–5 trafnych hashtagów w jednej linii na samym końcu.',
      'ZAKAZ BEZWZGLĘDNY: zero gwiazdek *, **, ***, zero linii ---, zero etykiet typu "Hook:", "Treść:", "Propozycja grafiki:", "CTA:", "Hashtagi:", zero opisów grafiki, zero komentarzy końcowych o wersji roboczej. Nie kopiuj oklepanych schematów — każde zdanie ma brzmieć naturalnie i przekonująco.',
    ].join('\n'),
    sales_offer: 'Przygotuj profesjonalny szkic oferty handlowej (zakres, korzyści dla klienta, przebieg współpracy, miejsce na cenę do zatwierdzenia, CTA). Nie wpisuj wymyślonych kwot, jeśli użytkownik ich nie podał.',
    support_reply: 'Przygotuj uprzejmą, rzeczową i bezpieczną odpowiedź na wiadomość klienta. Nie obiecuj rabatów ani zwrotów bez zgody właściciela.',
    analytics_report: 'Przygotuj krótki, rzeczowy raport analityczny wyłącznie na podstawie podanych liczb. Wskaż braki danych, ryzyka oraz 3 konkretne kroki na kolejny tydzień.',
    google_response:
      'Przygotuj WYŁĄCZNIE gotowy, elegancki tekst wpisu lub odpowiedzi do Profilu Firmy w Google. Zero gwiazdek *, **, ***, zero linii ---, zero nagłówków i zero komentarzy o wersji roboczej.',
    ecommerce_description: 'Przygotuj rzetelny, sprzedażowy opis produktu/usługi gotowy do sklepu WooCommerce lub Shopify (tytuł, lead, korzyści w punktach, specyfikacja).',
  };

  const agent = AI_AGENTS.find((a) => a.id === params.agentId) ?? AI_AGENTS[0];
  const systemInstruction = [
    agent.systemInstructions,
    taskLabels[params.taskType],
    `Firma: ${params.companyContext.name} (${params.companyContext.industryName}).`,
    `Zakres: ${params.companyContext.activityScope || 'nie podano'}.`,
    `Grupa docelowa: ${params.companyContext.targetAudience || 'nie podano'}.`,
    `Region: ${params.companyContext.cityOrRegion || 'Polska'}.`,
    `Ton komunikacji: ${params.companyContext.toneOfVoice}.`,
    `Rzeczywiste dane firmy: ${params.companyContext.metricsSummary}`,
    'Pisz czystym, naturalnym tekstem po polsku bez wymyślonych statystyk i bez zbędnych ozdobników.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input: params.brief,
    system_instruction: systemInstruction,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('AI_EMPTY_RESPONSE');
  }

  const text =
    params.taskType === 'social_post' || params.taskType === 'google_response'
      ? cleanPublishText(rawText)
      : rawText;

  return {
    text,
    providerLabel: `Gemini (${DEFAULT_MODEL})`,
  };
}

export interface SocialCreativeBrief {
  kicker: string;
  headline: string;
  subtext: string;
  ctaText: string;
  theme: 'graphite' | 'white' | 'crimson' | 'navy' | 'emerald' | 'sand';
  layout: 'editorial' | 'split' | 'poster';
}

const FALLBACK_THEMES: SocialCreativeBrief['theme'][] = [
  'navy',
  'graphite',
  'crimson',
  'emerald',
  'white',
  'sand',
];
const FALLBACK_LAYOUTS: SocialCreativeBrief['layout'][] = ['editorial', 'split', 'poster'];

function pickIndustryTheme(industryName: string, title: string): SocialCreativeBrief['theme'] {
  const hay = `${industryName} ${title}`.toLowerCase();
  if (/transport|logisty|budow|remon|serwis|finan|praw|b2b/.test(hay)) return 'navy';
  if (/eko|ogrod|zdrow|diet|klinic|fizjo|apt|bio|fit/.test(hay)) return 'emerald';
  if (/promoc|wyprzeda|rabat|nowoś|event|gastro|restaur/.test(hay)) return 'crimson';
  if (/beauty|kosmet|fryz|salon|spa|wnętrz|archit|moda|nieruch/.test(hay)) return 'sand';
  const seed = Math.abs(hay.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0));
  return FALLBACK_THEMES[seed % FALLBACK_THEMES.length];
}

function buildLocalCreativeBrief(params: {
  title: string;
  content: string;
  companyContext: AiChatRequest['companyContext'];
}): SocialCreativeBrief {
  const cleanLine = (s: string) =>
    s
      .replace(/[*_`#]+/g, '')
      .replace(/^[•\-–\s]+/, '')
      .replace(/#\S+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const lines = params.content
    .split(/\n+/)
    .map(cleanLine)
    .filter((l) => l.length > 8);

  const rawHeadline = cleanLine(params.title) || lines[0] || 'Sprawdź naszą ofertę';
  const headlineWords = rawHeadline.split(/\s+/).slice(0, 6).join(' ');
  const headline = headlineWords.replace(/[.!?]+$/, '').slice(0, 60);

  const subCandidate =
    lines.find((l) => l.toLowerCase() !== rawHeadline.toLowerCase() && l.length <= 140) ||
    lines[1] ||
    lines[0] ||
    'Profesjonalne wsparcie dopasowane do Twoich potrzeb.';
  const subtext = subCandidate.slice(0, 115);

  const kicker = (
    params.companyContext.industryName ||
    params.companyContext.name ||
    'Oferta'
  )
    .replace(/[*_`#]+/g, '')
    .trim()
    .slice(0, 36);

  const lowerContent = params.content.toLowerCase();
  const ctaText = /wycen|koszt/.test(lowerContent)
    ? 'Umów wycenę'
    : /kontakt|napisz|wiadomoś|zadzwoń/.test(lowerContent)
      ? 'Napisz do nas'
      : /promoc|rabat|ofert/.test(lowerContent)
        ? 'Sprawdź ofertę'
        : 'Dowiedz się więcej';

  const layoutSeed = Math.abs(
    `${params.title}${Date.now()}`.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  );
  const layout = FALLBACK_LAYOUTS[layoutSeed % FALLBACK_LAYOUTS.length];
  const theme = pickIndustryTheme(params.companyContext.industryName || '', params.title);

  return { kicker, headline, subtext, ctaText, theme, layout };
}

export async function runSocialCreativeGenerator(params: {
  title: string;
  content: string;
  platform: string;
  companyContext: AiChatRequest['companyContext'];
}): Promise<SocialCreativeBrief> {
  const ai = getGeminiClient();
  if (!ai) {
    return buildLocalCreativeBrief(params);
  }

  try {
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: `Temat posta: ${params.title || 'Oferta firmy'}\nPlatforma: ${params.platform}\nTreść posta:\n${params.content.slice(0, 1500)}`,
      system_instruction: [
        'Jesteś dyrektorem kreatywnym marki. Na podstawie treści posta przygotuj zwięzłe napisy i styl wizualny do grafiki reklamowej w mediach społecznościowych po polsku.',
        `Firma: ${params.companyContext.name} (${params.companyContext.industryName}).`,
        'Zasady: headline max 5 mocnych słów (bez kropki i bez emoji), subtext max 12 słów (konkretna korzyść), kicker max 4 słowa (np. branża lub typ oferty), ctaText max 3 słowa (np. „Napisz do nas”, „Sprawdź ofertę”, „Umów wycenę”).',
        'Wybierz theme pasujący do branży i nastroju posta spośród: graphite, white, crimson, navy, emerald, sand.',
        'Wybierz layout spośród: editorial, split, poster.',
      ].join('\n'),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            kicker: { type: 'string' },
            headline: { type: 'string' },
            subtext: { type: 'string' },
            ctaText: { type: 'string' },
            theme: { type: 'string' },
            layout: { type: 'string' },
          },
          required: ['kicker', 'headline', 'subtext', 'ctaText', 'theme', 'layout'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return buildLocalCreativeBrief(params);

    const cleanedJson = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const firstBrace = cleanedJson.indexOf('{');
    const lastBrace = cleanedJson.lastIndexOf('}');
    const jsonSlice =
      firstBrace !== -1 && lastBrace > firstBrace
        ? cleanedJson.slice(firstBrace, lastBrace + 1)
        : cleanedJson;

    const parsed = JSON.parse(jsonSlice) as Partial<SocialCreativeBrief>;

    const validThemes = new Set(['graphite', 'white', 'crimson', 'navy', 'emerald', 'sand']);
    const validLayouts = new Set(['editorial', 'split', 'poster']);
    const stripMarks = (v: unknown, fallback: string, max: number) =>
      String(v || fallback)
        .replace(/[*_`#]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max) || fallback;

    return {
      kicker: stripMarks(parsed.kicker, params.companyContext.name, 40),
      headline: stripMarks(parsed.headline, params.title || 'Sprawdź naszą ofertę', 64),
      subtext: stripMarks(
        parsed.subtext,
        'Profesjonalne wsparcie dopasowane do Twoich potrzeb.',
        120
      ),
      ctaText: stripMarks(parsed.ctaText, 'Napisz do nas', 28),
      theme: (validThemes.has(String(parsed.theme).toLowerCase())
        ? String(parsed.theme).toLowerCase()
        : 'graphite') as SocialCreativeBrief['theme'],
      layout: (validLayouts.has(String(parsed.layout).toLowerCase())
        ? String(parsed.layout).toLowerCase()
        : 'editorial') as SocialCreativeBrief['layout'],
    };
  } catch (err) {
    console.warn(
      'Social creative AI fallback used:',
      err instanceof Error ? err.message : String(err)
    );
    return buildLocalCreativeBrief(params);
  }
}

export interface WeeklySocialPlanItem {
  platform: 'facebook' | 'instagram' | 'tiktok' | 'google_business';
  title: string;
  content: string;
  dayOffset: number;
  creative: SocialCreativeBrief;
}

function buildLocalWeeklyPlan(companyContext: AiChatRequest['companyContext']): WeeklySocialPlanItem[] {
  const brand = companyContext.name || 'Nasza firma';
  const industry = companyContext.industryName || 'usługi dla firm i klientów';
  const scope = companyContext.activityScope || industry;
  const region = companyContext.cityOrRegion || 'Polska';
  const tagBase = industry
    .toLowerCase()
    .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '')
    .slice(0, 18);
  const brandTag = brand
    .toLowerCase()
    .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '')
    .slice(0, 18);
  const regionTag = region
    .toLowerCase()
    .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '')
    .slice(0, 18);
  const hashtags = [brandTag, tagBase, regionTag, 'polecane', 'biznes']
    .filter((t, i, arr) => t.length >= 2 && arr.indexOf(t) === i)
    .slice(0, 4)
    .map((t) => `#${t}`)
    .join(' ');
  const theme = pickIndustryTheme(industry, scope);

  return [
    {
      platform: 'facebook',
      dayOffset: 1,
      title: `Dlaczego klienci wybierają ${brand}?`,
      content: cleanPublishText(
        `Szukasz sprawdzonego partnera w obszarze: ${scope}?\n\nW ${brand} stawiamy na proste zasady, realną jakość i kontakt bez zbędnego czekania. Oto co zyskujesz od pierwszego dnia:\n• Jasny zakres i konkretna wycena przed startem\n• Szybka realizacja na terenie: ${region}\n• Indywidualne podejście do Twojego zlecenia\n\nNapisz do nas w wiadomości prywatnej — chętnie doradzimy najlepsze rozwiązanie.\n\n${hashtags}`
      ),
      creative: {
        kicker: industry.slice(0, 32),
        headline: 'Postaw na sprawdzony wybór',
        subtext: `${scope.slice(0, 75)} — konkretnie, terminowo i bez niespodzianek.`,
        ctaText: 'Napisz do nas',
        theme,
        layout: 'editorial',
      },
    },
    {
      platform: 'instagram',
      dayOffset: 2,
      title: `3 błędy, których warto uniknąć (${industry})`,
      content: cleanPublishText(
        `Planujesz skorzystać z usług z branży: ${industry}? Zwróć uwagę na te 3 rzeczy, zanim podejmiesz decyzję:\n\n• Nie kieruj się wyłącznie najniższą ceną bez sprawdzenia zakresu\n• Poproś o konkretny termin i jasne warunki współpracy\n• Wybierz firmę, która odpowiada na pytania konkretnie, a nie ogólnikami\n\nZapisz ten post na później albo napisz do nas, jeśli chcesz skonsultować swój pomysł.\n\n${hashtags}`
      ),
      creative: {
        kicker: 'Poradnik klienta',
        headline: '3 rzeczy przed decyzją',
        subtext: 'Sprawdź, na co zwrócić uwagę, żeby oszczędzić czas i pieniądze.',
        ctaText: 'Zapisz post',
        theme: 'graphite',
        layout: 'poster',
      },
    },
    {
      platform: 'google_business',
      dayOffset: 3,
      title: `Nowe terminy i wyceny — ${region}`,
      content: cleanPublishText(
        `Przyjmujemy nowe zapytania w regionie: ${region}. Specjalizujemy się w: ${scope}. Zapewniamy rzeczowe doradztwo, terminowość i jasne warunki od pierwszej rozmowy. Skontaktuj się z nami, aby sprawdzić dostępne terminy i otrzymać indywidualną propozycję.`
      ),
      creative: {
        kicker: region.slice(0, 32),
        headline: 'Nowe wolne terminy',
        subtext: `${brand} — szybka wycena i sprawdzona obsługa lokalna.`,
        ctaText: 'Umów wycenę',
        theme: 'white',
        layout: 'split',
      },
    },
    {
      platform: 'facebook',
      dayOffset: 5,
      title: `Jak wygląda współpraca z ${brand} krok po kroku?`,
      content: cleanPublishText(
        `Wiele osób pyta, od czego zacząć. U nas cały proces zamykamy w 3 prostych krokach:\n\n• Krótka wiadomość lub rozmowa o tym, czego dokładnie potrzebujesz\n• Konkretna propozycja z zakresem i terminem realizacji\n• Sprawna realizacja i stały kontakt aż do odbioru\n\nChcesz sprawdzić, jak możemy pomóc właśnie Tobie? Napisz komentarz albo wiadomość.\n\n${hashtags}`
      ),
      creative: {
        kicker: 'Jak pracujemy',
        headline: '3 proste kroki do celu',
        subtext: 'Od pierwszego kontaktu do gotowego efektu bez zbędnych formalności.',
        ctaText: 'Sprawdź ofertę',
        theme: theme === 'white' ? 'navy' : theme,
        layout: 'split',
      },
    },
    {
      platform: 'tiktok',
      dayOffset: 6,
      title: `Kulisy pracy w ${brand}`,
      content: cleanPublishText(
        `Tak wygląda codzienność, kiedy liczy się efekt i zadowolony klient.\n\nW ${brand} dbamy o każdy szczegół w zakresie: ${scope}. Działamy dla klientów w regionie: ${region}.\n\nMasz pytanie? Zostaw komentarz — odpowiadamy na każde.\n\n${hashtags}`
      ),
      creative: {
        kicker: 'Kulisy pracy',
        headline: 'Liczy się każdy detal',
        subtext: `Zobacz, jak realizujemy zlecenia dla klientów z regionu: ${region}.`,
        ctaText: 'Napisz w komentarzu',
        theme: 'crimson',
        layout: 'poster',
      },
    },
  ];
}

export async function runWeeklySocialPlanGenerator(params: {
  companyContext: AiChatRequest['companyContext'];
}): Promise<{ items: WeeklySocialPlanItem[]; source: 'ai' | 'template' }> {
  const ai = getGeminiClient();
  if (!ai) {
    return { items: buildLocalWeeklyPlan(params.companyContext), source: 'template' };
  }

  try {
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: `Przygotuj plan 5 różnorodnych postów na najbliższy tydzień dla firmy:\nNazwa: ${params.companyContext.name}\nBranża: ${params.companyContext.industryName}\nZakres: ${params.companyContext.activityScope}\nGrupa docelowa: ${params.companyContext.targetAudience}\nRegion: ${params.companyContext.cityOrRegion}\nTon: ${params.companyContext.toneOfVoice}`,
      system_instruction: [
        'Jesteś strategiem social media. Zwróć tablicę JSON z dokładnie 5 różnymi postami po polsku, które realnie przyciągają klientów.',
        'Użyj kolejno platform: facebook, instagram, google_business, facebook, tiktok.',
        'Każdy post ma inny styl: 1) sprzedażowy AIDA, 2) poradnikowy 3 wskazówki, 3) lokalna oferta Google, 4) jak pracujemy krok po kroku, 5) kulisy / zaufanie.',
        'ZAKAZ gwiazdek *, **, ***, linii ---, etykiet Hook/CTA/Hashtagi i wymyślonych statystyk. Używaj punktów "• " i 3–4 hashtagów na końcu (oprócz google_business).',
        'Dla każdego posta dodaj obiekt creative: kicker (max 4 słowa), headline (max 5 słów), subtext (max 12 słów), ctaText (max 3 słowa), theme (graphite|white|crimson|navy|emerald|sand), layout (editorial|split|poster).',
      ].join('\n'),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  platform: { type: 'string' },
                  title: { type: 'string' },
                  content: { type: 'string' },
                  dayOffset: { type: 'number' },
                  creative: {
                    type: 'object',
                    properties: {
                      kicker: { type: 'string' },
                      headline: { type: 'string' },
                      subtext: { type: 'string' },
                      ctaText: { type: 'string' },
                      theme: { type: 'string' },
                      layout: { type: 'string' },
                    },
                    required: ['kicker', 'headline', 'subtext', 'ctaText', 'theme', 'layout'],
                  },
                },
                required: ['platform', 'title', 'content', 'dayOffset', 'creative'],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return { items: buildLocalWeeklyPlan(params.companyContext), source: 'template' };
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const parsed = JSON.parse(
      firstBrace !== -1 && lastBrace > firstBrace
        ? cleaned.slice(firstBrace, lastBrace + 1)
        : cleaned
    ) as { items?: Partial<WeeklySocialPlanItem>[] };

    const validPlatforms = new Set(['facebook', 'instagram', 'tiktok', 'google_business']);
    const validThemes = new Set(['graphite', 'white', 'crimson', 'navy', 'emerald', 'sand']);
    const validLayouts = new Set(['editorial', 'split', 'poster']);

    const items: WeeklySocialPlanItem[] = (Array.isArray(parsed.items) ? parsed.items : [])
      .slice(0, 5)
      .map((item, idx) => {
        const platform = (validPlatforms.has(String(item.platform))
          ? String(item.platform)
          : idx === 1
            ? 'instagram'
            : idx === 2
              ? 'google_business'
              : idx === 4
                ? 'tiktok'
                : 'facebook') as WeeklySocialPlanItem['platform'];
        const c = item.creative || ({} as Partial<SocialCreativeBrief>);
        return {
          platform,
          title: cleanPublishText(String(item.title || `Post #${idx + 1}`)).slice(0, 120),
          content: cleanPublishText(String(item.content || '')),
          dayOffset: Math.max(1, Math.min(14, Number(item.dayOffset) || idx + 1)),
          creative: {
            kicker: String(c.kicker || params.companyContext.name).replace(/[*_`#]+/g, '').slice(0, 40),
            headline: String(c.headline || item.title || 'Sprawdź ofertę').replace(/[*_`#]+/g, '').slice(0, 60),
            subtext: String(c.subtext || 'Sprawdzone wsparcie dla Twoich potrzeb.').replace(/[*_`#]+/g, '').slice(0, 120),
            ctaText: String(c.ctaText || 'Napisz do nas').replace(/[*_`#]+/g, '').slice(0, 28),
            theme: (validThemes.has(String(c.theme).toLowerCase())
              ? String(c.theme).toLowerCase()
              : 'graphite') as SocialCreativeBrief['theme'],
            layout: (validLayouts.has(String(c.layout).toLowerCase())
              ? String(c.layout).toLowerCase()
              : 'editorial') as SocialCreativeBrief['layout'],
          },
        };
      })
      .filter((x) => x.content.length >= 20);

    if (items.length < 3) {
      return { items: buildLocalWeeklyPlan(params.companyContext), source: 'template' };
    }
    return { items, source: 'ai' };
  } catch (err) {
    console.warn('Weekly social plan fallback used:', err instanceof Error ? err.message : String(err));
    return { items: buildLocalWeeklyPlan(params.companyContext), source: 'template' };
  }
}
