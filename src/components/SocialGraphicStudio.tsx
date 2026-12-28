import { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Upload, X } from 'lucide-react';
import type { SocialPlatformId } from '../shared/types.ts';
import {
  drawSocialGraphic,
  GRAPHIC_LAYOUT_LABELS,
  GRAPHIC_PRESETS,
  GRAPHIC_THEME_LABELS,
  type GraphicLayout,
  type GraphicTheme,
} from '../utils/socialCanvas.ts';
import { Button, Field, Input, Select, Textarea } from './ui.tsx';

export { GRAPHIC_PRESETS };

interface SocialGraphicStudioProps {
  companyName: string;
  initialPlatform: SocialPlatformId;
  initialHeadline?: string;
  initialSubtext?: string;
  onSaveGraphic?: (dataUrl: string, label: string) => void;
}

export function SocialGraphicStudio({
  companyName,
  initialPlatform,
  initialHeadline = '',
  initialSubtext = '',
  onSaveGraphic,
}: SocialGraphicStudioProps) {
  const defaultPreset =
    GRAPHIC_PRESETS.find((p) => p.platform === initialPlatform) ?? GRAPHIC_PRESETS[0];

  const [presetId, setPresetId] = useState(defaultPreset.id);
  const [theme, setTheme] = useState<GraphicTheme>('graphite');
  const [layout, setLayout] = useState<GraphicLayout>('editorial');
  const [kicker, setKicker] = useState(companyName);
  const [headline, setHeadline] = useState(initialHeadline || 'Twoja nowa oferta');
  const [subtext, setSubtext] = useState(
    initialSubtext || 'Sprawdź szczegóły i skontaktuj się z nami.'
  );
  const [ctaText, setCtaText] = useState('Napisz do nas');
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const preset = GRAPHIC_PRESETS.find((p) => p.id === presetId) ?? GRAPHIC_PRESETS[0];

  useEffect(() => {
    const match = GRAPHIC_PRESETS.find((p) => p.platform === initialPlatform);
    if (match) setPresetId(match.id);
  }, [initialPlatform]);

  useEffect(() => {
    if (initialHeadline) setHeadline(initialHeadline);
  }, [initialHeadline]);

  useEffect(() => {
    if (!canvasRef.current) return;
    drawSocialGraphic(canvasRef.current, {
      preset,
      theme,
      layout,
      companyName,
      kicker,
      headline,
      subtext,
      ctaText,
      bgImage,
    });
  }, [preset, theme, layout, kicker, headline, subtext, ctaText, bgImage, companyName]);

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setBgImage(img);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `biznespilot-${preset.id}-${Date.now()}.png`;
    link.click();
  }

  function handleAttachToPost() {
    const canvas = canvasRef.current;
    if (!canvas || !onSaveGraphic) return;
    const maxPreviewW = 840;
    const scale = Math.min(1, maxPreviewW / canvas.width);
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = Math.round(canvas.width * scale);
    previewCanvas.height = Math.round(canvas.height * scale);
    const pctx = previewCanvas.getContext('2d');
    if (!pctx) return;
    pctx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
    const previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.9);
    onSaveGraphic(previewDataUrl, preset.label);
    setSavedNotice('Grafika została dołączona do nowego posta.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-5 space-y-4">
        <Field label="Format platformy">
          <Select value={presetId} onChange={(e) => setPresetId(e.target.value)}>
            {GRAPHIC_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Układ grafiki">
            <Select value={layout} onChange={(e) => setLayout(e.target.value as GraphicLayout)}>
              {(Object.keys(GRAPHIC_LAYOUT_LABELS) as GraphicLayout[]).map((key) => (
                <option key={key} value={key}>
                  {GRAPHIC_LAYOUT_LABELS[key]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Motyw kolorystyczny">
            <Select value={theme} onChange={(e) => setTheme(e.target.value as GraphicTheme)}>
              {(Object.keys(GRAPHIC_THEME_LABELS) as GraphicTheme[]).map((key) => (
                <option key={key} value={key}>
                  {GRAPHIC_THEME_LABELS[key]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Nagłówek górny (np. nazwa firmy / branża)">
          <Input value={kicker} onChange={(e) => setKicker(e.target.value)} maxLength={42} />
        </Field>

        <Field label="Główne hasło na grafice">
          <Input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={90}
            placeholder="np. Kuchnie na wymiar w 30 dni"
          />
        </Field>

        <Field label="Opis pomocniczy">
          <Textarea
            rows={2}
            value={subtext}
            onChange={(e) => setSubtext(e.target.value)}
            maxLength={160}
          />
        </Field>

        <Field label="Przycisk / CTA">
          <Input
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            maxLength={32}
            placeholder="np. Zamów darmową wycenę"
          />
        </Field>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <Button type="button" size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" />
            {bgImage ? 'Zmień zdjęcie w tle' : 'Dodaj własne zdjęcie w tle'}
          </Button>
          {bgImage && (
            <button
              type="button"
              onClick={() => setBgImage(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] text-[#646872] hover:text-[#B91C1C] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Usuń zdjęcie
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4E6EA]">
          <Button type="button" onClick={handleDownloadPng}>
            <Download className="w-4 h-4" />
            Pobierz grafikę PNG
          </Button>
          {onSaveGraphic && (
            <Button type="button" variant="secondary" onClick={handleAttachToPost}>
              <ImageIcon className="w-4 h-4" />
              Użyj w nowym poście
            </Button>
          )}
        </div>

        {savedNotice && <p className="text-[12px] text-[#15803D]">{savedNotice}</p>}
      </div>

      <div className="xl:col-span-7">
        <div className="p-4 rounded-xl bg-[#EAECEF] border border-[#D4D7DD] flex flex-col items-center justify-center min-h-[320px]">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[540px] w-auto h-auto rounded-lg shadow-sm border border-black/10"
          />
          <p className="text-[12px] text-[#4A4F5A] mt-3 tabular-nums">
            Podgląd roboczy · eksport PNG {preset.width}×{preset.height} px · {GRAPHIC_LAYOUT_LABELS[layout]} ·{' '}
            {GRAPHIC_THEME_LABELS[theme]}
          </p>
        </div>
      </div>
    </div>
  );
}
