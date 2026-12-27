import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Eye,
  Mountain,
  Navigation,
  Orbit,
  Route,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BiblePlace,
  BibleVerseRef,
  FontScale,
  ViewPerspective,
} from '../../types/bibleMap';
import { copyTextSafely } from '../../utils/clipboard';
import {
  CATEGORY_META,
  CERTAINTY_META,
  ERA_LABEL,
  TRANSLATION_META,
  formatCoordinates,
} from '../common/placeMeta';

export interface AdjacentPlaceLink {
  id: string;
  nameKo: string;
}

export interface PlaceDetailPanelProps {
  place: BiblePlace;
  fontScale?: FontScale;
  viewPerspective?: ViewPerspective;
  prevPlace: AdjacentPlaceLink | null;
  nextPlace: AdjacentPlaceLink | null;
  onNavigate: (placeId: string) => void;
  onClose: () => void;
  onFocusPlace?: (place: BiblePlace) => void;
  onTogglePerspective?: () => void;
  onStartCompare?: (placeId: string) => void;
  has3DScene?: boolean;
  onEnter3DScene?: (placeId: string) => void;
  headerAction?: ReactNode;
}

const VERSE_TEXT_CLASS: Record<FontScale, string> = {
  md: 'text-[14.5px] leading-relaxed',
  lg: 'text-[17px] leading-relaxed',
  xl: 'text-[20px] leading-loose',
};

const SUMMARY_TEXT_CLASS: Record<FontScale, string> = {
  md: 'text-[13px] leading-relaxed',
  lg: 'text-[14.5px] leading-relaxed',
  xl: 'text-[16px] leading-loose',
};

export function PlaceDetailPanel({
  place,
  fontScale = 'md',
  viewPerspective = 'aerial',
  prevPlace,
  nextPlace,
  onNavigate,
  onClose,
  onFocusPlace,
  onTogglePerspective,
  onStartCompare,
  has3DScene = false,
  onEnter3DScene,
  headerAction,
}: PlaceDetailPanelProps) {
  const [copiedVerseId, setCopiedVerseId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [place.id]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyVerse = async (verse: BibleVerseRef) => {
    const transLabel = TRANSLATION_META[verse.translation].labelKo;
    const formatted = `${verse.text}\n— ${verse.reference} (${transLabel}) · ${place.nameKo}`;
    const ok = await copyTextSafely(formatted);
    if (!ok) return;

    setCopiedVerseId(verse.id);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedVerseId(null);
      copyTimerRef.current = null;
    }, 1800);
  };

  const categoryMeta = CATEGORY_META[place.category];
  const certaintyMeta = CERTAINTY_META[place.certainty];
  const hasKrv = place.verses.some((v) => v.translation === 'KRV');
  const hasEyeLevel = Boolean(place.eyeLevelView);
  const isEyeLevel = hasEyeLevel && viewPerspective === 'eye-level';

  return (
    <section
      aria-label={`${place.nameKo} 상세 정보`}
      className="mobile-bottom-sheet flex h-full w-full flex-col overflow-hidden rounded-t-2xl border border-stone-700/60 bg-stone-950/86 text-stone-100 shadow-2xl backdrop-blur-md md:rounded-2xl"
    >
      {/* Mobile bottom-sheet grab indicator */}
      <div className="flex justify-center pt-2 pb-0.5 md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-stone-600/75" />
      </div>

      {/* Header */}
      <div className="border-b border-stone-800/80 px-4 pt-2.5 pb-3 sm:px-5 md:pt-4 md:pb-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl font-bold tracking-tight text-amber-200">
              {place.nameKo}
            </h2>
            <p className="mt-0.5 text-xs font-medium tracking-wide text-stone-400">
              {place.nameEn}
              {place.aliases && place.aliases.length > 0 && (
                <span className="text-stone-500">
                  {' '}
                  · {place.aliases.join(', ')}
                </span>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              aria-label="상세 패널 닫기"
              title="닫기 (Esc)"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-800/80 hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Meta badges */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${categoryMeta.borderClass} ${categoryMeta.bgClass} ${categoryMeta.textClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${categoryMeta.dotClass}`} />
            {categoryMeta.labelKo}
          </span>
          <span className="inline-flex items-center rounded-full border border-stone-700/80 bg-stone-900/80 px-2.5 py-0.5 text-[11px] font-medium text-stone-200">
            {ERA_LABEL[place.era]}
          </span>
          <span
            title={certaintyMeta.description}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${certaintyMeta.badgeClass}`}
          >
            고증 · {certaintyMeta.labelKo}
          </span>
        </div>

        {/* Elevation & coordinates bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800/90 bg-stone-900/65 px-3 py-2 text-[11px] text-stone-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {place.elevationNote && (
              <span className="inline-flex items-center gap-1 font-medium text-stone-200">
                <Mountain className="h-3.5 w-3.5 text-emerald-400/90" />
                {place.elevationNote}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-stone-400 tabular-nums">
              <Compass className="h-3.5 w-3.5 text-amber-400/80" />
              {formatCoordinates(place.lat, place.lng)}
            </span>
          </div>
          {onFocusPlace && (
            <button
              type="button"
              onClick={() => onFocusPlace(place)}
              title="3D 카메라로 이 장소 다시 비추기"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/12 px-2 py-1 text-[10.5px] font-semibold text-amber-200 transition hover:bg-amber-500/22"
            >
              <Navigation className="h-3 w-3" />
              시점 이동
            </button>
          )}
        </div>

        {/* Korea scale comparison highlight badge */}
        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-100">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <p className="leading-snug">
            <span className="mr-1.5 font-bold text-amber-300">한국 체감 비교</span>
            {place.scaleCompare}
          </p>
        </div>

        {/* Featured 1st-century 3D diorama entry button */}
        {has3DScene && onEnter3DScene && (
          <button
            type="button"
            onClick={() => onEnter3DScene(place.id)}
            className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300/75 bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2.5 text-xs font-bold text-stone-950 shadow-lg shadow-amber-900/30 transition hover:from-amber-300 hover:to-amber-400"
          >
            <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>3D 현장 들어가기 (1세기 {place.nameKo})</span>
          </button>
        )}

        {/* Quick 3D perspective & compare shortcuts */}
        {((hasEyeLevel && onTogglePerspective) || onStartCompare) && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {hasEyeLevel && onTogglePerspective && (
              <button
                type="button"
                onClick={onTogglePerspective}
                aria-pressed={isEyeLevel}
                title="1인칭 눈높이 시선 ↔ 3D 조감도 전환 (V)"
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  isEyeLevel
                    ? 'border-amber-300/75 bg-amber-400 text-stone-950 shadow-sm'
                    : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                {isEyeLevel ? (
                  <>
                    <Orbit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>3D 조감도</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>1인칭 눈높이 시선</span>
                  </>
                )}
              </button>
            )}
            {onStartCompare && (
              <button
                type="button"
                onClick={() => onStartCompare(place.id)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2.5 py-1.5 text-[11px] font-semibold text-stone-200 transition hover:border-sky-400/50 hover:bg-sky-500/12 hover:text-sky-200"
              >
                <Route className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                <span>고도·거리 비교</span>
              </button>
            )}
          </div>
        )}

        {isEyeLevel && place.eyeLevelView && (
          <div className="mt-2 rounded-xl border border-amber-400/35 bg-stone-900/80 px-3 py-2 text-[11px] leading-relaxed text-amber-100/95">
            <span className="font-semibold text-amber-300">
              {place.eyeLevelView.labelKo}
            </span>
            <p className="mt-0.5 text-stone-300">{place.eyeLevelView.caption}</p>
          </div>
        )}
      </div>

      {/* Scrollable body */}
      <div
        ref={scrollContainerRef}
        className="thin-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4"
      >
        {/* Summary */}
        <div>
          <h3 className="mb-1.5 text-[11px] font-semibold tracking-wider text-amber-300/90 uppercase">
            지리 · 역사 배경
          </h3>
          <p className={`text-stone-200 ${SUMMARY_TEXT_CLASS[fontScale]}`}>
            {place.summary}
          </p>
        </div>

        {/* Youth / Teen terrain insight card */}
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>왜 하필 이 지형일까?</span>
          </div>
          <p
            className={`mt-1.5 text-amber-50/95 ${SUMMARY_TEXT_CLASS[fontScale]}`}
          >
            {place.youthInsight}
          </p>
        </div>

        {/* Related Bible verses */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold tracking-wider text-amber-300/90 uppercase">
              관련 성경 구절 ({place.verses.length})
            </h3>
            <span className="text-[10.5px] text-stone-500">
              {hasKrv ? '개역한글 · 요약' : '설교용 요약'}
            </span>
          </div>

          <div className="space-y-3">
            {place.verses.map((verse) => {
              const transMeta = TRANSLATION_META[verse.translation];
              const isCopied = copiedVerseId === verse.id;

              return (
                <article
                  key={verse.id}
                  className="rounded-xl border border-stone-800/90 bg-stone-900/65 p-3.5 transition hover:border-stone-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {verse.eventTitle && (
                        <p className="text-xs font-semibold text-amber-200/95">
                          {verse.eventTitle}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-stone-300">
                          {verse.reference}
                        </span>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${transMeta.badgeClass}`}
                        >
                          {transMeta.labelKo}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyVerse(verse)}
                      aria-label={`${verse.reference} 구절 복사`}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        isCopied
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                          : 'border-stone-700/80 bg-stone-800/70 text-stone-300 hover:border-amber-400/40 hover:text-amber-200'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3" />
                          복사됨
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          복사
                        </>
                      )}
                    </button>
                  </div>

                  <blockquote
                    className={`mt-2.5 border-l-2 border-amber-400/45 pl-3 font-serif text-stone-100 ${VERSE_TEXT_CLASS[fontScale]}`}
                  >
                    {verse.text}
                  </blockquote>
                </article>
              );
            })}
          </div>

          <p className="mt-3 text-[10.5px] leading-relaxed text-stone-500">
            개역한글판은 저작권이 만료된 퍼블릭 도메인이며, 요약문은 설교·성경공부 참고용입니다.
            개역개정판(1998) 본문은 포함하지 않습니다.
          </p>
        </div>
      </div>

      {/* Footer Prev / Next navigation */}
      <div className="grid grid-cols-2 gap-2 border-t border-stone-800/80 bg-stone-950/60 px-4 py-3">
        <button
          type="button"
          disabled={!prevPlace}
          onClick={() => prevPlace && onNavigate(prevPlace.id)}
          className="flex min-w-0 items-center justify-start gap-1.5 rounded-xl border border-stone-700/70 bg-stone-900/70 px-3 py-2 text-left text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4 shrink-0 text-stone-400" />
          <span className="truncate">
            {prevPlace ? prevPlace.nameKo : '이전 없음'}
          </span>
        </button>

        <button
          type="button"
          disabled={!nextPlace}
          onClick={() => nextPlace && onNavigate(nextPlace.id)}
          className="flex min-w-0 items-center justify-end gap-1.5 rounded-xl border border-stone-700/70 bg-stone-900/70 px-3 py-2 text-right text-xs font-medium text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="truncate">
            {nextPlace ? nextPlace.nameKo : '다음 없음'}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
        </button>
      </div>
    </section>
  );
}
