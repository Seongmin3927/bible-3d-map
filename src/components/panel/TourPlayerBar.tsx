import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Footprints,
  Orbit,
  X,
} from 'lucide-react';
import type {
  BiblePlace,
  StoryTour,
  ViewPerspective,
} from '../../types/bibleMap';
import {
  estimateWalkingStats,
  haversineDistanceKm,
} from '../../utils/terrainProfile';
import {
  formatElevationLabel,
  formatSignedMeters,
} from '../common/placeMeta';

export interface TourPlayerBarProps {
  tour: StoryTour;
  stepIndex: number;
  currentPlace: BiblePlace | null;
  prevPlace: BiblePlace | null;
  viewPerspective: ViewPerspective;
  compact?: boolean;
  onTogglePerspective: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

export function TourPlayerBar({
  tour,
  stepIndex,
  currentPlace,
  prevPlace,
  viewPerspective,
  compact = false,
  onTogglePerspective,
  onPrev,
  onNext,
  onExit,
}: TourPlayerBarProps) {
  const totalSteps = tour.steps.length;
  const clampedIndex = Math.max(0, Math.min(stepIndex, totalSteps - 1));
  const step = tour.steps[clampedIndex];
  const progressPct = ((clampedIndex + 1) / Math.max(1, totalSteps)) * 100;
  const isFirst = clampedIndex <= 0;
  const isLast = clampedIndex >= totalSteps - 1;

  const hasEyeLevel = Boolean(currentPlace?.eyeLevelView);
  const isEyeLevel = hasEyeLevel && viewPerspective === 'eye-level';

  const legSummary = useMemo(() => {
    if (!currentPlace || !prevPlace) return null;
    const straightKm = haversineDistanceKm(
      [prevPlace.lng, prevPlace.lat],
      [currentPlace.lng, currentPlace.lat],
    );
    const elevDiff = currentPlace.elevationMeters - prevPlace.elevationMeters;
    const gain = elevDiff > 0 ? elevDiff : 0;
    const loss = elevDiff < 0 ? Math.abs(elevDiff) : 0;
    const walking = estimateWalkingStats(straightKm, gain, loss);
    const walkLabel =
      walking.walkHours >= 10
        ? `도보 약 ${walking.walkDays % 1 === 0 ? walking.walkDays.toFixed(0) : walking.walkDays.toFixed(1)}일`
        : `도보 약 ${walking.walkHours.toFixed(1)}시간`;

    return {
      straightKm,
      elevDiff,
      walkLabel,
    };
  }, [currentPlace, prevPlace]);

  if (!step) return null;

  return (
    <section
      aria-label={`${tour.titleKo} 여정 플레이어`}
      className="glass-panel apple-enter pointer-events-auto relative w-full overflow-hidden rounded-3xl text-[#f5f5f7]"
    >
      {/* Thin hairline progress track */}
      <div className="h-[2.5px] w-full bg-white/[0.08]" aria-hidden="true">
        <div
          className="h-full transition-all duration-500 ease-out"
          style={{
            width: `${progressPct}%`,
            backgroundColor: tour.accentColor,
          }}
        />
      </div>

      <div className={compact ? 'px-4 py-2.5 sm:px-5' : 'px-5 py-4 sm:px-6'}>
        {/* Quiet top row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: tour.accentColor }}
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-[#f5f5f7]">
              {tour.titleKo}
            </span>
            <span className="text-[#a1a1a6] tabular-nums">
              {clampedIndex + 1} / {totalSteps}
            </span>
            {compact && (
              <span className="truncate text-[#f0d095]">· {step.titleKo}</span>
            )}
            {!compact && (legSummary ? (
              <span className="inline-flex items-center gap-1 text-[#a1a1a6] tabular-nums">
                <span className="text-[#48484a]">·</span>
                <Footprints className="h-3 w-3 shrink-0 text-[#e5b869]" aria-hidden="true" />
                <span>{legSummary.straightKm.toFixed(1)}km</span>
                <span>({formatSignedMeters(legSummary.elevDiff)})</span>
                <span className="text-[#d1d1d6]">{legSummary.walkLabel}</span>
              </span>
            ) : currentPlace ? (
              <span className="text-[#a1a1a6] tabular-nums">
                · 출발 {formatElevationLabel(currentPlace.elevationMeters)}
              </span>
            ) : null)}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {compact && (
              <>
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={onPrev}
                  aria-label="이전 단계"
                  className="glass-well inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={isLast ? onExit : onNext}
                  aria-label={isLast ? '여정 완료' : '다음 단계'}
                  className="btn-primary-apple inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-full px-3 text-[11px]"
                >
                  <span>{isLast ? '완료' : '다음'}</span>
                  {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onExit}
              aria-label="여정 종료"
              title="여정 종료 (Esc)"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Narrative & Scripture (hidden in compact subtitle mode to avoid overlap) */}
        {!compact && (
          <div className="mt-2.5 space-y-2">
            <h2 className="font-serif text-[17px] font-semibold tracking-tight text-[#f5f5f7] sm:text-[19px]">
              {step.titleKo}
            </h2>
            <p className="text-[13px] leading-relaxed text-[#d1d1d6]">
              {step.narration}
            </p>
            {(step.verseRef || step.verseSnippet) && (
              <p className="border-l-[1.5px] border-[#e5b869]/55 pl-3 font-serif text-[13px] leading-relaxed text-[#f5f5f7]">
                {step.verseSnippet ? `“${step.verseSnippet}”` : null}
                {step.verseRef && (
                  <span className="ml-1.5 font-sans text-[11px] font-medium text-[#f0d095]">
                    {step.verseRef}
                  </span>
                )}
              </p>
            )}
          </div>
        )}

        {/* Clean footer controls */}
        {!compact && <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
          <div>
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
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={onPrev}
              title="이전 단계 (PageUp / ←)"
              className="glass-well inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3.5 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>이전</span>
            </button>

            <button
              type="button"
              onClick={isLast ? onExit : onNext}
              title={isLast ? '여정 완료 (Esc)' : '다음 단계 (Space / PageDown / →)'}
              className="btn-primary-apple inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-4 text-[11.5px]"
            >
              <span>{isLast ? '여정 완료' : '다음'}</span>
              {!isLast && (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>}
      </div>
    </section>
  );
}
