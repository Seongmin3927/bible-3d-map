import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  History,
  Navigation,
  Orbit,
  Route,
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
  pastPresentCompare?: boolean;
  onTogglePastPresent?: () => void;
  headerAction?: ReactNode;
}

const VERSE_TEXT_CLASS: Record<FontScale, string> = {
  md: 'text-[15px] leading-[1.72]',
  lg: 'text-[17.5px] leading-[1.75]',
  xl: 'text-[20.5px] leading-[1.72]',
};

const SUMMARY_TEXT_CLASS: Record<FontScale, string> = {
  md: 'text-[13px] leading-[1.65]',
  lg: 'text-[14.5px] leading-[1.68]',
  xl: 'text-[16px] leading-[1.7]',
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
  pastPresentCompare = false,
  onTogglePastPresent,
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
      className="glass-panel mobile-bottom-sheet apple-enter flex h-full w-full flex-col overflow-hidden rounded-t-3xl text-[#f5f5f7] md:rounded-3xl"
    >
      {/* Mobile bottom-sheet grab indicator */}
      <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
        <span className="h-1 w-9 rounded-full bg-white/25" />
      </div>

      {/* Minimal editorial header */}
      <div className="px-5 pt-2.5 pb-4 md:pt-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[#f5f5f7]">
              {place.nameKo}
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-[#8e8e93]">
              {place.nameEn}
              {place.aliases && place.aliases.length > 0 && (
                <span> · {place.aliases.slice(0, 3).join(', ')}</span>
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
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.14] hover:text-[#f5f5f7] focus-visible:outline-2 focus-visible:outline-[#e5b869]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Single quiet typographic meta line (replaces 3 pill badges + coord box) */}
        <div
          title={certaintyMeta.description}
          className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#a1a1a6] tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5 text-[#d1d1d6]">
            <span className={`h-1.5 w-1.5 rounded-full ${categoryMeta.dotClass}`} />
            {categoryMeta.labelKo}
          </span>
          <span className="text-[#48484a]">·</span>
          <span>{ERA_LABEL[place.era]}</span>
          <span className="text-[#48484a]">·</span>
          <span>고증 {certaintyMeta.labelKo}</span>
          {place.elevationNote && (
            <>
              <span className="text-[#48484a]">·</span>
              <span className="text-[#d1d1d6]">{place.elevationNote}</span>
            </>
          )}
        </div>
        <p className="mt-0.5 text-[10.5px] text-[#8e8e93] tabular-nums">
          {formatCoordinates(place.lat, place.lng)}
        </p>

        {/* Single restrained hero CTA */}
        {has3DScene && onEnter3DScene && (
          <button
            type="button"
            onClick={() => onEnter3DScene(place.id)}
            className="btn-gold-hero mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-[13px]"
          >
            <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>3D 현장 들어가기 · 1세기 {place.nameKo}</span>
          </button>
        )}

        {/* Quiet borderless action row */}
        <div className="mt-2.5 flex items-center gap-1.5">
          {hasEyeLevel && onTogglePerspective && (
            <button
              type="button"
              onClick={onTogglePerspective}
              aria-pressed={isEyeLevel}
              title="1인칭 눈높이 시선 ↔ 3D 조감도 전환 (V)"
              className={`inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-medium whitespace-nowrap transition ${
                isEyeLevel
                  ? 'btn-primary-apple'
                  : 'glass-well text-[#e5e5ea] hover:bg-white/[0.11]'
              }`}
            >
              {isEyeLevel ? (
                <>
                  <Orbit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>조감도</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>눈높이</span>
                </>
              )}
            </button>
          )}
          {onStartCompare && (
            <button
              type="button"
              onClick={() => onStartCompare(place.id)}
              className="glass-well inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-medium whitespace-nowrap text-[#e5e5ea] transition hover:bg-white/[0.11]"
            >
              <Route className="h-3.5 w-3.5 shrink-0 text-[#74b9e8]" aria-hidden="true" />
              <span>고도 비교</span>
            </button>
          )}
          {place.modernInfo && onTogglePastPresent && (
            <button
              type="button"
              onClick={onTogglePastPresent}
              aria-pressed={pastPresentCompare}
              title="성경 시대와 오늘날의 위치·국경선을 비교합니다"
              className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-medium whitespace-nowrap transition ${
                pastPresentCompare
                  ? 'btn-primary-apple'
                  : 'glass-well text-[#e5e5ea] hover:bg-white/[0.11]'
              }`}
            >
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>과거↔현재</span>
            </button>
          )}
          {onFocusPlace && (
            <button
              type="button"
              onClick={() => onFocusPlace(place)}
              title="3D 카메라로 이 장소 다시 비추기"
              className="glass-well inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[11.5px] font-medium whitespace-nowrap text-[#e5e5ea] transition hover:bg-white/[0.11]"
            >
              <Navigation className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" aria-hidden="true" />
              <span>이동</span>
            </button>
          )}
        </div>

        {isEyeLevel && place.eyeLevelView && (
          <p className="mt-2.5 border-l-2 border-[#e5b869]/60 pl-3 text-[11.5px] leading-relaxed text-[#d1d1d6]">
            <span className="font-semibold text-[#f0d095]">
              {place.eyeLevelView.labelKo}
            </span>
            {' — '}
            {place.eyeLevelView.caption}
          </p>
        )}
      </div>

      <div className="mx-5 h-px bg-white/[0.08]" aria-hidden="true" />

      {/* Scrollable body — Apple Books editorial rhythm */}
      <div
        ref={scrollContainerRef}
        className="thin-scroll flex-1 space-y-6 overflow-y-auto px-5 py-4"
      >
        {/* Related Bible verses elevated directly for immediate visibility */}
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-[11px] font-semibold tracking-wider text-[#8e8e93]">
              관련 성경 구절 · {place.verses.length}
            </h3>
            <span className="text-[10.5px] text-[#8e8e93]">
              {hasKrv ? '개역한글 · 요약' : '설교용 요약'}
            </span>
          </div>

          <div className="space-y-5">
            {place.verses.map((verse) => {
              const transMeta = TRANSLATION_META[verse.translation];
              const isCopied = copiedVerseId === verse.id;

              return (
                <article key={verse.id} className="group">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {verse.eventTitle && (
                        <p className="text-[12px] font-semibold text-[#f0d095]">
                          {verse.eventTitle}
                        </p>
                      )}
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8e8e93]">
                        <span>{verse.reference}</span>
                        <span className="text-[#48484a]">·</span>
                        <span>{transMeta.labelKo}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyVerse(verse)}
                      aria-label={`${verse.reference} 구절 복사`}
                      title="구절 복사"
                      className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-[10.5px] font-medium transition ${
                        isCopied
                          ? 'bg-white/[0.12] text-[#bfe4d4]'
                          : 'text-[#8e8e93] hover:bg-white/[0.08] hover:text-[#f5f5f7]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>복사됨</span>
                        </>
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  <blockquote
                    className={`mt-2 border-l-[1.5px] border-[#e5b869]/55 pl-3.5 font-serif text-[#f5f5f7] ${VERSE_TEXT_CLASS[fontScale]}`}
                  >
                    {verse.text}
                  </blockquote>
                </article>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-white/[0.07]" aria-hidden="true" />

        {/* Geography & History context */}
        {pastPresentCompare && place.modernInfo && (
          <div className="apple-enter glass-well rounded-2xl border border-[#74b9e8]/30 bg-[#74b9e8]/[0.06] px-3.5 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#b7dbf4]">
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>오늘날 이곳은? (과거 ↔ 현재 비교)</span>
            </div>
            <p className={`mt-1.5 text-[#e5e5ea] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
              {place.modernInfo}
            </p>
            <p className="mt-1.5 text-[10.5px] text-[#a1a1a6]">
              지도에 현대 국경선이 함께 표시되고 있습니다.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <h3 className="mb-1 text-[11px] font-semibold tracking-wider text-[#8e8e93]">
              지리 · 역사 배경
            </h3>
            <p className={`text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
              {place.summary}
            </p>
          </div>

          <p
            className={`border-l-2 border-white/[0.18] pl-3 text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}
          >
            <span className="mr-1.5 text-[11px] font-semibold text-[#e5b869]">
              한국 체감
            </span>
            {place.scaleCompare}
          </p>

          <div className="glass-well rounded-2xl px-3.5 py-3">
            <p className="text-[11px] font-semibold text-[#e5b869]">
              왜 하필 이 지형일까?
            </p>
            <p
              className={`mt-1 text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}
            >
              {place.youthInsight}
            </p>
          </div>
        </div>

        <p className="text-[10.5px] leading-relaxed text-[#8e8e93]">
          개역한글판은 저작권이 만료된 퍼블릭 도메인이며, 요약문은 설교·성경공부 참고용입니다.
          개역개정판(1998) 본문은 포함하지 않습니다.
        </p>
      </div>

      {/* Minimal borderless Prev / Next footer */}
      <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-t border-white/[0.08]">
        <button
          type="button"
          disabled={!prevPlace}
          onClick={() => prevPlace && onNavigate(prevPlace.id)}
          className="flex min-w-0 cursor-pointer items-center justify-start gap-1.5 px-4 py-3 text-left text-[12px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4 shrink-0 text-[#8e8e93]" />
          <span className="truncate">
            {prevPlace ? prevPlace.nameKo : '이전 없음'}
          </span>
        </button>

        <button
          type="button"
          disabled={!nextPlace}
          onClick={() => nextPlace && onNavigate(nextPlace.id)}
          className="flex min-w-0 cursor-pointer items-center justify-end gap-1.5 px-4 py-3 text-right text-[12px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <span className="truncate">
            {nextPlace ? nextPlace.nameKo : '다음 없음'}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8e8e93]" />
        </button>
      </div>
    </section>
  );
}
