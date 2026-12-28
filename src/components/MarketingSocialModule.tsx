import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { SOCIAL_PLATFORMS } from '../shared/catalogs.ts';
import type {
  AgentId,
  ApprovalCategory,
  CompanyProfile,
  CompanyWorkspaceData,
  MarketingCampaign,
  SocialPlatformId,
  SocialPost,
} from '../shared/types.ts';
import {
  fetchIntegrationsStatus,
  fetchOAuthConnections,
  generateAiContent,
  generateSocialCreativeBrief,
  generateWeeklySocialPlan,
  publishViaGoogleApi,
  publishViaMetaApi,
  publishViaTikTokApi,
  testMetaConnection,
  type IntegrationsStatusResponse,
  type OAuthConnectionsResponse,
} from '../utils/api.ts';
import {
  GRAPHIC_LAYOUT_LABELS,
  GRAPHIC_PRESETS,
  GRAPHIC_THEME_LABELS,
  renderGraphicDataUrl,
} from '../utils/socialCanvas.ts';
import { createId, formatDate, formatPln, getCompanyContext } from '../utils/storage.ts';
import { SocialGraphicStudio } from './SocialGraphicStudio.tsx';
import { SocialOAuthPanel } from './SocialOAuthPanel.tsx';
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

interface MarketingSocialModuleProps {
  mode: 'marketing' | 'social';
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onAddCampaign: (campaign: MarketingCampaign) => void;
  onUpdateCampaignStatus: (campaignId: string, status: MarketingCampaign['status']) => void;
  onDeleteCampaign: (campaignId: string) => void;
  onAddSocialPost: (post: SocialPost) => void;
  onUpdateSocialPostStatus: (postId: string, status: SocialPost['status']) => void;
  onDeleteSocialPost: (postId: string) => void;
  onSendToApproval: (
    agentId: AgentId,
    category: ApprovalCategory,
    title: string,
    summary: string,
    exactPayload: string
  ) => void;
  onIncrementAiUsage: () => void;
}

const PLATFORM_DASHBOARD_URLS: Record<SocialPlatformId, string> = {
  facebook: 'https://business.facebook.com/latest/composer',
  instagram: 'https://business.facebook.com/latest/composer',
  google_business: 'https://business.google.com/',
  tiktok: 'https://www.tiktok.com/tiktokstudio/upload',
  linkedin: 'https://www.linkedin.com/feed/',
  youtube: 'https://studio.youtube.com/',
  pinterest: 'https://www.pinterest.com/business/hub/',
};

const POST_STATUS_LABELS: Record<SocialPost['status'], string> = {
  szkic: 'Szkic',
  czeka_na_zgode: 'Czeka na zgodę',
  zatwierdzony: 'Zatwierdzony',
  opublikowany_recznie: 'Opublikowany ręcznie',
  opublikowany_api: 'Opublikowany przez API',
};

type PostStyleId = 'aida' | 'pas' | 'poradnik' | 'storytelling' | 'realizacja' | 'promocja';
type PostLengthId = 'krotki' | 'sredni' | 'dlugi';

const POST_STYLE_OPTIONS: { id: PostStyleId; label: string }[] = [
  { id: 'aida', label: 'Sprzedażowy (AIDA)' },
  { id: 'pas', label: 'Problem → Rozwiązanie' },
  { id: 'poradnik', label: 'Poradnikowy / Wskazówki' },
  { id: 'storytelling', label: 'Storytelling / Historia' },
  { id: 'realizacja', label: 'Realizacja / Kulisy pracy' },
  { id: 'promocja', label: 'Oferta / Promocja' },
];

const POST_LENGTH_OPTIONS: { id: PostLengthId; label: string }[] = [
  { id: 'krotki', label: 'Krótki' },
  { id: 'sredni', label: 'Średni' },
  { id: 'dlugi', label: 'Rozbudowany' },
];

type SocialTab = 'queue' | 'studio' | 'integrations';

export function MarketingSocialModule({
  mode,
  company,
  workspace,
  globalEmergencyStop,
  onAddCampaign,
  onUpdateCampaignStatus,
  onDeleteCampaign,
  onAddSocialPost,
  onUpdateSocialPostStatus,
  onDeleteSocialPost,
  onSendToApproval,
  onIncrementAiUsage,
}: MarketingSocialModuleProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Campaign state
  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState<MarketingCampaign['channel']>('Google Ads');
  const [campBudget, setCampBudget] = useState('');
  const [campObjective, setCampObjective] = useState('');
  const [campCopy, setCampCopy] = useState('');

  // Social workflow state
  const [socialTab, setSocialTab] = useState<SocialTab>('queue');
  const [postPlatform, setPostPlatform] = useState<SocialPlatformId>('facebook');
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postMediaNote, setPostMediaNote] = useState('');
  const [postDate, setPostDate] = useState('');
  const [postGraphicUrl, setPostGraphicUrl] = useState('');
  const [postGraphicLabel, setPostGraphicLabel] = useState('');
  const [postStyle, setPostStyle] = useState<PostStyleId>('aida');
  const [postLength, setPostLength] = useState<PostLengthId>('sredni');
  const [graphicLoading, setGraphicLoading] = useState(false);
  const [graphicError, setGraphicError] = useState('');

  // Live API integration status & feedback
  const [integrationsStatus, setIntegrationsStatus] = useState<IntegrationsStatusResponse | null>(
    null
  );
  const [oauthData, setOauthData] = useState<OAuthConnectionsResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  // API Publish dialog
  const [publishPost, setPublishPost] = useState<SocialPost | null>(null);
  const [publishImageUrl, setPublishImageUrl] = useState('');
  const [publishCtaUrl, setPublishCtaUrl] = useState('');
  const [attachStudioGraphic, setAttachStudioGraphic] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [testingPlatform, setTestingPlatform] = useState<'facebook' | 'instagram' | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<'facebook' | 'instagram', { ok: boolean; text: string }>>
  >({});

  async function handleTestMeta(platform: 'facebook' | 'instagram') {
    setTestingPlatform(platform);
    setTestResults((prev) => ({ ...prev, [platform]: undefined }));
    try {
      const res = await testMetaConnection(platform);
      setTestResults((prev) => ({
        ...prev,
        [platform]: { ok: true, text: `Połączenie działa: ${res.accountLabel}` },
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [platform]: {
          ok: false,
          text: err instanceof Error ? err.message : 'Test połączenia nie powiódł się.',
        },
      }));
    } finally {
      setTestingPlatform(null);
    }
  }

  async function loadIntegrationsStatus(nextOAuth?: OAuthConnectionsResponse) {
    setStatusLoading(true);
    setStatusError('');
    try {
      const [statusData, oauthResp] = await Promise.all([
        fetchIntegrationsStatus(),
        nextOAuth ? Promise.resolve(nextOAuth) : fetchOAuthConnections().catch(() => null),
      ]);
      setIntegrationsStatus(statusData);
      if (oauthResp) setOauthData(oauthResp);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Nie udało się pobrać statusu integracji.'
      );
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleGenerateWeeklyPlan() {
    if (company.emergencyStop || globalEmergencyStop) {
      setActionFeedback({ type: 'error', text: 'Zatrzymanie awaryjne AI jest aktywne.' });
      return;
    }
    setPlanLoading(true);
    setActionFeedback(null);
    try {
      const { items, source } = await generateWeeklySocialPlan(
        getCompanyContext(company, workspace)
      );
      const now = Date.now();
      for (const item of items) {
        const preset =
          GRAPHIC_PRESETS.find((p) => p.platform === item.platform) ?? GRAPHIC_PRESETS[0];
        const graphicUrl = renderGraphicDataUrl(
          {
            preset,
            theme: item.creative.theme,
            layout: item.creative.layout,
            companyName: company.name,
            kicker: item.creative.kicker,
            headline: item.creative.headline,
            subtext: item.creative.subtext,
            ctaText: item.creative.ctaText,
          },
          840
        );
        const scheduledIso = new Date(now + item.dayOffset * 86_400_000)
          .toISOString()
          .slice(0, 10);
        const graphicLabel = `${preset.label} · ${GRAPHIC_LAYOUT_LABELS[item.creative.layout]} · ${GRAPHIC_THEME_LABELS[item.creative.theme]}`;
        onAddSocialPost({
          id: createId('post'),
          companyId: company.id,
          platform: item.platform,
          title: item.title,
          content: item.content,
          mediaNote: `Grafika wygenerowana automatycznie (${graphicLabel})`,
          scheduledDate: scheduledIso,
          status: 'szkic',
          graphicPreviewUrl: graphicUrl,
          graphicFormatLabel: graphicLabel,
          createdAt: new Date().toISOString(),
        });
      }
      onIncrementAiUsage();
      setSocialTab('queue');
      setActionFeedback({
        type: 'ok',
        text: `Gotowe! Dodano ${items.length} zróżnicowanych postów z dopasowanymi grafikami na najbliższy tydzień${source === 'template' ? ' (w trybie bezpłatnego szablonu branżowego).' : '.'}`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Nie udało się wygenerować planu postów.',
      });
    } finally {
      setPlanLoading(false);
    }
  }

  useEffect(() => {
    if (mode === 'social') {
      void loadIntegrationsStatus();
    }
  }, [mode]);

  async function runGenerator() {
    if (company.emergencyStop || globalEmergencyStop) {
      setAiError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      if (mode === 'marketing') {
        const res = await generateAiContent({
          agentId: 'marketing',
          taskType: 'marketing_copy',
          brief: `Przygotuj tekst kampanii: "${campName || 'Nowa kampania'}" w kanale ${campChannel}. Cel: ${campObjective || 'pozyskanie zapytań od klientów'}. Budżet: ${campBudget ? `${campBudget} zł` : 'do ustalenia'}.`,
          companyContext: getCompanyContext(company, workspace),
        });
        setCampCopy(res.text);
      } else {
        const platform = SOCIAL_PLATFORMS.find((p) => p.id === postPlatform);
        const res = await generateAiContent({
          agentId: postPlatform === 'google_business' ? 'google' : 'social',
          taskType: postPlatform === 'google_business' ? 'google_response' : 'social_post',
          brief: `Przygotuj publikację na platformę ${platform?.name ?? postPlatform} (format: ${platform?.recommendedFormat}). Temat: ${postTitle || 'Prezentacja oferty firmy'}. Uwagi do materiału: ${postMediaNote || 'brak'}.`,
          postStyle: postPlatform === 'google_business' ? undefined : postStyle,
          postLength: postPlatform === 'google_business' ? undefined : postLength,
          companyContext: getCompanyContext(company, workspace),
        });
        setPostContent(res.text);
      }
      onIncrementAiUsage();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Błąd generowania treści AI.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleGenerateGraphicForPost() {
    if (company.emergencyStop || globalEmergencyStop) {
      setGraphicError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    const sourceText = postContent.trim() || postTitle.trim();
    if (!sourceText) {
      setGraphicError('Wpisz najpierw temat lub treść posta, aby dopasować grafikę.');
      return;
    }
    setGraphicError('');
    setGraphicLoading(true);
    try {
      const brief = await generateSocialCreativeBrief({
        title: postTitle.trim() || 'Nowa publikacja',
        content: sourceText,
        platform: postPlatform,
        companyContext: getCompanyContext(company, workspace),
      });
      const preset =
        GRAPHIC_PRESETS.find((p) => p.platform === postPlatform) ?? GRAPHIC_PRESETS[0];
      const dataUrl = renderGraphicDataUrl(
        {
          preset,
          theme: brief.theme,
          layout: brief.layout,
          companyName: company.name,
          kicker: brief.kicker,
          headline: brief.headline,
          subtext: brief.subtext,
          ctaText: brief.ctaText,
        },
        840
      );
      const label = `${preset.label} · ${GRAPHIC_LAYOUT_LABELS[brief.layout]} · ${GRAPHIC_THEME_LABELS[brief.theme]}`;
      setPostGraphicUrl(dataUrl);
      setPostGraphicLabel(label);
      if (!postMediaNote.trim()) {
        setPostMediaNote(`Grafika dopasowana przez AI (${label})`);
      }
      onIncrementAiUsage();
    } catch (err) {
      setGraphicError(
        err instanceof Error ? err.message : 'Nie udało się wygenerować grafiki pod post.'
      );
    } finally {
      setGraphicLoading(false);
    }
  }

  function submitCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!campName.trim()) return;
    onAddCampaign({
      id: createId('cmpg'),
      companyId: company.id,
      name: campName.trim(),
      channel: campChannel,
      budgetPln: Number(campBudget.replace(',', '.')) || 0,
      spentPln: 0,
      leadsCount: 0,
      status: 'szkic',
      objective: campObjective.trim(),
      copyDraft: campCopy.trim(),
      startDate: new Date().toISOString(),
      endDate: '',
      createdAt: new Date().toISOString(),
    });
    setCampName('');
    setCampBudget('');
    setCampObjective('');
    setCampCopy('');
    setModalOpen(false);
  }

  function submitSocialPost(e: React.FormEvent) {
    e.preventDefault();
    if (!postTitle.trim() || !postContent.trim()) return;
    onAddSocialPost({
      id: createId('post'),
      companyId: company.id,
      platform: postPlatform,
      title: postTitle.trim(),
      content: postContent.trim(),
      mediaNote: postMediaNote.trim(),
      scheduledDate: postDate,
      status: 'szkic',
      graphicPreviewUrl: postGraphicUrl || undefined,
      graphicFormatLabel: postGraphicLabel || undefined,
      createdAt: new Date().toISOString(),
    });
    setPostTitle('');
    setPostContent('');
    setPostMediaNote('');
    setPostDate('');
    setPostGraphicUrl('');
    setPostGraphicLabel('');
    setModalOpen(false);
    setSocialTab('queue');
    setActionFeedback({ type: 'ok', text: 'Dodano nową publikację do kolejki.' });
  }

  function handleSaveGraphicFromStudio(dataUrl: string, label: string) {
    setPostGraphicUrl(dataUrl);
    setPostGraphicLabel(label);
    if (!postMediaNote) {
      setPostMediaNote(`Grafika przygotowana w kreatorze (${label})`);
    }
    setModalOpen(true);
  }

  async function handleCopyText(post: SocialPost) {
    try {
      await navigator.clipboard.writeText(post.content);
      setCopiedId(post.id);
      setActionFeedback({
        type: 'ok',
        text: `Skopiowano treść posta „${post.title}” do schowka.`,
      });
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Przeglądarka zablokowała automatyczne kopiowanie — zaznacz tekst ręcznie.',
      });
    }
  }

  function downloadDataUrl(dataUrl: string, title: string) {
    const safeName = title
      .toLowerCase()
      .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${safeName || 'grafika-post'}.jpg`;
    link.click();
  }

  async function handleConfirmApiPublish(e: React.FormEvent) {
    e.preventDefault();
    if (!publishPost) return;
    setPublishError('');
    setPublishing(true);

    try {
      if (publishPost.platform === 'facebook' || publishPost.platform === 'instagram') {
        const res = await publishViaMetaApi({
          platform: publishPost.platform,
          message: publishPost.content,
          imageUrl: publishImageUrl.trim() || undefined,
          imageDataUrl:
            attachStudioGraphic && publishPost.graphicPreviewUrl && !publishImageUrl.trim()
              ? publishPost.graphicPreviewUrl
              : undefined,
        });
        onUpdateSocialPostStatus(publishPost.id, 'opublikowany_api');
        setActionFeedback({
          type: 'ok',
          text: `Opublikowano przez API na ${publishPost.platform === 'facebook' ? 'Facebooku' : 'Instagramie'}${res.externalId ? ` (ID: ${res.externalId})` : ''}.`,
        });
        setPublishPost(null);
        setPublishImageUrl('');
        setPublishCtaUrl('');
      } else if (publishPost.platform === 'tiktok') {
        const res = await publishViaTikTokApi({
          title: publishPost.title,
          caption: publishPost.content,
          imageUrl: publishImageUrl.trim() || undefined,
          imageDataUrl:
            attachStudioGraphic && publishPost.graphicPreviewUrl && !publishImageUrl.trim()
              ? publishPost.graphicPreviewUrl
              : undefined,
        });
        onUpdateSocialPostStatus(publishPost.id, 'opublikowany_api');
        setActionFeedback({
          type: 'ok',
          text: `Wysłano publikację do TikToka${res.externalId ? ` (ID: ${res.externalId})` : ''}.`,
        });
        setPublishPost(null);
        setPublishImageUrl('');
        setPublishCtaUrl('');
      } else if (publishPost.platform === 'google_business') {
        const res = await publishViaGoogleApi({
          summary: publishPost.content,
          ctaUrl: publishCtaUrl.trim() || undefined,
          mediaUrl: publishImageUrl.trim() || undefined,
        });
        onUpdateSocialPostStatus(publishPost.id, 'opublikowany_api');
        setActionFeedback({
          type: 'ok',
          text: `Opublikowano aktualność w Google Business Profile${res.externalId ? ` (${res.externalId})` : ''}.`,
        });
        setPublishPost(null);
        setPublishImageUrl('');
        setPublishCtaUrl('');
      }
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Nie udało się wysłać publikacji.');
    } finally {
      setPublishing(false);
    }
  }

  if (mode === 'marketing') {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Marketing"
          description="Planowanie strategii, kampanii reklamowych i tekstów sprzedażowych z AI. Uruchamianie kampanii i budżetów wymaga zatwierdzenia."
          actions={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Nowa kampania
            </Button>
          }
        />

        {workspace.campaigns.length === 0 ? (
          <EmptyState
            title="Brak kampanii marketingowych"
            description="Zaplanuj pierwszą kampanię i wygeneruj propozycję treści z Agentem Marketingu."
            action={<Button onClick={() => setModalOpen(true)}>Utwórz pierwszą kampanię</Button>}
          />
        ) : (
          <Card className="divide-y divide-[#E4E6EA]">
            {workspace.campaigns.map((c) => (
              <div
                key={c.id}
                className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <p className="text-[15px] font-semibold text-[#17181C]">{c.name}</p>
                  <MetaRow
                    items={[
                      c.channel,
                      `Budżet: ${formatPln(c.budgetPln)}`,
                      `Wydano: ${formatPln(c.spentPln)}`,
                      `Leady: ${c.leadsCount}`,
                      `Status: ${c.status}`,
                    ]}
                  />
                  {c.copyDraft && (
                    <p className="text-[13px] text-[#4A4F5A] whitespace-pre-wrap pt-2 max-w-2xl">
                      {c.copyDraft.slice(0, 320)}
                      {c.copyDraft.length > 320 ? '…' : ''}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Select
                    value={c.status}
                    onChange={(e) =>
                      onUpdateCampaignStatus(c.id, e.target.value as MarketingCampaign['status'])
                    }
                    className="py-1.5 text-[12px] w-36"
                  >
                    <option value="szkic">Szkic</option>
                    <option value="czeka_na_zgode">Czeka na zgodę</option>
                    <option value="aktywna">Aktywna</option>
                    <option value="zatrzymana">Zatrzymana</option>
                    <option value="zakonczona">Zakończona</option>
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onSendToApproval(
                        'marketing',
                        'kampania_reklamowa',
                        `Uruchomienie kampanii: ${c.name}`,
                        `Kanał: ${c.channel} · Planowany budżet: ${formatPln(c.budgetPln)}`,
                        `Kampania: ${c.name}\nKanał: ${c.channel}\nBudżet: ${c.budgetPln.toFixed(2)} zł\nCel: ${c.objective}\n\n${c.copyDraft}`
                      )
                    }
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Zgoda
                  </Button>
                  <button
                    type="button"
                    onClick={() => onDeleteCampaign(c.id)}
                    aria-label="Usuń kampanię"
                    className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </Card>
        )}

        <Modal
          open={modalOpen}
          title="Nowa kampania marketingowa"
          onClose={() => setModalOpen(false)}
          wide
        >
          <form onSubmit={submitCampaign} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Nazwa kampanii *">
                <Input required value={campName} onChange={(e) => setCampName(e.target.value)} />
              </Field>
              <Field label="Kanał">
                <Select
                  value={campChannel}
                  onChange={(e) => setCampChannel(e.target.value as MarketingCampaign['channel'])}
                >
                  <option value="Google Ads">Google Ads</option>
                  <option value="Meta Ads">Meta Ads</option>
                  <option value="E-mail">E-mail</option>
                  <option value="SEO lokalne">SEO lokalne</option>
                  <option value="Treści">Treści / Content</option>
                  <option value="Inne">Inne</option>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Planowany budżet (zł)">
                <Input
                  value={campBudget}
                  onChange={(e) => setCampBudget(e.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label="Cel kampanii">
                <Input
                  value={campObjective}
                  onChange={(e) => setCampObjective(e.target.value)}
                  placeholder="np. Zapytania o wycenę"
                />
              </Field>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#17181C]">Treść kampanii</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={runGenerator}
                disabled={aiLoading}
              >
                <Wand2 className="w-3.5 h-3.5" />
                {aiLoading ? 'Generowanie…' : 'Wygeneruj z AI'}
              </Button>
            </div>
            {aiError && <p className="text-[12px] text-[#B91C1C]">{aiError}</p>}
            <Textarea rows={6} value={campCopy} onChange={(e) => setCampCopy(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Anuluj
              </Button>
              <Button type="submit">Zapisz szkic kampanii</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Social Media i Google Business"
        description="Połącz własne profile (Facebook, Instagram, TikTok, Google), generuj gotowe plany postów z grafikami i publikuj bezpośrednio."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void handleGenerateWeeklyPlan()}
              disabled={planLoading}
            >
              <Wand2 className="w-4 h-4" />
              {planLoading ? 'Tworzenie planu…' : 'Plan 5 postów (1 klik)'}
            </Button>
            <Button variant="secondary" onClick={() => setSocialTab('studio')}>
              <ImageIcon className="w-4 h-4" />
              Kreator grafiki
            </Button>
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Nowa publikacja
            </Button>
          </div>
        }
      />

      {/* Segmented tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
        {(
          [
            { id: 'queue', label: `Kolejka publikacji (${workspace.socialPosts.length})` },
            { id: 'studio', label: 'Kreator grafiki PNG' },
            { id: 'integrations', label: 'Połączenia API' },
          ] as { id: SocialTab; label: string }[]
        ).map((tab) => {
          const active = socialTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSocialTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#17181C] shadow-xs'
                  : 'text-[#4A4F5A] hover:text-[#17181C]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {actionFeedback && (
        <div
          className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-[13px] ${
            actionFeedback.type === 'ok'
              ? 'bg-white border-[#D0D4DC] text-[#17181C]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label="Zamknij komunikat"
            className="p-0.5 text-[#646872] hover:text-[#17181C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {socialTab === 'studio' && (
        <Card className="p-5 sm:p-6">
          <SocialGraphicStudio
            companyName={company.name}
            initialPlatform={postPlatform}
            initialHeadline={postTitle}
            onSaveGraphic={handleSaveGraphicFromStudio}
          />
        </Card>
      )}

      {socialTab === 'integrations' && (
        <Card className="p-5 sm:p-6 space-y-6">
          <SocialOAuthPanel
            data={oauthData}
            onRefresh={(next) => void loadIntegrationsStatus(next)}
          />

          <div className="border-t border-[#E4E6EA] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#17181C]">
                Status wszystkich kanałów API
              </h2>
              <p className="text-[13px] text-[#646872] mt-0.5">
                Tokeny klientów i klucze aplikacji przechowywane są wyłącznie po stronie serwera.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadIntegrationsStatus()}
              disabled={statusLoading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
              Sprawdź ponownie
            </Button>
          </div>

          {statusError && <p className="text-[13px] text-[#B91C1C]">{statusError}</p>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SOCIAL_PLATFORMS.map((p) => {
              const serverState = integrationsStatus?.social[p.id];
              const stateLabel = serverState?.configured
                ? 'Połączono (API aktywne)'
                : serverState?.apiReady
                  ? 'Endpoint gotowy — brak tokenu'
                  : 'Wymaga weryfikacji aplikacji';

              return (
                <div
                  key={p.id}
                  className="p-4 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#17181C]">{p.name}</p>
                      <span
                        className={`text-[12px] font-medium ${
                          serverState?.configured
                            ? 'text-[#15803D]'
                            : serverState?.apiReady
                              ? 'text-[#B91C1C]'
                              : 'text-[#646872]'
                        }`}
                      >
                        {stateLabel}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#4A4F5A]">
                      {serverState?.note ?? p.integrationNote}
                    </p>
                    {serverState && !serverState.configured && serverState.missingVars.length > 0 && (
                      <p className="text-[11px] text-[#646872] font-mono pt-1 break-all">
                        Wymagane zmienne: {serverState.missingVars.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E6EA]">
                    <span className="text-[11px] text-[#646872]">{p.recommendedFormat}</span>
                    <div className="flex items-center gap-3">
                      {(p.id === 'facebook' || p.id === 'instagram') && (
                        <button
                          type="button"
                          disabled={testingPlatform === p.id}
                          onClick={() => void handleTestMeta(p.id as 'facebook' | 'instagram')}
                          className="text-[12px] font-medium text-[#B91C1C] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {testingPlatform === p.id ? 'Testowanie…' : 'Testuj połączenie'}
                        </button>
                      )}
                      <a
                        href={PLATFORM_DASHBOARD_URLS[p.id]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#17181C] hover:text-[#B91C1C]"
                      >
                        Otwórz panel
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  {(p.id === 'facebook' || p.id === 'instagram') && testResults[p.id] && (
                    <p
                      className={`text-[12px] ${
                        testResults[p.id]!.ok ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {testResults[p.id]!.text}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-lg border border-[#E4E6EA] bg-white space-y-2 text-[13px] text-[#4A4F5A]">
            <p className="font-semibold text-[#17181C]">
              Konto domyślne serwera a własny fanpage każdego klienta
            </p>
            <p>
              Obecnie zmienne w <strong>Settings → Secrets</strong> (<code>META_PAGE_ID</code>,{' '}
              <code>META_IG_USER_ID</code>, <code>META_PAGE_ACCESS_TOKEN</code>) łączą Twoje
              <strong> konto domyślne/testowe</strong> (BiznesPilot AI). W docelowym modelu SaaS
              każda firma klienta będzie podpinać <strong>swój własny fanpage i Instagrama</strong>{' '}
              przyciskiem <strong>„Połącz Facebook / Instagram”</strong> (Meta OAuth 2.0 po przejściu
              weryfikacji aplikacji Meta App Review), a token każdej firmy zapisywany jest osobno w
              bazie danych po stronie serwera.
            </p>
            <p className="text-[12px] text-[#646872] pt-0.5">
              Przy wysyłce przez API serwer automatycznie usuwa resztki formatowania typu{' '}
              <code>**</code>, <code>***</code>, <code>---</code> oraz notatki robocze AI.
            </p>
          </div>
        </Card>
      )}

      {socialTab === 'queue' && (
        <>
          {workspace.socialPosts.length === 0 ? (
            <EmptyState
              title="Kolejka publikacji jest pusta"
              description="Zaplanuj wpisy na Facebooka, Instagrama, Google Business Profile lub inne kanały. Możesz najpierw zaprojektować bezpłatną grafikę PNG i wygenerować treść przez AI."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => void handleGenerateWeeklyPlan()}
                    disabled={planLoading}
                  >
                    <Wand2 className="w-4 h-4" />
                    {planLoading ? 'Tworzenie…' : 'Wygeneruj plan 5 postów'}
                  </Button>
                  <Button variant="secondary" onClick={() => setSocialTab('studio')}>
                    <ImageIcon className="w-4 h-4" />
                    Zaprojektuj grafikę PNG
                  </Button>
                  <Button onClick={() => setModalOpen(true)}>Zaplanuj pierwszy post</Button>
                </div>
              }
            />
          ) : (
            <Card className="divide-y divide-[#E4E6EA]">
              {workspace.socialPosts.map((post) => {
                const platform = SOCIAL_PLATFORMS.find((p) => p.id === post.platform);
                const apiSupported =
                  post.platform === 'facebook' ||
                  post.platform === 'instagram' ||
                  post.platform === 'tiktok' ||
                  post.platform === 'google_business';
                const serverConfigured = Boolean(
                  integrationsStatus?.social[post.platform]?.configured
                );

                return (
                  <div
                    key={post.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5"
                  >
                    <div className="flex flex-col sm:flex-row gap-4 min-w-0 flex-1">
                      {post.graphicPreviewUrl && (
                        <div className="shrink-0 w-full sm:w-32 space-y-1.5">
                          <img
                            src={post.graphicPreviewUrl}
                            alt={`Grafika: ${post.title}`}
                            className="w-full sm:w-32 h-32 object-cover rounded-lg border border-[#E4E6EA] bg-[#F6F7F8]"
                          />
                          <button
                            type="button"
                            onClick={() => downloadDataUrl(post.graphicPreviewUrl!, post.title)}
                            className="w-full inline-flex items-center justify-center gap-1 py-1 text-[11px] font-medium text-[#4A4F5A] hover:text-[#17181C] border border-[#E4E6EA] rounded-md cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            Pobierz
                          </button>
                        </div>
                      )}

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <p className="text-[15px] font-semibold text-[#17181C]">{post.title}</p>
                        <MetaRow
                          items={[
                            platform?.name ?? post.platform,
                            post.scheduledDate
                              ? `Termin: ${formatDate(post.scheduledDate)}`
                              : 'Bez daty',
                            POST_STATUS_LABELS[post.status],
                            ...(post.graphicFormatLabel ? [post.graphicFormatLabel] : []),
                          ]}
                        />
                        <p className="text-[13px] text-[#4A4F5A] whitespace-pre-wrap pt-2 max-w-2xl">
                          {post.content}
                        </p>
                        {post.mediaNote && (
                          <p className="text-[12px] text-[#646872]">Materiał: {post.mediaNote}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={post.status}
                          onChange={(e) =>
                            onUpdateSocialPostStatus(
                              post.id,
                              e.target.value as SocialPost['status']
                            )
                          }
                          className="py-1.5 text-[12px] w-48"
                        >
                          <option value="szkic">Szkic</option>
                          <option value="czeka_na_zgode">Czeka na zgodę</option>
                          <option value="zatwierdzony">Zatwierdzony</option>
                          <option value="opublikowany_recznie">Opublikowany ręcznie</option>
                          <option value="opublikowany_api">Opublikowany przez API</option>
                        </Select>
                        <button
                          type="button"
                          onClick={() => onDeleteSocialPost(post.id)}
                          aria-label="Usuń publikację"
                          className="p-2 rounded-lg text-[#646872] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleCopyText(post)}
                        >
                          {copiedId === post.id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Skopiowano
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Kopiuj treść
                            </>
                          )}
                        </Button>

                        <a
                          href={PLATFORM_DASHBOARD_URLS[post.platform]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[#D4D7DD] bg-white text-[#17181C] hover:bg-[#F6F7F8]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Otwórz panel
                        </a>

                        {apiSupported && (
                          <Button
                            size="sm"
                            variant={serverConfigured ? 'primary' : 'secondary'}
                            onClick={() => {
                              setPublishPost(post);
                              setPublishError('');
                              setPublishImageUrl('');
                              setPublishCtaUrl('');
                              setAttachStudioGraphic(
                                (post.platform === 'facebook' ||
                                  post.platform === 'instagram' ||
                                  post.platform === 'tiktok') &&
                                  Boolean(post.graphicPreviewUrl)
                              );
                            }}
                          >
                            <Send className="w-3.5 h-3.5" />
                            Wyślij przez API
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            onSendToApproval(
                              post.platform === 'google_business' ? 'google' : 'social',
                              'publikacja_zewnetrzna',
                              `Publikacja (${platform?.name}): ${post.title}`,
                              `Planowany termin: ${post.scheduledDate || 'do ustalenia'}.`,
                              `Platforma: ${platform?.name}\nTytuł: ${post.title}\nData: ${post.scheduledDate || 'nie ustalono'}\n\n${post.content}`
                            )
                          }
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Zgoda
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </>
      )}

      {/* New Social Post Modal */}
      <Modal
        open={modalOpen}
        title="Nowy szkic publikacji"
        onClose={() => setModalOpen(false)}
        wide
      >
        <form onSubmit={submitSocialPost} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Platforma">
              <Select
                value={postPlatform}
                onChange={(e) => setPostPlatform(e.target.value as SocialPlatformId)}
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Planowana data publikacji">
              <Input type="date" value={postDate} onChange={(e) => setPostDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Temat / tytuł posta *">
            <Input required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} />
          </Field>

          <div className="p-3.5 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-[#17181C]">
                  Grafika dopasowana do posta (bezpłatna)
                </p>
                <p className="text-[12px] text-[#646872]">
                  AI dobiera nagłówek, podtytuł, CTA, motyw i układ na podstawie treści — gotowa
                  grafika do pobrania lub wysyłki na Facebooka.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void handleGenerateGraphicForPost()}
                disabled={graphicLoading}
                className="shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {graphicLoading
                  ? 'Tworzenie…'
                  : postGraphicUrl
                    ? 'Inny projekt grafiki'
                    : 'Wygeneruj grafikę pod ten post'}
              </Button>
            </div>
            {graphicError && <p className="text-[12px] text-[#B91C1C]">{graphicError}</p>}
            {postGraphicUrl && (
              <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white border border-[#E4E6EA]">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={postGraphicUrl}
                    alt="Dołączona grafika"
                    className="w-16 h-16 object-cover rounded border border-[#E4E6EA] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#17181C] truncate">
                      Dołączono grafikę do posta
                    </p>
                    <p className="text-[12px] text-[#646872] truncate">{postGraphicLabel}</p>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(postGraphicUrl, postTitle || 'grafika-post')}
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      Pobierz grafikę
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPostGraphicUrl('');
                    setPostGraphicLabel('');
                  }}
                  aria-label="Usuń załączoną grafikę"
                  className="p-1.5 rounded text-[#646872] hover:text-[#B91C1C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <Field label="Uwagi do zdjęcia / wideo">
            <Input
              value={postMediaNote}
              onChange={(e) => setPostMediaNote(e.target.value)}
              placeholder="np. Zdjęcie realizacji przed i po"
            />
          </Field>

          {postPlatform !== 'google_business' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Styl opisu">
                <Select
                  value={postStyle}
                  onChange={(e) => setPostStyle(e.target.value as PostStyleId)}
                >
                  {POST_STYLE_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Długość">
                <Select
                  value={postLength}
                  onChange={(e) => setPostLength(e.target.value as PostLengthId)}
                >
                  {POST_LENGTH_OPTIONS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#17181C]">Treść publikacji *</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={runGenerator}
              disabled={aiLoading}
            >
              <Wand2 className="w-3.5 h-3.5" />
              {aiLoading
                ? 'Generowanie…'
                : postContent.trim()
                  ? 'Inny wariant'
                  : 'Wygeneruj z AI'}
            </Button>
          </div>
          {aiError && <p className="text-[12px] text-[#B91C1C]">{aiError}</p>}
          <Textarea
            required
            rows={6}
            value={postContent}
            onChange={(e) => setPostContent(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Anuluj
            </Button>
            <Button type="submit">Dodaj do kolejki</Button>
          </div>
        </form>
      </Modal>

      {/* Real API Publish Modal */}
      <Modal
        open={Boolean(publishPost)}
        title={
          publishPost
            ? `Publikacja przez API: ${
                SOCIAL_PLATFORMS.find((p) => p.id === publishPost.platform)?.name ??
                publishPost.platform
              }`
            : 'Publikacja przez API'
        }
        onClose={() => {
          setPublishPost(null);
          setPublishError('');
        }}
      >
        {publishPost && (
          <form onSubmit={handleConfirmApiPublish} className="space-y-4">
            <div className="p-3 rounded-lg bg-[#F6F7F8] border border-[#E4E6EA] text-[13px] text-[#4A4F5A] whitespace-pre-wrap max-h-40 overflow-y-auto">
              {publishPost.content}
            </div>

            {!integrationsStatus?.social[publishPost.platform]?.configured && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B] space-y-1">
                <p className="font-semibold">Brak tokenu po stronie serwera</p>
                <p>
                  Ten endpoint jest gotowy, ale do realnej wysyłki wymaga zmiennych:{' '}
                  <span className="font-mono">
                    {integrationsStatus?.social[publishPost.platform]?.missingVars.join(', ') ||
                      'sprawdź zakładkę Połączenia API'}
                  </span>
                  . Możesz wysłać testowo, aby potwierdzić komunikat serwera, lub użyć przycisków
                  „Kopiuj treść” i „Otwórz panel”.
                </p>
              </div>
            )}

            {(publishPost.platform === 'facebook' ||
              publishPost.platform === 'instagram' ||
              publishPost.platform === 'tiktok') &&
              publishPost.graphicPreviewUrl && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E4E6EA] bg-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachStudioGraphic}
                    onChange={(e) => setAttachStudioGraphic(e.target.checked)}
                    className="mt-0.5 accent-[#17181C]"
                  />
                  <span className="text-[12px] text-[#17181C]">
                    <strong>Wyślij załączoną grafikę z posta</strong> bezpośrednio przez API
                    {publishPost.platform === 'facebook'
                      ? ' (bezpośredni upload do Facebooka).'
                      : ' (serwer udostępni ją tymczasowo pod HTTPS — wymaga publicznego hostingu).'}
                  </span>
                </label>
              )}

            <Field
              label={
                publishPost.platform === 'instagram' || publishPost.platform === 'tiktok'
                  ? 'Publiczny adres grafiki HTTPS (opcjonalnie, jeśli nie załączasz grafiki z posta)'
                  : 'Publiczny adres grafiki HTTPS (opcjonalnie, zamiast grafiki z kreatora)'
              }
            >
              <Input
                type="url"
                required={
                  (publishPost.platform === 'instagram' || publishPost.platform === 'tiktok') &&
                  !(attachStudioGraphic && publishPost.graphicPreviewUrl)
                }
                value={publishImageUrl}
                onChange={(e) => setPublishImageUrl(e.target.value)}
                placeholder="https://twojadomena.pl/grafika.png"
              />
            </Field>

            {publishPost.platform === 'google_business' && (
              <Field label="Link przycisku CTA „Dowiedz się więcej” (opcjonalnie)">
                <Input
                  type="url"
                  value={publishCtaUrl}
                  onChange={(e) => setPublishCtaUrl(e.target.value)}
                  placeholder="https://twojadomena.pl/oferta"
                />
              </Field>
            )}

            {publishError && <p className="text-[12px] text-[#B91C1C]">{publishError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPublishPost(null);
                  setPublishError('');
                }}
              >
                Anuluj
              </Button>
              <Button type="submit" disabled={publishing}>
                <Send className="w-4 h-4" />
                {publishing ? 'Wysyłanie…' : 'Wyślij przez API'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
