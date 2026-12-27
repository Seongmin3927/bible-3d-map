import { useId } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Footprints,
  Maximize2,
  Mountain,
  Ruler,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { BiblePlace, TerrainProfileResult } from '../../types/bibleMap';
import { POPULAR_COMPARE_PAIRS } from '../../utils/terrainProfile';

export interface ElevationProfileDrawerProps {
  places: readonly BiblePlace[];
  fromId: string;
  toId: string;
  profile: TerrainProfileResult | null;
  onChangePair: (fromId: string, toId: string) => void;
  onSwap: () => void;
  onFitRoute: () => void;
  onClose: () => void;
}

const SVG_WIDTH = 600;
const SVG_HEIGHT = 188;
const PAD_LEFT = 46;
const PAD_RIGHT = 24;
const PAD_TOP = 24;
const PAD_BOTTOM = 30;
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
      secondary: `총 약 ${hours.toFixed(1)}시간 (하루 7시간 기준)`,
    };
  }
  return {
    primary: `약 ${hours.toFixed(1)}시간`,
    secondary: `하루 도보 환산 약 ${days % 1 === 0 ? days.toFixed(0) : days.toFixed(1)}일`,
  };
}

function ElevationSvgChart({ profile }: { profile: TerrainProfileResult }) {
  const gradientId = useId();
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
  const padY = span * 0.14;
  const chartMin = rawMin - padY * 0.65;
  const chartMax = rawMax + padY;
  const chartSpan = Math.max(1, chartMax - chartMin);

  const totalDist = Math.max(0.01, profile.walking.straightKm);
  const xFor = (distKm: number) =>
    PAD_LEFT + (distKm / totalDist) * PLOT_WIDTH;
  const yFor = (elev: number) =>
    PAD_TOP + (1 - (elev - chartMin) / chartSpan) * PLOT_HEIGHT;

  const lineCoords = points.map((pt) => `${xFor(pt.distanceKm).toFixed(1)},${yFor(pt.elevationMeters).toFixed(1)}`);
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

  const showPeakLabel =
    peakPt.index > 2 &&
    peakPt.index < points.length - 3 &&
    peakPt.elevationMeters > Math.max(startPt.elevationMeters, endPt.elevationMeters) + 25;
  const showTroughLabel =
    troughPt.index > 2 &&
    troughPt.index < points.length - 3 &&
    troughPt.elevationMeters < Math.min(startPt.elevationMeters, endPt.elevationMeters) - 25;

  const midElev = Math.round((chartMin + chartMax) / 2);

  return (
    <div className="rounded-xl border border-stone-800/80 bg-stone-900/75 p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-semibold tracking-wide text-stone-300">
          직선 지형 단면 (최고 {formatSignedMeters(maxElevationMeters)} · 최저{' '}
          {formatSignedMeters(minElevationMeters)})
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
            profile.usedLiveTerrainCount > 0
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
          }`}
        >
          {profile.usedLiveTerrainCount > 0
            ? `DEM 실시간 반영 (${profile.usedLiveTerrainCount}/${points.length})`
            : '기준 고도 보간 추정'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`${fromPlace.nameKo}에서 ${toPlace.nameKo}까지 지형 단면도. 최고 ${formatSignedMeters(maxElevationMeters)}, 최저 ${formatSignedMeters(minElevationMeters)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.48" />
            <stop offset="65%" stopColor="#d97706" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1c1917" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal subtle grid lines */}
        {[rawMax, midElev, rawMin].map((elev, idx) => {
          const y = yFor(elev);
          return (
            <g key={`${idx}-${elev}`}>
              <line
                x1={PAD_LEFT}
                y1={y}
                x2={SVG_WIDTH - PAD_RIGHT}
                y2={y}
                stroke="rgba(168, 162, 158, 0.16)"
                strokeWidth="1"
              />
              <text
                x={PAD_LEFT - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-stone-500 text-[9.5px] tabular-nums"
              >
                {elev > 0 ? `+${Math.round(elev)}` : Math.round(elev)}m
              </text>
            </g>
          );
        })}

        {/* Baseline axis */}
        <line
          x1={PAD_LEFT}
          y1={baselineY}
          x2={SVG_WIDTH - PAD_RIGHT}
          y2={baselineY}
          stroke="rgba(120, 113, 108, 0.45)"
          strokeWidth="1"
        />

        {/* Sea level reference line (0m) */}
        {showSeaLevel && (
          <g>
            <line
              x1={PAD_LEFT}
              y1={seaLevelY}
              x2={SVG_WIDTH - PAD_RIGHT}
              y2={seaLevelY}
              stroke="#38bdf8"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
            <rect
              x={SVG_WIDTH - PAD_RIGHT - 62}
              y={seaLevelY - 14}
              width="60"
              height="14"
              rx="4"
              fill="rgba(12, 74, 110, 0.85)"
              stroke="rgba(56, 189, 248, 0.5)"
              strokeWidth="0.8"
            />
            <text
              x={SVG_WIDTH - PAD_RIGHT - 32}
              y={seaLevelY - 4}
              textAnchor="middle"
              className="fill-sky-200 text-[9px] font-semibold"
            >
              해수면 0m
            </text>
          </g>
        )}

        {/* Filled terrain profile */}
        <path d={areaPath} fill={`url(#${gradientId})`} />

        {/* Terrain ridge line */}
        <path
          d={linePath}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Optional intermediate peak / trough annotations */}
        {showPeakLabel && (
          <g>
            <circle
              cx={xFor(peakPt.distanceKm)}
              cy={yFor(peakPt.elevationMeters)}
              r="3.2"
              fill="#fde68a"
              stroke="#0c0a09"
              strokeWidth="1.2"
            />
            <text
              x={xFor(peakPt.distanceKm)}
              y={Math.max(12, yFor(peakPt.elevationMeters) - 8)}
              textAnchor="middle"
              className="fill-amber-200 text-[9.5px] font-semibold tabular-nums"
            >
              최고 {formatSignedMeters(peakPt.elevationMeters)}
            </text>
          </g>
        )}

        {showTroughLabel && (
          <g>
            <circle
              cx={xFor(troughPt.distanceKm)}
              cy={yFor(troughPt.elevationMeters)}
              r="3.2"
              fill="#7dd3fc"
              stroke="#0c0a09"
              strokeWidth="1.2"
            />
            <text
              x={xFor(troughPt.distanceKm)}
              y={Math.min(baselineY - 6, yFor(troughPt.elevationMeters) + 14)}
              textAnchor="middle"
              className="fill-sky-200 text-[9.5px] font-semibold tabular-nums"
            >
              최저 {formatSignedMeters(troughPt.elevationMeters)}
            </text>
          </g>
        )}

        {/* Start & end markers */}
        <g>
          <circle
            cx={startX}
            cy={startY}
            r="5"
            fill="#fbbf24"
            stroke="#0c0a09"
            strokeWidth="2"
          />
          <text
            x={startX + 4}
            y={Math.max(13, startY - 9)}
            textAnchor="start"
            className="fill-amber-100 text-[10px] font-bold tabular-nums"
          >
            {formatSignedMeters(fromPlace.elevationMeters)}
          </text>
        </g>

        <g>
          <circle
            cx={endX}
            cy={endY}
            r="5"
            fill="#34d399"
            stroke="#0c0a09"
            strokeWidth="2"
          />
          <text
            x={endX - 4}
            y={
              showSeaLevel && toPlace.elevationMeters < 0 && endY - seaLevelY < 26
                ? Math.min(baselineY - 4, endY + 15)
                : Math.max(13, endY - 9)
            }
            textAnchor="end"
            className="fill-emerald-200 text-[10px] font-bold tabular-nums"
          >
            {formatSignedMeters(toPlace.elevationMeters)}
          </text>
        </g>

        {/* Bottom place & distance labels */}
        <text
          x={PAD_LEFT}
          y={SVG_HEIGHT - 10}
          textAnchor="start"
          className="fill-amber-200 text-[10.5px] font-semibold"
        >
          {fromPlace.nameKo} (0km)
        </text>
        <text
          x={PAD_LEFT + PLOT_WIDTH / 2}
          y={SVG_HEIGHT - 10}
          textAnchor="middle"
          className="fill-stone-500 text-[9.5px] tabular-nums"
        >
          {(profile.walking.straightKm / 2).toFixed(1)}km
        </text>
        <text
          x={SVG_WIDTH - PAD_RIGHT}
          y={SVG_HEIGHT - 10}
          textAnchor="end"
          className="fill-emerald-200 text-[10.5px] font-semibold"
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
      className="flex w-full flex-col overflow-hidden rounded-t-2xl border border-stone-700/65 bg-stone-950/90 text-stone-100 shadow-2xl backdrop-blur-md md:rounded-2xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-stone-800/85 px-4 pt-3 pb-2.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Mountain className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <h2 className="font-serif text-base font-bold tracking-tight text-amber-200 sm:text-lg">
              지형 단면도 · 도보 거리
            </h2>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-400">
            두 성경 지명 사이의 실제 고도 낙차와 고대 도보 시간을 한눈에 비교합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="지형 단면도 닫기"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-stone-700/70 bg-stone-900/70 text-stone-300 transition hover:border-amber-400/50 hover:text-amber-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="thin-scroll flex max-h-[62vh] flex-col gap-3 overflow-y-auto px-4 py-3 sm:px-5">
        {/* Popular preset chips */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="인기 비교 구간">
          {POPULAR_COMPARE_PAIRS.map((preset) => {
            const isActive =
              preset.fromId === fromId && preset.toId === toId;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.subtitle}
                onClick={() => onChangePair(preset.fromId, preset.toId)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? 'border-amber-400/70 bg-amber-400/20 text-amber-100 shadow-sm'
                    : 'border-stone-700/70 bg-stone-900/70 text-stone-300 hover:border-amber-400/45 hover:text-amber-100'
                }`}
              >
                {preset.labelKo}
              </button>
            );
          })}
        </div>

        {/* From / Swap / To selector row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold tracking-wide text-amber-300/90">
              출발
            </span>
            <select
              value={fromId}
              onChange={(e) => onChangePair(e.target.value, toId)}
              aria-label="출발 지명 선택"
              className="w-full rounded-lg border border-stone-700/80 bg-stone-900/90 px-2.5 py-1.5 text-xs font-medium text-stone-100 outline-none transition focus:border-amber-400/70"
            >
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameKo} ({formatSignedMeters(p.elevationMeters)})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onSwap}
            title="출발과 도착 바꾸기"
            aria-label="출발과 도착 지명 교체"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-stone-700/80 bg-stone-900/90 text-amber-300 transition hover:border-amber-400/60 hover:bg-amber-400/15"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold tracking-wide text-emerald-300/90">
              도착
            </span>
            <select
              value={toId}
              onChange={(e) => onChangePair(fromId, e.target.value)}
              aria-label="도착 지명 선택"
              className="w-full rounded-lg border border-stone-700/80 bg-stone-900/90 px-2.5 py-1.5 text-xs font-medium text-stone-100 outline-none transition focus:border-emerald-400/70"
            >
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameKo} ({formatSignedMeters(p.elevationMeters)})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* SVG Elevation Profile + Stats */}
        {profile ? (
          <>
            <ElevationSvgChart profile={profile} />

            {/* 4-cell summary metrics */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-stone-800/80 bg-stone-900/70 px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] font-medium text-stone-400">
                  <Ruler className="h-3 w-3 text-stone-400" aria-hidden="true" />
                  <span>직선 거리</span>
                </div>
                <p className="mt-1 text-sm font-bold text-stone-100 tabular-nums">
                  {profile.walking.straightKm.toFixed(1)} km
                </p>
              </div>

              <div className="rounded-xl border border-stone-800/80 bg-stone-900/70 px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] font-medium text-stone-400">
                  <Footprints className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  <span>예상 도보 거리</span>
                </div>
                <p className="mt-1 text-sm font-bold text-amber-100 tabular-nums">
                  약 {profile.walking.walkKm.toFixed(1)} km
                </p>
                <p className="text-[10px] text-stone-500">고대 산길 ×1.25</p>
              </div>

              <div className="rounded-xl border border-stone-800/80 bg-stone-900/70 px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] font-medium text-stone-400">
                  {isDescent ? (
                    <TrendingDown className="h-3 w-3 text-sky-300" aria-hidden="true" />
                  ) : isClimb ? (
                    <TrendingUp className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Mountain className="h-3 w-3 text-stone-400" aria-hidden="true" />
                  )}
                  <span>고도 변화</span>
                </div>
                <p
                  className={`mt-1 text-sm font-bold tabular-nums ${
                    isDescent
                      ? 'text-sky-200'
                      : isClimb
                        ? 'text-emerald-200'
                        : 'text-stone-100'
                  }`}
                >
                  {formatSignedMeters(profile.elevationDiffMeters)}
                </p>
                <p className="text-[10px] text-stone-500 tabular-nums">
                  누적 +{profile.gainMeters} / -{profile.lossMeters}m
                </p>
              </div>

              <div className="rounded-xl border border-stone-800/80 bg-stone-900/70 px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] font-medium text-stone-400">
                  <Clock className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  <span>예상 도보 시간</span>
                </div>
                <p className="mt-1 text-sm font-bold text-amber-200 tabular-nums">
                  {walkDuration?.primary}
                </p>
                <p className="truncate text-[10px] text-stone-500">
                  {walkDuration?.secondary}
                </p>
              </div>
            </div>

            {/* Youth / Korea relatable comparison card */}
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>청년·청소년 한국 체감 비교</span>
              </div>
              <div className="mt-1.5 flex flex-col gap-1 text-xs leading-relaxed text-amber-50/95">
                <p>
                  <span className="font-semibold text-amber-300">거리:</span>{' '}
                  {profile.comparison.distanceCompare}
                </p>
                <p>
                  <span className="font-semibold text-amber-300">고도:</span>{' '}
                  {profile.comparison.elevationCompare}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-stone-800/80 bg-stone-900/60 px-4 py-8 text-center text-xs text-stone-400">
            비교할 출발·도착 성경 지명을 선택하면 지형 단면도와 도보 시간이 표시됩니다.
          </div>
        )}
      </div>

      {/* Footer action */}
      <div className="border-t border-stone-800/85 bg-stone-950/80 px-4 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={onFitRoute}
          disabled={!profile}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-amber-400/20 px-4 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-400/30 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>경로 전체 3D로 보기</span>
        </button>
      </div>
    </section>
  );
}
