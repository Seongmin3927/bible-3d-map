import { useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Orbit,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BiblePlace,
  FontScale,
  ViewPerspective,
} from '../../types/bibleMap';
import {
  TRANSLATION_META,
  formatElevationLabel,
} from '../common/placeMeta';
import type { AdjacentPlaceLink } from './PlaceDetailPanel';

export interface CinematicSubtitleBarProps {
  place: BiblePlace;
  fontScale: FontScale;
  viewPerspective: ViewPerspective;
  prevPlace: AdjacentPlaceLink | null;
  nextPlace: AdjacentPlaceLink | null;
  onTogglePerspective: () => void;
  onOpenDetail: () => void;
  has3DScene?: boolean;
  onEnter3DScene?: (placeId: string) => void;
  onNavigate: (placeId: string) => void;
  onClose: () => void;
}

const VERSE_CLASS: Record<FontScale, string> = {
  md: 'text-[16px] leading-[1.68] sm:text-[18px]',
  lg: 'text-[18px] leading-[1.65] sm:text-[21px]',
  xl: 'text-[21px] leading-[1.58] sm:text-[25px]',
};

export function CinematicSubtitleBar({
  place,
  fontScale,
  viewPerspective,
  prevPlace,
  nextPlace,
  onTogglePerspective,
  onOpenDetail,
  has3DScene = false,
  onEnter3DScene,
  onNavigate,
  onClose,
}: CinematicSubtitleBarProps) {
  const [insightOpen, setInsightOpen] = useState(false);

  const featuredVerse =
    place.verses.find((v) => v.translation === 'KRV') ?? place.verses[0] ?? null;
  const transMeta = featuredVerse
    ? TRANSLATION_META[featuredVerse.translation]
    : null;
  const hasEyeLevel = Boolean(place.eyeLevelView);
  const isEyeLevel = hasEyeLevel && viewPerspective === 'eye-level';

  return (
    <section
      aria-label={`${place.nameKo} 시네마틱 자막`}
      className="glass-panel apple-enter pointer-events-auto w-full rounded-3xl px-5 py-4 text-[#f5f5f7] sm:px-7 sm:py-5"
    >
      {/* Quiet 1-line meta header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="shrink-0 font-serif text-[17px] font-semibold tracking-tight text-[#f5f5f7] sm:text-[19px]">
            {place.nameKo}
          </h2>
          <span className="truncate text-[11.5px] text-[#a1a1a6] tabular-nums">
            {formatElevationLabel(place.elevationMeters)} · {place.scaleCompare}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="자막 바 닫기"
          title="닫기 (Esc)"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Scripture quote — Keynote / Apple TV elegance */}
      {featuredVerse && (
        <div className="mt-3">
          <blockquote
            className={`font-serif font-normal text-[#f5f5f7] ${VERSE_CLASS[fontScale]}`}
          >
            “{featuredVerse.text}”
          </blockquote>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]">
            <span className="text-[#a1a1a6]">
              <span className="font-medium text-[#f0d095]">
                {featuredVerse.reference}
              </span>
              {transMeta && (
                <span className="text-[#6e6e73]"> · {transMeta.labelKo}</span>
              )}
            </span>

            <button
              type="button"
              onClick={() => setInsightOpen((prev) => !prev)}
              aria-expanded={insightOpen}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                insightOpen
                  ? 'bg-white/[0.14] text-[#f0d095]'
                  : 'text-[#a1a1a6] hover:bg-white/[0.08] hover:text-[#f5f5f7]'
              }`}
            >
              <Sparkles className="h-3 w-3 text-[#e5b869]" aria-hidden="true" />
              <span>{insightOpen ? '접기' : '지형 인사이트'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Optional youth insight sub-line */}
      {insightOpen && (
        <p className="apple-enter mt-2.5 border-l-2 border-[#e5b869]/55 pl-3 text-[12.5px] leading-relaxed text-[#d1d1d6]">
          {place.youthInsight}
        </p>
      )}

      {/* Quiet minimal action row */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {hasEyeLevel && (
            <button
              type="button"
              onClick={onTogglePerspective}
              aria-pressed={isEyeLevel}
              title="1인칭 눈높이 시선 ↔ 3D 조감도 전환 (V)"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium transition ${
                isEyeLevel
                  ? 'btn-primary-apple'
                  : 'glass-well text-[#e5e5ea] hover:bg-white/[0.12]'
              }`}
            >
              {isEyeLevel ? (
                <>
                  <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>조감도</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>눈높이</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDetail}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12]"
          >
            <FileText className="h-3.5 w-3.5 text-[#a1a1a6]" aria-hidden="true" />
            <span>상세</span>
          </button>

          {has3DScene && onEnter3DScene && (
            <button
              type="button"
              onClick={() => onEnter3DScene(place.id)}
              className="btn-gold-hero inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[11.5px]"
            >
              <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>3D 현장</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!prevPlace}
            onClick={() => prevPlace && onNavigate(prevPlace.id)}
            aria-label={prevPlace ? `이전 장소: ${prevPlace.nameKo}` : '이전 장소 없음'}
            title={prevPlace ? `이전: ${prevPlace.nameKo} (←)` : '이전 없음'}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden max-w-[84px] truncate sm:inline">
              {prevPlace ? prevPlace.nameKo : '이전'}
            </span>
          </button>
          <button
            type="button"
            disabled={!nextPlace}
            onClick={() => nextPlace && onNavigate(nextPlace.id)}
            aria-label={nextPlace ? `다음 장소: ${nextPlace.nameKo}` : '다음 장소 없음'}
            title={nextPlace ? `다음: ${nextPlace.nameKo} (→)` : '다음 없음'}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span className="hidden max-w-[84px] truncate sm:inline">
              {nextPlace ? nextPlace.nameKo : '다음'}
            </span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
