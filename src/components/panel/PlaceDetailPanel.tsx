import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
  md: 'text-[14px] leading-[1.68]',
  lg: 'text-[16.5px] leading-[1.72]',
  xl: 'text-[19.5px] leading-[1.68]',
};

const SUMMARY_TEXT_CLASS: Record<FontScale, string> = {
  md: 'text-[12.5px] leading-[1.62]',
  lg: 'text-[14px] leading-[1.66]',
  xl: 'text-[15.5px] leading-[1.68]',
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
  const [detent, setDetent] = useState<'peek' | 'expanded'>('peek');
  const [copiedVerseId, setCopiedVerseId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDetent('peek');
    setDragOffsetY(0);
    scrollContainerRef.current?.scrollTo({ top: 0 });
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

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = event.clientY;
    setDragOffsetY(0);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = event.clientY - dragStartYRef.current;
    setDragOffsetY(Math.max(-96, Math.min(180, dy)));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = event.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    setDragOffsetY(0);
    event.currentTarget.releasePointerCapture?.(event.pointerId);

    if (Math.abs(dy) < 8) {
      setDetent((prev) => (prev === 'peek' ? 'expanded' : 'peek'));
      return;
    }
    if (dy < -36) {
      setDetent('expanded');
    } else if (detent === 'expanded' && dy > 40) {
      setDetent('peek');
    } else if (detent === 'peek' && dy > 52) {
      onClose();
    }
  };

  const categoryMeta = CATEGORY_META[place.category];
  const certaintyMeta = CERTAINTY_META[place.certainty];
  const hasEyeLevel = Boolean(place.eyeLevelView);
  const isEyeLevel = hasEyeLevel && viewPerspective === 'eye-level';
  const featuredVerse =
    place.verses.find((v) => v.translation === 'KRV') ?? place.verses[0] ?? null;
  const isExpanded = detent === 'expanded';

  return (
    <section
      aria-label={`${place.nameKo} 상세 정보`}
      style={
        dragOffsetY !== 0
          ? { transform: `translateY(${Math.max(0, dragOffsetY)}px)` }
          : undefined
      }
      className={`glass-panel mobile-bottom-sheet apple-enter pointer-events-auto flex w-full flex-col overflow-hidden rounded-t-3xl text-[#f5f5f7] transition-[height,max-height] duration-250 ease-out sm:h-auto sm:rounded-2xl ${
        isExpanded
          ? 'h-[58dvh] max-h-[560px] sm:max-h-[calc(100dvh-5.5rem)]'
          : 'h-[26dvh] min-h-[196px] max-h-[252px] sm:max-h-none'
      }`}
    >
      {/* Mobile 3-detent swipe handle */}
      <div
        role="button"
        tabIndex={0}
        aria-label={isExpanded ? '카드 축소 (아래로 스와이프)' : '카드 확장 (위로 스와이프)'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setDetent((prev) => (prev === 'peek' ? 'expanded' : 'peek'));
          }
        }}
        className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing sm:hidden"
      >
        <span className="h-1 w-10 rounded-full bg-white/30" />
      </div>

      {/* Compact editorial header */}
      <div className="px-4 pt-1 pb-2.5 sm:pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-serif text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#f5f5f7]">
              {place.nameKo}
            </h2>
            <div
              title={certaintyMeta.description}
              className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#a1a1a6] tabular-nums"
            >
              <span className="inline-flex items-center gap-1 text-[#d1d1d6]">
                <span className={`h-1.5 w-1.5 rounded-full ${categoryMeta.dotClass}`} />
                {categoryMeta.labelKo}
              </span>
              <span className="text-[#48484a]">·</span>
              <span>{ERA_LABEL[place.era]}</span>
              {place.elevationNote && (
                <>
                  <span className="text-[#48484a]">·</span>
                  <span className="text-[#d1d1d6]">{place.elevationNote}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              aria-label="상세 패널 닫기"
              title="닫기 (Esc)"
              className="touch-target-safe flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.14] hover:text-[#f5f5f7] focus-visible:outline-2 focus-visible:outline-[#e5b869]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Peek mode: 1 featured verse snippet */}
        {!isExpanded && featuredVerse && (
          <p className="mt-2 line-clamp-2 font-serif text-[13px] leading-[1.55] text-[#e5e5ea]">
            “{featuredVerse.text}”{' '}
            <span className="font-sans text-[10.5px] font-medium text-[#f0d095]">
              {featuredVerse.reference}
            </span>
          </p>
        )}

        {/* Primary CTA + Expand/Collapse toggle */}
        <div className="mt-2.5 flex items-center gap-1.5">
          {has3DScene && onEnter3DScene && (
            <button
              type="button"
              onClick={() => onEnter3DScene(place.id)}
              className="btn-gold-hero flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[12.5px]"
            >
              <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>3D 현장 보기</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDetent((prev) => (prev === 'peek' ? 'expanded' : 'peek'))}
            aria-expanded={isExpanded}
            className={`glass-well inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl px-3 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] ${
              has3DScene && onEnter3DScene ? 'shrink-0' : 'flex-1'
            }`}
          >
            <span>{isExpanded ? '접기' : '더 보기'}</span>
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded body */}
      {isExpanded && (
        <>
          <div className="mx-4 h-px bg-white/[0.08]" aria-hidden="true" />
          <div
            ref={scrollContainerRef}
            className="thin-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3"
          >
            {/* Secondary action row */}
            <div className="flex flex-wrap items-center gap-1.5">
              {hasEyeLevel && onTogglePerspective && (
                <button
                  type="button"
                  onClick={onTogglePerspective}
                  aria-pressed={isEyeLevel}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 text-[11px] font-medium transition ${
                    isEyeLevel
                      ? 'btn-primary-apple'
                      : 'glass-well text-[#e5e5ea] hover:bg-white/[0.11]'
                  }`}
                >
                  {isEyeLevel ? <Orbit className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>{isEyeLevel ? '조감도' : '눈높이'}</span>
                </button>
              )}
              {onStartCompare && (
                <button
                  type="button"
                  onClick={() => onStartCompare(place.id)}
                  className="glass-well inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 text-[11px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.11]"
                >
                  <Route className="h-3 w-3 text-[#74b9e8]" />
                  <span>고도 비교</span>
                </button>
              )}
              {place.modernInfo && onTogglePastPresent && (
                <button
                  type="button"
                  onClick={onTogglePastPresent}
                  aria-pressed={pastPresentCompare}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 text-[11px] font-medium transition ${
                    pastPresentCompare
                      ? 'btn-primary-apple'
                      : 'glass-well text-[#e5e5ea] hover:bg-white/[0.11]'
                  }`}
                >
                  <History className="h-3 w-3" />
                  <span>현재 비교</span>
                </button>
              )}
              {onFocusPlace && (
                <button
                  type="button"
                  onClick={() => onFocusPlace(place)}
                  className="glass-well inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 text-[11px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.11]"
                >
                  <Navigation className="h-3 w-3 text-[#e5b869]" />
                  <span>이동</span>
                </button>
              )}
            </div>

            {isEyeLevel && place.eyeLevelView && (
              <p className="border-l-2 border-[#e5b869]/60 pl-2.5 text-[11px] leading-relaxed text-[#d1d1d6]">
                <span className="font-semibold text-[#f0d095]">
                  {place.eyeLevelView.labelKo}
                </span>{' '}
                — {place.eyeLevelView.caption}
              </p>
            )}

            {/* Verses */}
            <div className="space-y-3.5">
              {place.verses.map((verse) => {
                const transMeta = TRANSLATION_META[verse.translation];
                const isCopied = copiedVerseId === verse.id;

                return (
                  <article key={verse.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {verse.eventTitle && (
                          <p className="text-[11.5px] font-semibold text-[#f0d095]">
                            {verse.eventTitle}
                          </p>
                        )}
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#8e8e93]">
                          <span>{verse.reference}</span>
                          <span className="text-[#48484a]">·</span>
                          <span>{transMeta.labelKo}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyVerse(verse)}
                        aria-label={`${verse.reference} 구절 복사`}
                        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 text-[10.5px] transition ${
                          isCopied
                            ? 'bg-white/[0.12] text-[#bfe4d4]'
                            : 'text-[#8e8e93] hover:bg-white/[0.08] hover:text-[#f5f5f7]'
                        }`}
                      >
                        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                    <blockquote
                      className={`mt-1.5 border-l-[1.5px] border-[#e5b869]/55 pl-3 font-serif text-[#f5f5f7] ${VERSE_TEXT_CLASS[fontScale]}`}
                    >
                      {verse.text}
                    </blockquote>
                  </article>
                );
              })}
            </div>

            {pastPresentCompare && place.modernInfo && (
              <div className="glass-well rounded-xl border border-[#74b9e8]/30 bg-[#74b9e8]/[0.06] px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#b7dbf4]">
                  <History className="h-3.5 w-3.5 shrink-0" />
                  <span>현재 위치 비교</span>
                </div>
                <p className={`mt-1 text-[#e5e5ea] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
                  {place.modernInfo}
                </p>
              </div>
            )}

            <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
              <p className={`text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
                {place.summary}
              </p>
              <p className={`border-l-2 border-white/[0.18] pl-2.5 text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
                <span className="mr-1.5 text-[10.5px] font-semibold text-[#e5b869]">
                  한국 체감
                </span>
                {place.scaleCompare}
              </p>
              <div className="glass-well rounded-xl px-3 py-2.5">
                <p className="text-[10.5px] font-semibold text-[#e5b869]">왜 이곳?</p>
                <p className={`mt-1 text-[#d1d1d6] ${SUMMARY_TEXT_CLASS[fontScale]}`}>
                  {place.youthInsight}
                </p>
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-[#6e6e73]">
              개역한글판(퍼블릭 도메인) · 자체 요약문만 사용
            </p>
          </div>

          <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-t border-white/[0.08]">
            <button
              type="button"
              disabled={!prevPlace}
              onClick={() => prevPlace && onNavigate(prevPlace.id)}
              className="flex min-w-0 cursor-pointer items-center justify-start gap-1.5 px-3.5 py-2.5 text-left text-[11.5px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.06] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[#8e8e93]" />
              <span className="truncate">{prevPlace ? prevPlace.nameKo : '이전 없음'}</span>
            </button>
            <button
              type="button"
              disabled={!nextPlace}
              onClick={() => nextPlace && onNavigate(nextPlace.id)}
              className="flex min-w-0 cursor-pointer items-center justify-end gap-1.5 px-3.5 py-2.5 text-right text-[11.5px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.06] disabled:opacity-35"
            >
              <span className="truncate">{nextPlace ? nextPlace.nameKo : '다음 없음'}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8e8e93]" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
