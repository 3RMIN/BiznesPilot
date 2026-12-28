import type { SocialPlatformId } from '../shared/types.ts';

export interface GraphicPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  platform: SocialPlatformId;
}

export const GRAPHIC_PRESETS: GraphicPreset[] = [
  { id: 'ig_square', label: 'Instagram / Facebook (1080×1080)', width: 1080, height: 1080, platform: 'instagram' },
  { id: 'ig_portrait', label: 'Instagram 4:5 (1080×1350)', width: 1080, height: 1350, platform: 'instagram' },
  { id: 'fb_landscape', label: 'Facebook / LinkedIn (1200×630)', width: 1200, height: 630, platform: 'facebook' },
  { id: 'story_vertical', label: 'TikTok / Rolka / Story (1080×1920)', width: 1080, height: 1920, platform: 'tiktok' },
  { id: 'gbp_post', label: 'Wizytówka Google (1200×900)', width: 1200, height: 900, platform: 'google_business' },
  { id: 'pin_tall', label: 'Pinterest (1000×1500)', width: 1000, height: 1500, platform: 'pinterest' },
  { id: 'yt_thumb', label: 'Miniatura YouTube (1280×720)', width: 1280, height: 720, platform: 'youtube' },
];

export type GraphicTheme = 'graphite' | 'white' | 'crimson' | 'navy' | 'emerald' | 'sand';
export type GraphicLayout = 'editorial' | 'split' | 'poster';

export const GRAPHIC_THEME_LABELS: Record<GraphicTheme, string> = {
  graphite: 'Grafit',
  white: 'Biel',
  crimson: 'Czerwień',
  navy: 'Granat',
  emerald: 'Szmaragd',
  sand: 'Piasek',
};

export const GRAPHIC_LAYOUT_LABELS: Record<GraphicLayout, string> = {
  editorial: 'Redakcyjny',
  split: 'Panel boczny',
  poster: 'Plakat',
};

export const THEME_CONFIG: Record<
  GraphicTheme,
  { bg: string; bg2: string; text: string; muted: string; accent: string; badgeText: string; isLight: boolean }
> = {
  graphite: {
    bg: '#17181C',
    bg2: '#2B2F3A',
    text: '#FFFFFF',
    muted: '#C5C8CE',
    accent: '#C82828',
    badgeText: '#FFFFFF',
    isLight: false,
  },
  white: {
    bg: '#FFFFFF',
    bg2: '#EEF0F3',
    text: '#17181C',
    muted: '#4A4F5A',
    accent: '#C82828',
    badgeText: '#FFFFFF',
    isLight: true,
  },
  crimson: {
    bg: '#881313',
    bg2: '#17181C',
    text: '#FFFFFF',
    muted: '#F3D4D4',
    accent: '#FFFFFF',
    badgeText: '#17181C',
    isLight: false,
  },
  navy: {
    bg: '#0F172A',
    bg2: '#1E3A5F',
    text: '#FFFFFF',
    muted: '#CBD5E1',
    accent: '#F59E0B',
    badgeText: '#0F172A',
    isLight: false,
  },
  emerald: {
    bg: '#062C22',
    bg2: '#0F513D',
    text: '#FFFFFF',
    muted: '#C8E6DB',
    accent: '#34D399',
    badgeText: '#062C22',
    isLight: false,
  },
  sand: {
    bg: '#F7F3EC',
    bg2: '#E9E0D1',
    text: '#1C1917',
    muted: '#57534E',
    accent: '#B45309',
    badgeText: '#FFFFFF',
    isLight: true,
  },
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export interface DrawGraphicOptions {
  preset: GraphicPreset;
  theme: GraphicTheme;
  layout: GraphicLayout;
  companyName: string;
  kicker: string;
  headline: string;
  subtext: string;
  ctaText: string;
  bgImage?: HTMLImageElement | null;
}

export function drawSocialGraphic(
  canvas: HTMLCanvasElement,
  opts: DrawGraphicOptions
): void {
  const { preset, theme, layout, companyName, kicker, headline, subtext, ctaText, bgImage } = opts;
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = THEME_CONFIG[theme];
  const w = preset.width;
  const h = preset.height;
  const pad = Math.round(Math.min(w, h) * 0.08);
  const darkBg = !palette.isLight || Boolean(bgImage);

  // Rich directional gradient background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, palette.bg);
  grad.addColorStop(1, palette.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (bgImage) {
    const imgRatio = bgImage.width / bgImage.height;
    const canvasRatio = w / h;
    let drawW = w;
    let drawH = h;
    let offsetX = 0;
    let offsetY = 0;
    if (imgRatio > canvasRatio) {
      drawW = h * imgRatio;
      offsetX = -(drawW - w) / 2;
    } else {
      drawH = w / imgRatio;
      offsetY = -(drawH - h) / 2;
    }
    ctx.drawImage(bgImage, offsetX, offsetY, drawW, drawH);

    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, palette.isLight ? 'rgba(255,255,255,0.68)' : 'rgba(12,14,18,0.52)');
    scrim.addColorStop(1, palette.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(12,14,18,0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Decorative modern vector shapes tailored to layout
    if (layout === 'editorial') {
      const glow = ctx.createRadialGradient(w * 0.85, h * 0.15, 0, w * 0.85, h * 0.15, Math.max(w, h) * 0.55);
      glow.addColorStop(0, palette.isLight ? 'rgba(200,40,40,0.08)' : 'rgba(255,255,255,0.09)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = palette.isLight ? 'rgba(23,24,28,0.07)' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, pad * 1.45);
      ctx.lineTo(w - pad, pad * 1.45);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w - pad * 1.9, 0);
      ctx.lineTo(w - pad * 1.9, h);
      ctx.stroke();
    } else if (layout === 'split') {
      // Bold left accent panel + subtle geometric dot grid
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, Math.round(w * 0.032), h);

      ctx.fillStyle = palette.isLight ? 'rgba(23,24,28,0.09)' : 'rgba(255,255,255,0.12)';
      const step = Math.round(Math.min(w, h) * 0.055);
      for (let x = w - step * 4; x < w - pad * 0.4; x += step) {
        for (let y = pad; y < h * 0.5; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2, Math.round(step * 0.075)), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Poster: refined outer frame + soft diagonal band
      ctx.strokeStyle = palette.isLight ? 'rgba(23,24,28,0.14)' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 3;
      ctx.strokeRect(pad * 0.55, pad * 0.55, w - pad * 1.1, h - pad * 1.1);

      ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.65);
      ctx.lineTo(w, h * 0.42);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    }
  }

  const textPrimary = bgImage && !palette.isLight ? '#FFFFFF' : palette.text;
  const textMuted = bgImage && !palette.isLight ? '#E4E6EA' : palette.muted;
  const isCentered = layout === 'poster';
  const alignX = isCentered ? w / 2 : pad;
  const maxTextW = w - pad * 2.2;

  ctx.textAlign = isCentered ? 'center' : 'left';

  // Top accent bar
  if (layout === 'editorial') {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(pad, pad, Math.round(w * 0.09), 8);
  } else if (layout === 'poster') {
    ctx.fillStyle = palette.accent;
    const barW = Math.round(w * 0.12);
    ctx.fillRect((w - barW) / 2, pad * 1.25, barW, 8);
  }

  // Kicker
  const kickerSize = Math.round(Math.min(w, h) * 0.03);
  ctx.font = `600 ${kickerSize}px "Manrope", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = darkBg && bgImage ? '#FFFFFF' : textMuted;
  ctx.fillText(
    (kicker || companyName).toUpperCase().slice(0, 42),
    alignX,
    layout === 'poster' ? pad * 1.25 + kickerSize + 30 : pad + kickerSize + 28
  );

  // Main headline
  const headlineSize = Math.round(Math.min(w, h) * (layout === 'poster' ? 0.078 : 0.072));
  ctx.font = `700 ${headlineSize}px "Manrope", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = textPrimary;
  const headlineLines = wrapText(ctx, headline, maxTextW, 4);
  const headlineLineHeight = Math.round(headlineSize * 1.14);
  const contentStartY = Math.round(h * (h > w ? 0.35 : 0.34));

  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, alignX, contentStartY + idx * headlineLineHeight);
  });

  // Subtext
  const subSize = Math.round(Math.min(w, h) * 0.033);
  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = textMuted;
  const subLines = wrapText(ctx, subtext, isCentered ? maxTextW * 0.88 : maxTextW, 4);
  const subStartY = contentStartY + headlineLines.length * headlineLineHeight + Math.round(subSize * 1.25);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, alignX, subStartY + idx * Math.round(subSize * 1.42));
  });

  // Bottom CTA badge
  if (ctaText.trim()) {
    const ctaSize = Math.round(Math.min(w, h) * 0.03);
    ctx.font = `600 ${ctaSize}px "Manrope", "Plus Jakarta Sans", sans-serif`;
    const textW = ctx.measureText(ctaText.trim()).width;
    const btnW = Math.min(maxTextW, textW + pad * 0.95);
    const btnH = Math.round(ctaSize * 2.25);
    const btnX = isCentered ? (w - btnW) / 2 : pad;
    const btnY = h - pad - btnH - (layout === 'poster' ? pad * 0.25 : 0);

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 10);
    ctx.fill();

    ctx.fillStyle = palette.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ctaText.trim(), btnX + btnW / 2, btnY + btnH / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  // Brand signature (editorial & split)
  if (!isCentered) {
    const footerSize = Math.round(Math.min(w, h) * 0.022);
    ctx.font = `500 ${footerSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(companyName, w - pad, h - pad - Math.round(footerSize * 0.4));
  }
  ctx.textAlign = 'left';
}

export function renderGraphicDataUrl(opts: DrawGraphicOptions, maxPreviewWidth = 840): string {
  const offscreen = document.createElement('canvas');
  drawSocialGraphic(offscreen, opts);

  if (offscreen.width <= maxPreviewWidth) {
    return offscreen.toDataURL('image/jpeg', 0.9);
  }
  const scale = maxPreviewWidth / offscreen.width;
  const scaled = document.createElement('canvas');
  scaled.width = maxPreviewWidth;
  scaled.height = Math.round(offscreen.height * scale);
  const sctx = scaled.getContext('2d');
  if (!sctx) return offscreen.toDataURL('image/jpeg', 0.9);
  sctx.drawImage(offscreen, 0, 0, scaled.width, scaled.height);
  return scaled.toDataURL('image/jpeg', 0.9);
}
