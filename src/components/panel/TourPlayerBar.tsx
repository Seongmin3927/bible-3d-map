import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Footprints,
  Mountain,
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
      className="pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-stone-700/70 bg-stone-950/88 text-stone-100 shadow-2xl backdrop-blur-md"
    >
      {/* Thin accent progress bar */}
      <div className="h-1 w-full bg-stone-800/90" aria-hidden="true">
        <div
          className="h-full transition-all duration-500 ease-out"
          style={{
            width: `${progressPct}%`,
            backgroundColor: tour.accentColor,
          }}
        />
      </div>

      <div className="px-4 py-3 sm:px-5 sm:py-3.5">
        {/* Header row: tour title, progress counter, leg summary, exit */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full shadow-sm"
              style={{ backgroundColor: tour.accentColor }}
              aria-hidden="true"
            />
            <span className="truncate text-xs font-bold tracking-tight text-stone-100 sm:text-[13px]">
              {tour.titleKo}
            </span>
            <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-200 tabular-nums">
              {clampedIndex + 1} / {totalSteps}
            </span>

            {legSummary ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-700/80 bg-stone-900/80 px-2.5 py-0.5 text-[10.5px] font-medium text-stone-200 tabular-nums">
                <Footprints className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                <span>{legSummary.straightKm.toFixed(1)}km</span>
                <span className="text-stone-500">·</span>
                <span
                  className={
                    legSummary.elevDiff < 0
                      ? 'text-sky-300'
                      : legSummary.elevDiff > 0
                        ? 'text-emerald-300'
                        : 'text-stone-300'
                  }
                >
                  {formatSignedMeters(legSummary.elevDiff)}
                </span>
                <span className="text-stone-500">·</span>
                <span className="text-amber-200/95">{legSummary.walkLabel}</span>
              </span>
            ) : currentPlace ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-stone-700/80 bg-stone-900/80 px-2 py-0.5 text-[10.5px] font-medium text-emerald-200 tabular-nums">
                <Mountain className="h-3 w-3 shrink-0" aria-hidden="true" />
                출발 · {formatElevationLabel(currentPlace.elevationMeters)}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onExit}
            aria-label="여정 종료"
            title="여정 종료 (Esc)"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-stone-700/80 bg-stone-900/75 px-2 py-1 text-[11px] font-semibold text-stone-300 transition hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">여정 종료</span>
          </button>
        </div>

        {/* Step narrative & verse */}
        <div className="mt-2.5 space-y-1.5">
          <h2 className="font-serif text-base font-bold tracking-tight text-amber-200 sm:text-lg">
            {step.titleKo}
          </h2>
          <p className="text-xs leading-relaxed text-stone-200 sm:text-[13.5px]">
            {step.narration}
          </p>
          {(step.verseRef || step.verseSnippet) && (
            <div className="rounded-xl border border-amber-400/20 bg-stone-900/65 px-3 py-1.5">
              <p className="font-serif text-xs leading-relaxed text-amber-100/95 sm:text-[13px]">
                {step.verseSnippet ? `“${step.verseSnippet}”` : null}
                {step.verseRef && (
                  <span className="ml-1.5 font-sans text-[11px] font-semibold text-amber-300">
                    ({step.verseRef})
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-2.5">
          <div className="flex items-center gap-1.5">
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
                    <span>조감도</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>눈높이 시선</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={onPrev}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/85 px-3 py-1.5 text-[11px] font-semibold text-stone-200 transition hover:border-amber-400/45 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>이전</span>
              <kbd className="hidden rounded bg-stone-800 px-1 py-0.5 text-[9.5px] font-medium text-stone-400 sm:inline">
                PageUp
              </kbd>
            </button>

            <button
              type="button"
              onClick={isLast ? onExit : onNext}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-400/70 bg-amber-400 px-3.5 py-1.5 text-[11px] font-bold text-stone-950 shadow-sm transition hover:bg-amber-300"
            >
              <span>{isLast ? '여정 완료' : '다음'}</span>
              {!isLast && (
                <>
                  <kbd className="hidden rounded bg-stone-950/15 px-1 py-0.5 text-[9.5px] font-semibold text-stone-900 sm:inline">
                    Space · PageDown
                  </kbd>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
