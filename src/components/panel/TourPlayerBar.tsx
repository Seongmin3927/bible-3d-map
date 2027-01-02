import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Footprints,
  Globe,
  Navigation,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Ship,
  Sparkles,
  X,
} from 'lucide-react';
import {
  interpolateLegTelemetry,
  type JourneyViewMode,
  type LegElevationSample,
  type TravelSpeed,
} from '../../utils/routePathing';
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
  TRANSLATION_META,
  formatElevationLabel,
  formatSignedMeters,
} from '../common/placeMeta';

export interface LiveTelemetryDomHandle {
  update: (rawLegProgress: number) => void;
}

export interface TourPlayerBarProps {
  tour: StoryTour;
  stepIndex: number;
  currentPlace: BiblePlace | null;
  prevPlace: BiblePlace | null;
  viewPerspective: ViewPerspective;
  compact?: boolean;
  journeyViewMode?: JourneyViewMode;
  onChangeJourneyViewMode?: (mode: JourneyViewMode) => void;
  canReplay?: boolean;
  has3DScene?: boolean;
  onEnter3DScene?: () => void;
  legElevationSamples?: readonly LegElevationSample[];
  legFromLabel?: string;
  legToLabel?: string;
  initialTelemetryProgress?: number;
  travelSpeed?: TravelSpeed;
  onChangeTravelSpeed?: (speed: TravelSpeed) => void;
  travelPaused?: boolean;
  onToggleTravelPaused?: () => void;
  onReplayLeg?: () => void;
  onTogglePerspective: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}

function getSlopeBadgeColors(slopePct: number, isSea: boolean): { bg: string; text: string } {
  if (isSea) return { bg: 'rgba(56, 189, 248, 0.16)', text: '#93c5fd' };
  if (slopePct <= -1.2) return { bg: 'rgba(56, 189, 248, 0.18)', text: '#7dd3fc' };
  if (slopePct >= 1.2) return { bg: 'rgba(52, 211, 153, 0.18)', text: '#6ee7b7' };
  return { bg: 'rgba(229, 184, 105, 0.16)', text: '#f0d095' };
}

function formatKoreaElevHint(diffMeters: number, isSea: boolean): string {
  if (isSea) return '지중해·갈릴리 항로';
  const abs = Math.abs(Math.round(diffMeters));
  if (abs < 40) return '평지 수준';
  const dir = diffMeters < 0 ? '하강' : '상승';
  if (abs >= 400) return `롯데월드타워 ${(abs / 555).toFixed(1)}배 ${dir}`;
  return `남산 ${(abs / 262).toFixed(1)}배 ${dir}`;
}

export const TourPlayerBar = forwardRef<LiveTelemetryDomHandle, TourPlayerBarProps>(
  function TourPlayerBar(
    {
      tour,
      stepIndex,
      currentPlace,
      prevPlace,
      viewPerspective,
      compact = false,
      journeyViewMode = 'focus',
      onChangeJourneyViewMode,
      canReplay = false,
      has3DScene = false,
      onEnter3DScene,
      legElevationSamples,
      legFromLabel,
      legToLabel,
      initialTelemetryProgress = 0,
      travelSpeed = 1,
      onChangeTravelSpeed,
      travelPaused = false,
      onToggleTravelPaused,
      onReplayLeg,
      onTogglePerspective,
      onPrev,
      onNext,
      onExit,
    },
    ref,
  ) {
    const [detailsOpen, setDetailsOpen] = useState(false);
    const dotRef = useRef<SVGCircleElement | null>(null);
    const haloRef = useRef<SVGCircleElement | null>(null);
    const elevTextRef = useRef<HTMLSpanElement | null>(null);
    const slopeBadgeRef = useRef<HTMLSpanElement | null>(null);
    const distTextRef = useRef<HTMLSpanElement | null>(null);
  const totalSteps = tour.steps.length;
  const clampedIndex = Math.max(0, Math.min(stepIndex, totalSteps - 1));
  const step = tour.steps[clampedIndex];
  const progressPct = ((clampedIndex + 1) / Math.max(1, totalSteps)) * 100;
  const isFirst = clampedIndex <= 0;
  const isLast = clampedIndex >= totalSteps - 1;
  const isSeaLeg = step?.travelMode === 'sea';
  const transMeta = step?.verseTranslation
    ? TRANSLATION_META[step.verseTranslation]
    : null;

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
    const seaDays = Math.max(0.5, Math.round((straightKm / 120) * 2) / 2);
    const travelLabel = isSeaLeg
      ? `항해 약 ${seaDays % 1 === 0 ? seaDays.toFixed(0) : seaDays.toFixed(1)}일`
      : walking.walkHours >= 10
        ? `도보 약 ${walking.walkDays % 1 === 0 ? walking.walkDays.toFixed(0) : walking.walkDays.toFixed(1)}일`
        : `도보 약 ${walking.walkHours.toFixed(1)}시간`;

    return {
      straightKm,
      elevDiff,
      travelLabel,
    };
  }, [currentPlace, prevPlace, isSeaLeg]);

  const sparkGeometry = useMemo(() => {
    if (!legElevationSamples || legElevationSamples.length < 2) return null;
    const minRaw = Math.min(...legElevationSamples.map((s) => s.elevationMeters));
    const maxRaw = Math.max(...legElevationSamples.map((s) => s.elevationMeters));
    const minE = minRaw;
    const maxE = maxRaw;
    const span = Math.max(80, maxE - minE);
    const toX = (p: number) => 4 + p * 132;
    const toY = (e: number) => 24 - ((e - minE) / span) * 19;
    const linePts = legElevationSamples
      .map((s) => `${toX(s.progress).toFixed(1)},${toY(s.elevationMeters).toFixed(1)}`)
      .join(' ');
    const areaPts = `4,26 ${linePts} 136,26`;
    const zeroY = minE < 0 && maxE > 0 ? toY(0) : null;
    const diffMeters =
      legElevationSamples[legElevationSamples.length - 1].elevationMeters -
      legElevationSamples[0].elevationMeters;
    return { linePts, areaPts, zeroY, toX, toY, diffMeters };
  }, [legElevationSamples]);

  const applyTelemetryToDom = (rawProgress: number) => {
    if (!legElevationSamples || legElevationSamples.length < 2 || !sparkGeometry) return;
    const snap = interpolateLegTelemetry(legElevationSamples, rawProgress, isSeaLeg);
    const cx = sparkGeometry.toX(Math.max(0, Math.min(1, rawProgress)));
    const cy = sparkGeometry.toY(snap.elevationMeters);
    if (dotRef.current) {
      dotRef.current.setAttribute('cx', cx.toFixed(1));
      dotRef.current.setAttribute('cy', cy.toFixed(1));
    }
    if (haloRef.current) {
      haloRef.current.setAttribute('cx', cx.toFixed(1));
      haloRef.current.setAttribute('cy', cy.toFixed(1));
    }
    if (elevTextRef.current) {
      elevTextRef.current.textContent = formatElevationLabel(snap.elevationMeters);
      elevTextRef.current.style.color = snap.elevationMeters < 0 ? '#93c5fd' : '#f5f5f7';
    }
    if (slopeBadgeRef.current) {
      const colors = getSlopeBadgeColors(snap.slopePercent, isSeaLeg);
      const pct = isSeaLeg ? '' : ` ${snap.slopePercent > 0 ? '+' : ''}${snap.slopePercent.toFixed(1)}%`;
      slopeBadgeRef.current.textContent = `${snap.slopeLabelKo}${pct}`;
      slopeBadgeRef.current.style.backgroundColor = colors.bg;
      slopeBadgeRef.current.style.color = colors.text;
    }
    if (distTextRef.current) {
      const timeLabel = isSeaLeg
        ? `항해 ${snap.walkedHours.toFixed(1)}/${snap.totalWalkHours.toFixed(1)}h`
        : `도보 ${snap.walkedHours.toFixed(1)}/${snap.totalWalkHours.toFixed(1)}h`;
      distTextRef.current.textContent = `${snap.distanceKm.toFixed(1)}/${snap.totalKm.toFixed(1)}km · ${timeLabel}`;
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      update: applyTelemetryToDom,
    }),
  );

  useEffect(() => {
    applyTelemetryToDom(initialTelemetryProgress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legElevationSamples, initialTelemetryProgress, isSeaLeg]);

  const initialSnap = useMemo(() => {
    if (!legElevationSamples || legElevationSamples.length < 2) return null;
    return interpolateLegTelemetry(legElevationSamples, initialTelemetryProgress, isSeaLeg);
  }, [legElevationSamples, initialTelemetryProgress, isSeaLeg]);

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

      <div className={compact || !detailsOpen ? 'px-3.5 py-2 sm:px-4' : 'px-4 py-3 sm:px-5'}>
        {/* Quiet top row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: tour.accentColor }}
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-[#f5f5f7]">
              {tour.titleKo}
            </span>
            <span className="text-[#a1a1a6] tabular-nums">
              {clampedIndex + 1}/{totalSteps}
            </span>
            {(compact || !detailsOpen) && (
              <span className="truncate text-[#f0d095]">· {step.titleKo}</span>
            )}
            {!compact && detailsOpen && (legSummary ? (
              <span className="inline-flex items-center gap-1 text-[#a1a1a6] tabular-nums">
                <span className="text-[#48484a]">·</span>
                {isSeaLeg ? (
                  <Ship className="h-3 w-3 shrink-0 text-[#74b9e8]" aria-hidden="true" />
                ) : (
                  <Footprints className="h-3 w-3 shrink-0 text-[#e5b869]" aria-hidden="true" />
                )}
                <span>{legSummary.straightKm.toFixed(1)}km</span>
                {!isSeaLeg && <span>({formatSignedMeters(legSummary.elevDiff)})</span>}
                <span className="text-[#d1d1d6]">{legSummary.travelLabel}</span>
              </span>
            ) : currentPlace ? (
              <span className="text-[#a1a1a6] tabular-nums">
                · 출발 {formatElevationLabel(currentPlace.elevationMeters)}
              </span>
            ) : null)}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {has3DScene && onEnter3DScene && (
              <button
                type="button"
                onClick={onEnter3DScene}
                aria-label="현재 장소 3D 현장 보기"
                title="3D 현장 보기 (여정 유지)"
                className="btn-gold-hero inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold whitespace-nowrap"
              >
                <Box className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">3D 현장</span>
                <span className="sm:hidden">3D</span>
              </button>
            )}
            {!compact && (
              <button
                type="button"
                onClick={() => setDetailsOpen((v) => !v)}
                aria-expanded={detailsOpen}
                aria-label={detailsOpen ? '여정 해설 접기' : '여정 해설 펼치기'}
                className="glass-well inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#d1d1d6] transition hover:bg-white/[0.12]"
              >
                {detailsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
            )}
            {(compact || !detailsOpen) && (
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

        {/* M28.5 3-Mode Viewpoint Switcher + Gliding Marker Speed Strip */}
        {(onChangeJourneyViewMode || onChangeTravelSpeed) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-2">
            {onChangeJourneyViewMode && (
              <div
                className="flex items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5"
                role="group"
                aria-label="여정 시점 모드"
              >
                {(
                  [
                    {
                      id: 'satellite',
                      label: '위성',
                      Icon: Globe,
                      title: '위성 모드 · 전체 동선을 위성 시점으로 조감',
                    },
                    {
                      id: 'focus',
                      label: '집중',
                      Icon: Sparkles,
                      title: '집중 모드 · 현재 이동 구간(A→B)만 집중 조명',
                    },
                    {
                      id: 'first-person',
                      label: '1인칭',
                      Icon: Navigation,
                      title: '1인칭 모드 · 원형 마커 위 저공 호버링 추적',
                    },
                  ] as const
                ).map(({ id, label, Icon, title }) => {
                  const active = journeyViewMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeJourneyViewMode(id)}
                      aria-pressed={active}
                      title={title}
                      className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[10.5px] font-medium whitespace-nowrap transition ${
                        active
                          ? 'bg-[#e5b869]/24 text-[#f0d095] ring-1 ring-[#e5b869]/45'
                          : 'text-[#b4b4ba] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-1">
              {onChangeTravelSpeed && (
                <div
                  className="flex items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5"
                  role="group"
                  aria-label="마커 이동 속도"
                >
                  {([0.5, 1, 2] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      aria-pressed={travelSpeed === sp}
                      onClick={() => onChangeTravelSpeed(sp)}
                      className={`h-5.5 cursor-pointer rounded-full px-2 text-[10px] font-semibold tabular-nums transition ${
                        travelSpeed === sp
                          ? 'bg-white/[0.22] text-[#f0d095]'
                          : 'text-[#a1a1a6] hover:text-white'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              )}

              {(clampedIndex > 0 || canReplay) && onToggleTravelPaused && (
                <button
                  type="button"
                  onClick={onToggleTravelPaused}
                  aria-label={travelPaused ? '이동 재개' : '이동 일시정지'}
                  title={travelPaused ? '이동 재개' : '일시정지'}
                  className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-full bg-white/[0.07] text-[#d1d1d6] transition hover:bg-white/[0.15] hover:text-white"
                >
                  {travelPaused ? (
                    <Play className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              )}

              {(clampedIndex > 0 || canReplay) && onReplayLeg && (
                <button
                  type="button"
                  onClick={onReplayLeg}
                  aria-label="이 구간 이동 다시 보기"
                  title="구간 다시 보기"
                  className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-full bg-white/[0.07] text-[#d1d1d6] transition hover:bg-white/[0.15] hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* M28.6 Live Terrain Immersion Telemetry Strip (0 React re-renders via direct DOM refs) */}
        {!compact && sparkGeometry && initialSnap && (
          <div className="mt-2 flex items-center gap-2.5 border-t border-white/[0.06] pt-2">
            <svg
              viewBox="0 0 140 28"
              className="h-7 w-[108px] shrink-0 overflow-visible sm:w-[144px]"
              aria-label={`${legFromLabel ?? '출발'}에서 ${legToLabel ?? '도착'} 고도 단면`}
            >
              <defs>
                <linearGradient id="tourLiveElevFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={sparkGeometry.diffMeters < 0 ? '#38bdf8' : '#e5b869'}
                    stopOpacity="0.34"
                  />
                  <stop
                    offset="100%"
                    stopColor={sparkGeometry.diffMeters < 0 ? '#38bdf8' : '#e5b869'}
                    stopOpacity="0.03"
                  />
                </linearGradient>
              </defs>
              {sparkGeometry.zeroY !== null && (
                <line
                  x1="4"
                  y1={sparkGeometry.zeroY}
                  x2="136"
                  y2={sparkGeometry.zeroY}
                  stroke="rgba(147,197,253,0.45)"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
              )}
              <polygon points={sparkGeometry.areaPts} fill="url(#tourLiveElevFill)" />
              <polyline
                points={sparkGeometry.linePts}
                fill="none"
                stroke={sparkGeometry.diffMeters < 0 ? '#7dd3fc' : '#f0d095'}
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                ref={haloRef}
                cx={sparkGeometry.toX(initialTelemetryProgress)}
                cy={sparkGeometry.toY(initialSnap.elevationMeters)}
                r="5.5"
                fill="rgba(245, 184, 72, 0.34)"
              />
              <circle
                ref={dotRef}
                cx={sparkGeometry.toX(initialTelemetryProgress)}
                cy={sparkGeometry.toY(initialSnap.elevationMeters)}
                r="2.8"
                fill="#fffbeb"
                stroke={tour.accentColor}
                strokeWidth="1.4"
              />
            </svg>

            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] tabular-nums">
              <span
                ref={elevTextRef}
                className="font-semibold text-[#f5f5f7]"
                style={{ color: initialSnap.elevationMeters < 0 ? '#93c5fd' : '#f5f5f7' }}
              >
                {formatElevationLabel(initialSnap.elevationMeters)}
              </span>
              <span
                ref={slopeBadgeRef}
                className="rounded-full px-1.5 py-[1px] text-[10px] font-medium whitespace-nowrap"
                style={{
                  backgroundColor: getSlopeBadgeColors(initialSnap.slopePercent, isSeaLeg).bg,
                  color: getSlopeBadgeColors(initialSnap.slopePercent, isSeaLeg).text,
                }}
              >
                {initialSnap.slopeLabelKo}
                {isSeaLeg
                  ? ''
                  : ` ${initialSnap.slopePercent > 0 ? '+' : ''}${initialSnap.slopePercent.toFixed(1)}%`}
              </span>
              <span ref={distTextRef} className="truncate text-[#b4b4ba]">
                {initialSnap.distanceKm.toFixed(1)}/{initialSnap.totalKm.toFixed(1)}km ·{' '}
                {isSeaLeg ? '항해' : '도보'} {initialSnap.walkedHours.toFixed(1)}/
                {initialSnap.totalWalkHours.toFixed(1)}h
              </span>
              <span className="hidden truncate text-[#8e8e93] lg:inline">
                · {formatKoreaElevHint(sparkGeometry.diffMeters, isSeaLeg)}
              </span>
            </div>
          </div>
        )}

        {/* Narrative & Scripture (shown only when expanded & not compact) */}
        {!compact && detailsOpen && (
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
                {transMeta && (
                  <span className="ml-1.5 inline-flex items-center rounded-full bg-white/[0.08] px-1.5 py-0.5 font-sans text-[9.5px] font-medium text-[#d1d1d6]">
                    {transMeta.labelKo}
                  </span>
                )}
              </p>
            )}
            {prevPlace && currentPlace && !isSeaLeg && (() => {
              const fromE = prevPlace.elevationMeters;
              const toE = currentPlace.elevationMeters;
              const diff = toE - fromE;
              const minE = Math.min(fromE, toE, 0);
              const maxE = Math.max(fromE, toE, 100);
              const span = Math.max(100, maxE - minE);
              const y1 = 22 - ((fromE - minE) / span) * 16;
              const y2 = 22 - ((toE - minE) / span) * 16;
              const color = diff < 0 ? '#74b9e8' : diff > 0 ? '#7cc4a6' : '#e5b869';
              return (
                <div className="glass-well flex items-center gap-3 rounded-xl px-3 py-1.5 text-[10.5px] tabular-nums">
                  <span className="shrink-0 text-[#a1a1a6]">
                    {prevPlace.nameKo} {formatSignedMeters(fromE)}
                  </span>
                  <svg viewBox="0 0 120 26" className="h-5 flex-1 overflow-visible" aria-hidden="true">
                    <line x1="4" y1={y1} x2="116" y2={y2} stroke={color} strokeWidth="2" strokeLinecap="round" />
                    <circle cx="4" cy={y1} r="2.8" fill="#e5b869" />
                    <circle cx="116" cy={y2} r="2.8" fill={color} />
                  </svg>
                  <span className="shrink-0 text-[#d1d1d6]">
                    {currentPlace.nameKo} {formatSignedMeters(toE)}{' '}
                    <span style={{ color }}>({formatSignedMeters(diff)})</span>
                  </span>
                </div>
              );
            })()}
          </div>
        )}

        {/* Clean footer controls */}
        {!compact && detailsOpen && <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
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
});
