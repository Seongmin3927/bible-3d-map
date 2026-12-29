import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BiblePlace } from '../types/bibleMap';
import type { RoutePoint } from '../components/map/RouteOverlayLayer';

const SLIDE_WIDTH = 1920;
const SLIDE_HEIGHT = 1080;

const MAP_ATTRIBUTION =
  'Esri · EOX · AWS Terrarium · OpenBible.info · Natural Earth · AWMC · 성경 3D 아틀라스';
const SCENE_ATTRIBUTION =
  '성경 3D 아틀라스 · 1세기 예루살렘 3D 재현 (AD 30년경 기준)';

function buildSlideFilename(prefix = 'bible-3d-slide'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.png`;
}

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function waitForFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      Promise.allSettled([
        document.fonts.ready,
        document.fonts.load('600 42px "Noto Serif KR"'),
        document.fonts.load('500 22px "Pretendard Variable"'),
      ]),
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Proceed even if external fonts are unavailable offline.
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
): { offsetX: number; offsetY: number; scale: number } {
  const sw = source.width || SLIDE_WIDTH;
  const sh = source.height || SLIDE_HEIGHT;
  const scale = Math.max(SLIDE_WIDTH / sw, SLIDE_HEIGHT / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const offsetX = (SLIDE_WIDTH - dw) / 2;
  const offsetY = (SLIDE_HEIGHT - dh) / 2;
  ctx.drawImage(source, 0, 0, sw, sh, offsetX, offsetY, dw, dh);
  return { offsetX, offsetY, scale };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    lines.push(current);
  }
  if (lines.length === maxLines && text.length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function drawCaptionAndAttribution(
  ctx: CanvasRenderingContext2D,
  options: {
    title?: string;
    subtitle?: string;
    verseRef?: string;
    verseText?: string;
    attribution: string;
  },
): void {
  const hasCaption = Boolean(options.title || options.verseText);

  if (hasCaption) {
    const grad = ctx.createLinearGradient(0, SLIDE_HEIGHT - 360, 0, SLIDE_HEIGHT);
    grad.addColorStop(0, 'rgba(12, 12, 15, 0)');
    grad.addColorStop(0.42, 'rgba(12, 12, 15, 0.72)');
    grad.addColorStop(1, 'rgba(12, 12, 15, 0.9)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, SLIDE_HEIGHT - 360, SLIDE_WIDTH, 360);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    let y = SLIDE_HEIGHT - 74;

    if (options.verseRef) {
      ctx.font = '500 22px "Pretendard Variable", "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#f0d095';
      ctx.fillText(options.verseRef, 80, y);
      y -= 36;
    }

    if (options.verseText) {
      ctx.font = '400 32px "Noto Serif KR", Georgia, serif';
      const lines = wrapTextLines(ctx, `“${options.verseText}”`, SLIDE_WIDTH - 220, 2);
      ctx.fillStyle = '#f5f5f7';
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        ctx.fillText(lines[i], 80, y);
        y -= 44;
      }
      y -= 10;
    }

    if (options.title) {
      ctx.font = '700 44px "Noto Serif KR", Georgia, serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(options.title, 80, y);

      if (options.subtitle) {
        const titleW = ctx.measureText(options.title).width;
        ctx.font = '400 22px "Pretendard Variable", "Noto Sans KR", sans-serif';
        ctx.fillStyle = 'rgba(229, 229, 234, 0.8)';
        ctx.fillText(options.subtitle, 80 + titleW + 24, y - 4);
      }
    }
  } else {
    const grad = ctx.createLinearGradient(0, SLIDE_HEIGHT - 110, 0, SLIDE_HEIGHT);
    grad.addColorStop(0, 'rgba(12, 12, 15, 0)');
    grad.addColorStop(1, 'rgba(12, 12, 15, 0.65)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, SLIDE_HEIGHT - 110, SLIDE_WIDTH, 110);
  }

  // Mandatory attribution watermark (always drawn)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.font = '500 18px "Pretendard Variable", "Noto Sans KR", sans-serif';
  ctx.fillStyle = 'rgba(245, 245, 247, 0.78)';
  ctx.fillText(options.attribution, SLIDE_WIDTH - 40, SLIDE_HEIGHT - 26);
}

export interface CaptureMapSlideOptions {
  map: MapLibreMap;
  title?: string;
  subtitle?: string;
  verseRef?: string;
  verseText?: string;
  places?: readonly BiblePlace[];
  selectedPlaceId?: string | null;
  labelMode?: 'ko' | 'ko-en' | 'hidden';
  routePoints?: readonly RoutePoint[];
  activeStepIndex?: number;
  accentColor?: string;
}

export async function captureMapSlidePng(
  options: CaptureMapSlideOptions,
): Promise<boolean> {
  const {
    map,
    title,
    subtitle,
    verseRef,
    verseText,
    places = [],
    selectedPlaceId = null,
    labelMode = 'ko',
    routePoints = [],
    activeStepIndex = -1,
    accentColor = '#e5b869',
  } = options;

  await waitForFonts();

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(false);
      }
    }, 3000);

    const drawFrame = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);

      try {
        const webglCanvas = map.getCanvas();
        const container = map.getContainer();
        const rect = container.getBoundingClientRect();
        const cssW = rect.width || webglCanvas.width;
        const cssH = rect.height || webglCanvas.height;

        const out = document.createElement('canvas');
        out.width = SLIDE_WIDTH;
        out.height = SLIDE_HEIGHT;
        const ctx = out.getContext('2d');
        if (!ctx) {
          resolve(false);
          return;
        }

        const { offsetX, offsetY, scale } = drawCoverImage(ctx, webglCanvas);
        const pxRatioX = webglCanvas.width / Math.max(1, cssW);
        const pxRatioY = webglCanvas.height / Math.max(1, cssH);

        const toSlide = (lng: number, lat: number): { x: number; y: number } => {
          const p = map.project([lng, lat]);
          return {
            x: offsetX + p.x * pxRatioX * scale,
            y: offsetY + p.y * pxRatioY * scale,
          };
        };

        // Re-render DOM PlaceMarkers onto the 16:9 canvas (respecting labelMode)
        if (labelMode !== 'hidden') {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const place of places) {
            const pt = toSlide(place.lng, place.lat);
            if (pt.x < -80 || pt.x > SLIDE_WIDTH + 80 || pt.y < -60 || pt.y > SLIDE_HEIGHT + 60) {
              continue;
            }
            const isSelected = place.id === selectedPlaceId;
            const label =
              labelMode === 'ko-en'
                ? `${place.nameKo} (${place.nameEn})`
                : place.nameKo;
            ctx.font = `${isSelected ? '700 22px' : '500 18px'} "Pretendard Variable", "Noto Sans KR", sans-serif`;
            const textW = ctx.measureText(label).width;
            const padX = isSelected ? 16 : 12;
            const pillW = textW + padX * 2;
            const pillH = isSelected ? 34 : 28;
            const pillY = pt.y - 34;

            ctx.fillStyle = isSelected
              ? 'rgba(20, 20, 24, 0.92)'
              : 'rgba(18, 18, 22, 0.72)';
            ctx.strokeStyle = isSelected
              ? 'rgba(229, 184, 105, 0.95)'
              : 'rgba(255, 255, 255, 0.28)';
            ctx.lineWidth = isSelected ? 2 : 1;
            ctx.beginPath();
            ctx.roundRect(pt.x - pillW / 2, pillY - pillH / 2, pillW, pillH, pillH / 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isSelected ? '#f0d095' : '#f5f5f7';
            ctx.fillText(label, pt.x, pillY + 1);
          }
        }

        // Re-render route step badges onto the 16:9 canvas
        for (let i = 0; i < routePoints.length; i += 1) {
          const rp = routePoints[i];
          const pt = toSlide(rp.lng, rp.lat);
          if (pt.x < -40 || pt.x > SLIDE_WIDTH + 40 || pt.y < -40 || pt.y > SLIDE_HEIGHT + 40) {
            continue;
          }
          const isActive = i === activeStepIndex;
          const r = isActive ? 18 : 14;
          const cy = pt.y - 24;
          ctx.fillStyle = isActive
            ? accentColor
            : i < activeStepIndex
              ? '#1c1917'
              : 'rgba(12, 10, 9, 0.85)';
          ctx.strokeStyle = isActive ? '#fef3c7' : accentColor;
          ctx.lineWidth = isActive ? 3 : 2;
          ctx.beginPath();
          ctx.arc(pt.x, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = `700 ${isActive ? 18 : 15}px "Pretendard Variable", "Noto Sans KR", sans-serif`;
          ctx.fillStyle = isActive ? '#0c0a09' : '#fef3c7';
          ctx.fillText(String(rp.stepNumber), pt.x, cy + 1);
        }

        drawCaptionAndAttribution(ctx, {
          title,
          subtitle,
          verseRef,
          verseText,
          attribution: MAP_ATTRIBUTION,
        });

        triggerPngDownload(out, buildSlideFilename('bible-map-16x9'));
        resolve(true);
      } catch {
        resolve(false);
      }
    };

    try {
      map.once('render', drawFrame);
      map.triggerRepaint();
    } catch {
      drawFrame();
    }
  });
}

export interface CaptureThreeSlideOptions {
  renderAndGetCanvas: () => HTMLCanvasElement | null;
  title?: string;
  subtitle?: string;
  verseRef?: string;
  verseText?: string;
}

export async function captureThreeSlidePng(
  options: CaptureThreeSlideOptions,
): Promise<boolean> {
  await waitForFonts();
  try {
    const webglCanvas = options.renderAndGetCanvas();
    if (!webglCanvas) return false;

    const out = document.createElement('canvas');
    out.width = SLIDE_WIDTH;
    out.height = SLIDE_HEIGHT;
    const ctx = out.getContext('2d');
    if (!ctx) return false;

    drawCoverImage(ctx, webglCanvas);
    drawCaptionAndAttribution(ctx, {
      title: options.title,
      subtitle: options.subtitle,
      verseRef: options.verseRef,
      verseText: options.verseText,
      attribution: SCENE_ATTRIBUTION,
    });

    triggerPngDownload(out, buildSlideFilename('jerusalem-3d-16x9'));
    return true;
  } catch {
    return false;
  }
}
