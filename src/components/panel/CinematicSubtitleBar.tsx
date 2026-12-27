import { useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Mountain,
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
  md: 'text-[15px] leading-relaxed sm:text-[17px]',
  lg: 'text-[17px] leading-relaxed sm:text-[20px]',
  xl: 'text-[20px] leading-snug sm:text-[24px]',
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
  const isBelowSea = place.elevationMeters < 0;
  const hasEyeLevel = Boolean(place.eyeLevelView);
  const isEyeLevel = hasEyeLevel && viewPerspective === 'eye-level';

  return (
    <section
      aria-label={`${place.nameKo} 시네마틱 자막`}
      className="pointer-events-auto w-full rounded-2xl border border-amber-400/35 bg-stone-950/84 px-4 py-3 text-stone-100 shadow-2xl backdrop-blur-md sm:px-5 sm:py-3.5"
    >
      {/* Top meta row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <h2 className="font-serif text-base font-bold tracking-tight text-amber-200 sm:text-lg">
              {place.nameKo}
            </h2>
            <span className="truncate text-[11px] font-medium text-stone-400 sm:text-xs">
              {place.nameEn}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${
              isBelowSea
                ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            <Mountain className="h-3 w-3 shrink-0" aria-hidden="true" />
            {formatElevationLabel(place.elevationMeters)}
          </span>

          <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-0.5 text-[10.5px] font-medium text-amber-100">
            <Sparkles className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
            <span className="truncate">{place.scaleCompare}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="자막 바 닫기"
          title="닫기 (Esc)"
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-stone-700/70 bg-stone-900/70 text-stone-400 transition hover:border-amber-400/45 hover:text-stone-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main verse quote */}
      {featuredVerse && (
        <div className="mt-2.5 border-l-2 border-amber-400/60 pl-3.5">
          <blockquote
            className={`font-serif text-stone-50 ${VERSE_CLASS[fontScale]}`}
          >
            “{featuredVerse.text}”
          </blockquote>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs">
            <span className="font-semibold text-amber-200/95">
              — {featuredVerse.reference}
            </span>
            {transMeta && (
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${transMeta.badgeClass}`}
              >
                {transMeta.labelKo}
              </span>
            )}
            <button
              type="button"
              onClick={() => setInsightOpen((prev) => !prev)}
              aria-expanded={insightOpen}
              className={`ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition ${
                insightOpen
                  ? 'border-amber-400/60 bg-amber-400/20 text-amber-100'
                  : 'border-stone-700/80 bg-stone-900/70 text-stone-300 hover:border-amber-400/45 hover:text-amber-200'
              }`}
            >
              <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
              <span>{insightOpen ? '인사이트 접기' : '왜 이 지형?'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Optional youth insight sub-line */}
      {insightOpen && (
        <p className="mt-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs leading-relaxed text-amber-50/95">
          {place.youthInsight}
        </p>
      )}

      {/* Action row */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {hasEyeLevel && (
            <button
              type="button"
              onClick={onTogglePerspective}
              aria-pressed={isEyeLevel}
              title="1인칭 눈높이 시선 ↔ 3D 조감도 전환 (V)"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                isEyeLevel
                  ? 'border-amber-300/75 bg-amber-400 text-stone-950 shadow-sm'
                  : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              {isEyeLevel ? (
                <>
                  <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>조감도로 보기</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>눈높이 시선</span>
                </>
              )}
              <kbd
                className={`hidden rounded px-1 py-0.5 text-[9.5px] font-bold sm:inline ${
                  isEyeLevel
                    ? 'bg-stone-950/20 text-stone-900'
                    : 'bg-stone-900/80 text-amber-200/85'
                }`}
              >
                V
              </kbd>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2.5 py-1.5 text-[11px] font-semibold text-stone-200 transition hover:border-amber-400/45 hover:text-amber-200"
          >
            <FileText className="h-3.5 w-3.5 text-amber-300/90" aria-hidden="true" />
            <span>상세 카드</span>
          </button>

          {has3DScene && onEnter3DScene && (
            <button
              type="button"
              onClick={() => onEnter3DScene(place.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-stone-950 shadow-sm transition hover:bg-amber-300"
            >
              <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>3D 현장 들어가기</span>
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
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2.5 py-1.5 text-[11px] font-medium text-stone-200 transition hover:border-amber-400/45 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden max-w-[96px] truncate sm:inline">
              {prevPlace ? prevPlace.nameKo : '이전'}
            </span>
          </button>
          <button
            type="button"
            disabled={!nextPlace}
            onClick={() => nextPlace && onNavigate(nextPlace.id)}
            aria-label={nextPlace ? `다음 장소: ${nextPlace.nameKo}` : '다음 장소 없음'}
            title={nextPlace ? `다음: ${nextPlace.nameKo} (→)` : '다음 없음'}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2.5 py-1.5 text-[11px] font-medium text-stone-200 transition hover:border-amber-400/45 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="hidden max-w-[96px] truncate sm:inline">
              {nextPlace ? nextPlace.nameKo : '다음'}
            </span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
