import { useId, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Footprints,
  Maximize2,
  Mountain,
  Ruler,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  BiblePlace,
  ElevationPoint,
  TerrainProfileResult,
} from '../../types/bibleMap';
import { POPULAR_COMPARE_PAIRS } from '../../utils/terrainProfile';

export interface ElevationProfileDrawerProps {
  places: readonly BiblePlace[];
  fromId: string;
  toId: string;
  profile: TerrainProfileResult | null;
  onChangePair: (fromId: string, toId: string) => void;
  onSwap: () => void;
  onFitRoute: () => void;
  onHoverPoint?: (point: ElevationPoint | null) => void;
  onClose: () => void;
}

const SVG_WIDTH = 620;
const SVG_HEIGHT = 148;
const PAD_LEFT = 46;
const PAD_RIGHT = 44;
const PAD_TOP = 24;
const PAD_BOTTOM = 26;
const PLOT_WIDTH = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

function formatSignedMeters(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded > 0) return `+${rounded.toLocaleString('ko-KR')}m`;
  return `${rounded.toLocaleString('ko-KR')}m`;
}

function formatWalkDuration(hours: number, days: number): {
  primary: string;
  secondary: string;
} {
  if (hours >= 10) {
    return {
      primary: `약 ${days % 1 === 0 ? days.toFixed(0) : days.toFixed(1)}일`,
      secondary: `총 약 ${hours.toFixed(1)}시간`,
    };
  }
  return {
    primary: `약 ${hours.toFixed(1)}시간`,
    secondary: `하루 환산 약 ${days % 1 === 0 ? days.toFixed(0) : days.toFixed(1)}일`,
  };
}

function formatElevationAnalogy(elevMeters: number): string {
  const abs = Math.abs(Math.round(elevMeters));
  if (abs < 25) return '해수면 부근';
  const suffix = elevMeters < 0 ? ' 해저' : ' 해발';
  if (abs < 400) return `남산 약 ${(abs / 262).toFixed(1)}배${suffix}`;
  if (abs < 1200) return `롯데타워 약 ${(abs / 555).toFixed(1)}배${suffix}`;
  return `한라산 약 ${(abs / 1947).toFixed(1)}배${suffix}`;
}

function ElevationSvgChart({
  profile,
  onHoverPoint,
}: {
  profile: TerrainProfileResult;
  onHoverPoint?: (point: ElevationPoint | null) => void;
}) {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { points, minElevationMeters, maxElevationMeters, fromPlace, toPlace } =
    profile;

  const includesOrBelowSeaLevel = minElevationMeters <= 0;
  const rawMin = includesOrBelowSeaLevel
    ? Math.min(minElevationMeters, 0)
    : minElevationMeters;
  const rawMax = includesOrBelowSeaLevel
    ? Math.max(maxElevationMeters, 60)
    : maxElevationMeters;

  const span = Math.max(100, rawMax - rawMin);
  const padY = span * 0.16;
  const chartMin = rawMin - padY * 0.7;
  const chartMax = rawMax + padY;
  const chartSpan = Math.max(1, chartMax - chartMin);

  const totalDist = Math.max(0.01, profile.walking.straightKm);
  const xFor = (distKm: number) =>
    PAD_LEFT + (distKm / totalDist) * PLOT_WIDTH;
  const yFor = (elev: number) =>
    PAD_TOP + (1 - (elev - chartMin) / chartSpan) * PLOT_HEIGHT;

  const lineCoords = points.map(
    (pt) => `${xFor(pt.distanceKm).toFixed(1)},${yFor(pt.elevationMeters).toFixed(1)}`,
  );
  const linePath = `M ${lineCoords.join(' L ')}`;
  const baselineY = PAD_TOP + PLOT_HEIGHT;
  const areaPath = `${linePath} L ${xFor(points[points.length - 1].distanceKm).toFixed(1)},${baselineY.toFixed(1)} L ${xFor(points[0].distanceKm).toFixed(1)},${baselineY.toFixed(1)} Z`;

  const startPt = points[0];
  const endPt = points[points.length - 1];
  const startX = xFor(startPt.distanceKm);
  const startY = yFor(startPt.elevationMeters);
  const endX = xFor(endPt.distanceKm);
  const endY = yFor(endPt.elevationMeters);

  const showSeaLevel = chartMin <= 0 && chartMax >= 0;
  const seaLevelY = yFor(0);

  let peakPt = points[0];
  let troughPt = points[0];
  for (const pt of points) {
    if (pt.elevationMeters > peakPt.elevationMeters) peakPt = pt;
    if (pt.elevationMeters < troughPt.elevationMeters) troughPt = pt;
  }

  // Collision-aware intermediate annotations
  const peakX = xFor(peakPt.distanceKm);
  const showPeakLabel =
    peakPt.index > 3 &&
    peakPt.index < points.length - 4 &&
    Math.abs(peakX - startX) > 64 &&
    Math.abs(peakX - endX) > 64 &&
    peakPt.elevationMeters > Math.max(startPt.elevationMeters, endPt.elevationMeters) + 25;

  const troughX = xFor(troughPt.distanceKm);
  const showTroughLabel =
    troughPt.index > 3 &&
    troughPt.index < points.length - 4 &&
    Math.abs(troughX - startX) > 64 &&
    Math.abs(troughX - endX) > 64 &&
    troughPt.elevationMeters < Math.min(startPt.elevationMeters, endPt.elevationMeters) - 25;

  const midElev = Math.round((chartMin + chartMax) / 2);

  // Safe Y placement for endpoint label to avoid sea-level badge collision
  const endLabelBelow =
    showSeaLevel && toPlace.elevationMeters < 0 && endY - seaLevelY < 28;
  const endLabelY = endLabelBelow
    ? Math.min(baselineY + 2, endY + 15)
    : Math.max(13, endY - 10);

  const hoverPt =
    hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || points.length === 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_WIDTH;
    const ratio = Math.max(0, Math.min(1, (svgX - PAD_LEFT) / PLOT_WIDTH));
    const idx = Math.round(ratio * (points.length - 1));
    setHoverIdx(idx);
    onHoverPoint?.(points[idx]);
  };

  const handlePointerLeave = () => {
    setHoverIdx(null);
    onHoverPoint?.(null);
  };

  return (
    <div className="glass-well rounded-2xl px-3 py-2.5">
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5 text-[10.5px]">
        <span className="truncate text-[#a1a1a6] tabular-nums">
          {hoverPt ? (
            <>
              <span className="font-semibold text-[#f0d095]">
                {hoverPt.distanceKm.toFixed(1)}km ·{' '}
                {formatSignedMeters(hoverPt.elevationMeters)}
              </span>{' '}
              ({formatElevationAnalogy(hoverPt.elevationMeters)})
            </>
          ) : (
            <>
              최고 {formatSignedMeters(maxElevationMeters)} · 최저{' '}
              {formatSignedMeters(minElevationMeters)} · 그래프 위에 마우스를 올려 위치 확인
            </>
          )}
        </span>
        <span
          className={`text-[10px] font-medium tabular-nums ${
            profile.usedLiveTerrainCount > 0
              ? 'text-[#7cc4a6]'
              : 'text-[#e5b869]'
          }`}
        >
          {profile.usedLiveTerrainCount > 0
            ? `DEM 실시간 (${profile.usedLiveTerrainCount}/${points.length})`
            : '기준 고도 보간'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="h-auto w-full touch-none overflow-visible cursor-crosshair"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        role="img"
        aria-label={`${fromPlace.nameKo}에서 ${toPlace.nameKo}까지 지형 단면도. 최고 ${formatSignedMeters(maxElevationMeters)}, 최저 ${formatSignedMeters(minElevationMeters)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e5b869" stopOpacity="0.42" />
            <stop offset="70%" stopColor="#c49648" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#141418" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal hairline grid */}
        {[rawMax, midElev, rawMin].map((elev, idx) => {
          const y = yFor(elev);
          return (
            <g key={`${idx}-${elev}`}>
              <line
                x1={PAD_LEFT}
                y1={y}
                x2={SVG_WIDTH - PAD_RIGHT}
                y2={y}
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1"
              />
              <text
                x={PAD_LEFT - 7}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#6e6e73] text-[9.5px] tabular-nums"
              >
                {elev > 0 ? `+${Math.round(elev)}` : Math.round(elev)}m
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={PAD_LEFT}
          y1={baselineY}
          x2={SVG_WIDTH - PAD_RIGHT}
          y2={baselineY}
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="1"
        />

        {/* Sea level dashed line */}
        {showSeaLevel && (
          <g>
            <line
              x1={PAD_LEFT}
              y1={seaLevelY}
              x2={SVG_WIDTH - PAD_RIGHT}
              y2={seaLevelY}
              stroke="#74b9e8"
              strokeOpacity="0.7"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={SVG_WIDTH - PAD_RIGHT + 4}
              y={seaLevelY + 3}
              textAnchor="start"
              className="fill-[#74b9e8] text-[9px] font-medium tabular-nums"
            >
              0m
            </text>
          </g>
        )}

        {/* Filled profile & curve */}
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#e5b869"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Optional intermediate peak / trough */}
        {showPeakLabel && (
          <g>
            <circle cx={peakX} cy={yFor(peakPt.elevationMeters)} r="3" fill="#f0d095" stroke="#141418" strokeWidth="1.2" />
            <text
              x={peakX}
              y={Math.max(12, yFor(peakPt.elevationMeters) - 8)}
              textAnchor="middle"
              className="fill-[#f0d095] text-[9.5px] font-medium tabular-nums"
            >
              {formatSignedMeters(peakPt.elevationMeters)}
            </text>
          </g>
        )}
        {showTroughLabel && (
          <g>
            <circle cx={troughX} cy={yFor(troughPt.elevationMeters)} r="3" fill="#74b9e8" stroke="#141418" strokeWidth="1.2" />
            <text
              x={troughX}
              y={Math.min(baselineY - 5, yFor(troughPt.elevationMeters) + 13)}
              textAnchor="middle"
              className="fill-[#b7dbf4] text-[9.5px] font-medium tabular-nums"
            >
              {formatSignedMeters(troughPt.elevationMeters)}
            </text>
          </g>
        )}

        {/* Start & End markers */}
        <g>
          <circle cx={startX} cy={startY} r="4.5" fill="#e5b869" stroke="#141418" strokeWidth="1.8" />
          <text
            x={startX + 4}
            y={Math.max(12, startY - 9)}
            textAnchor="start"
            className="fill-[#f5f5f7] text-[10px] font-semibold tabular-nums"
          >
            {formatSignedMeters(fromPlace.elevationMeters)}
          </text>
        </g>

        <g>
          <circle cx={endX} cy={endY} r="4.5" fill="#7cc4a6" stroke="#141418" strokeWidth="1.8" />
          <text
            x={endX - 4}
            y={endLabelY}
            textAnchor="end"
            className="fill-[#bfe4d4] text-[10px] font-semibold tabular-nums"
          >
            {formatSignedMeters(toPlace.elevationMeters)}
          </text>
        </g>

        {/* Bottom axis labels */}
        {hoverPt && (
          <g pointerEvents="none">
            <line
              x1={xFor(hoverPt.distanceKm)}
              y1={PAD_TOP}
              x2={xFor(hoverPt.distanceKm)}
              y2={baselineY}
              stroke="#f0d095"
              strokeWidth="1.2"
              strokeDasharray="3 3"
              strokeOpacity="0.85"
            />
            <circle
              cx={xFor(hoverPt.distanceKm)}
              cy={yFor(hoverPt.elevationMeters)}
              r="5"
              fill="#f0d095"
              stroke="#141418"
              strokeWidth="2"
            />
          </g>
        )}

        <text
          x={PAD_LEFT}
          y={SVG_HEIGHT - 8}
          textAnchor="start"
          className="fill-[#f5f5f7] text-[10.5px] font-medium"
        >
          {fromPlace.nameKo} (0km)
        </text>
        <text
          x={PAD_LEFT + PLOT_WIDTH / 2}
          y={SVG_HEIGHT - 8}
          textAnchor="middle"
          className="fill-[#6e6e73] text-[9.5px] tabular-nums"
        >
          {(profile.walking.straightKm / 2).toFixed(1)}km
        </text>
        <text
          x={SVG_WIDTH - PAD_RIGHT}
          y={SVG_HEIGHT - 8}
          textAnchor="end"
          className="fill-[#bfe4d4] text-[10.5px] font-medium"
        >
          {toPlace.nameKo} ({profile.walking.straightKm.toFixed(1)}km)
        </text>
      </svg>
    </div>
  );
}

export function ElevationProfileDrawer({
  places,
  fromId,
  toId,
  profile,
  onChangePair,
  onSwap,
  onFitRoute,
  onHoverPoint,
  onClose,
}: ElevationProfileDrawerProps) {
  const walkDuration = profile
    ? formatWalkDuration(profile.walking.walkHours, profile.walking.walkDays)
    : null;
  const isDescent = profile ? profile.elevationDiffMeters < 0 : false;
  const isClimb = profile ? profile.elevationDiffMeters > 0 : false;

  return (
    <section
      aria-label="지형 단면도 및 도보 거리 계산기"
      className="glass-panel apple-enter flex w-full flex-col overflow-hidden rounded-t-3xl text-[#f5f5f7] md:rounded-3xl"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Mountain className="h-4 w-4 shrink-0 text-[#e5b869]" aria-hidden="true" />
          <h2 className="truncate font-serif text-[16px] font-semibold text-[#f5f5f7]">
            지형 단면도 · 도보 거리
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onFitRoute}
            disabled={!profile}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Maximize2 className="h-3 w-3 text-[#e5b869]" aria-hidden="true" />
            <span className="hidden sm:inline">경로 전체 보기</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="지형 단면도 닫기"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Body — balanced compact spacing to prevent clipping at 720–800px height */}
      <div className="thin-scroll flex max-h-[68vh] flex-col gap-2.5 overflow-y-auto px-5 py-3">
        {/* Preset pills & From/To selector row */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="인기 비교 구간">
          {POPULAR_COMPARE_PAIRS.map((preset) => {
            const isActive = preset.fromId === fromId && preset.toId === toId;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.subtitle}
                onClick={() => onChangePair(preset.fromId, preset.toId)}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? 'bg-white/[0.2] text-[#f5f5f7]'
                    : 'bg-white/[0.05] text-[#a1a1a6] hover:bg-white/[0.1] hover:text-[#f5f5f7]'
                }`}
              >
                {preset.labelKo}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <select
            value={fromId}
            onChange={(e) => onChangePair(e.target.value, toId)}
            aria-label="출발 지명 선택"
            className="glass-well h-8 w-full cursor-pointer rounded-xl px-2.5 text-[12px] font-medium text-[#f5f5f7] outline-none transition focus:bg-white/[0.09] focus:ring-1 focus:ring-[#e5b869]/50"
          >
            {places.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#18181c] text-[#f5f5f7]">
                출발 · {p.nameKo} ({formatSignedMeters(p.elevationMeters)})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSwap}
            title="출발과 도착 바꾸기"
            aria-label="출발과 도착 지명 교체"
            className="glass-well flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#e5b869] transition hover:bg-white/[0.12]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <select
            value={toId}
            onChange={(e) => onChangePair(fromId, e.target.value)}
            aria-label="도착 지명 선택"
            className="glass-well h-8 w-full cursor-pointer rounded-xl px-2.5 text-[12px] font-medium text-[#f5f5f7] outline-none transition focus:bg-white/[0.09] focus:ring-1 focus:ring-[#7cc4a6]/50"
          >
            {places.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#18181c] text-[#f5f5f7]">
                도착 · {p.nameKo} ({formatSignedMeters(p.elevationMeters)})
              </option>
            ))}
          </select>
        </div>

        {profile ? (
          <>
            <ElevationSvgChart profile={profile} onHoverPoint={onHoverPoint} />

            {/* Clean Apple Fitness-style 4-metric strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="glass-well rounded-2xl px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] text-[#8e8e93]">
                  <Ruler className="h-3 w-3" aria-hidden="true" />
                  <span>직선 거리</span>
                </div>
                <p className="mt-0.5 text-[14px] font-semibold text-[#f5f5f7] tabular-nums">
                  {profile.walking.straightKm.toFixed(1)} km
                </p>
              </div>

              <div className="glass-well rounded-2xl px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] text-[#8e8e93]">
                  <Footprints className="h-3 w-3 text-[#e5b869]" aria-hidden="true" />
                  <span>예상 도보 거리</span>
                </div>
                <p className="mt-0.5 text-[14px] font-semibold text-[#f5f5f7] tabular-nums">
                  약 {profile.walking.walkKm.toFixed(1)} km
                </p>
              </div>

              <div className="glass-well rounded-2xl px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] text-[#8e8e93]">
                  {isDescent ? (
                    <TrendingDown className="h-3 w-3 text-[#74b9e8]" aria-hidden="true" />
                  ) : isClimb ? (
                    <TrendingUp className="h-3 w-3 text-[#7cc4a6]" aria-hidden="true" />
                  ) : (
                    <Mountain className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>고도 변화</span>
                </div>
                <p
                  className={`mt-0.5 text-[14px] font-semibold tabular-nums ${
                    isDescent
                      ? 'text-[#b7dbf4]'
                      : isClimb
                        ? 'text-[#bfe4d4]'
                        : 'text-[#f5f5f7]'
                  }`}
                >
                  {formatSignedMeters(profile.elevationDiffMeters)}
                </p>
              </div>

              <div className="glass-well rounded-2xl px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] text-[#8e8e93]">
                  <Clock className="h-3 w-3 text-[#e5b869]" aria-hidden="true" />
                  <span>예상 도보 시간</span>
                </div>
                <p className="mt-0.5 text-[14px] font-semibold text-[#f0d095] tabular-nums">
                  {walkDuration?.primary}
                </p>
              </div>
            </div>

            {/* Compact unclipped Korea comparison row */}
            <div className="flex flex-col gap-0.5 border-l-2 border-[#e5b869]/55 pl-3 text-[11.5px] leading-snug text-[#d1d1d6] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
              <span>
                <strong className="font-medium text-[#e5b869]">거리</strong>{' '}
                {profile.comparison.distanceCompare}
              </span>
              <span className="hidden text-[#48484a] sm:inline">·</span>
              <span>
                <strong className="font-medium text-[#e5b869]">고도</strong>{' '}
                {profile.comparison.elevationCompare}
              </span>
            </div>
          </>
        ) : (
          <div className="glass-well rounded-2xl px-4 py-6 text-center text-xs text-[#8e8e93]">
            출발·도착 지명을 선택하면 지형 단면도와 도보 시간이 표시됩니다.
          </div>
        )}
      </div>
    </section>
  );
}
