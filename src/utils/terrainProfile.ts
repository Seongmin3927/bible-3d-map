import type { Map as MapLibreMap } from 'maplibre-gl';
import type {
  BiblePlace,
  ComparePairPreset,
  ElevationPoint,
  KoreaComparison,
  TerrainProfileResult,
  WalkingStats,
} from '../types/bibleMap';

const EARTH_RADIUS_KM = 6371.0088;
const DETOUR_FACTOR = 1.25;
const WALKING_SPEED_KMH = 4.2;
const NAISMITH_GAIN_METERS_PER_HOUR = 600;
const WALKING_HOURS_PER_DAY = 7;

export const POPULAR_COMPARE_PAIRS: readonly ComparePairPreset[] = [
  {
    id: 'jerusalem-jericho',
    fromId: 'jerusalem',
    toId: 'jericho',
    labelKo: '선한 사마리아인 하강길',
    subtitle: '해발 +750m → 해저 -258m, 1,008m 수직 하강',
  },
  {
    id: 'nazareth-bethlehem',
    fromId: 'nazareth',
    toId: 'bethlehem',
    labelKo: '성탄 여정 길',
    subtitle: '만삭으로 걸은 갈릴리→유다 산지 길',
  },
  {
    id: 'galilee-jerusalem',
    fromId: 'sea-of-galilee',
    toId: 'jerusalem',
    labelKo: '순례자의 길',
    subtitle: '갈릴리 호수에서 성전산으로 올라가는 길',
  },
  {
    id: 'hermon-deadsea',
    fromId: 'mount-hermon',
    toId: 'dead-sea',
    labelKo: '최고봉에서 최저점',
    subtitle: '이스라엘 수직 지형의 극적인 낙차',
  },
];

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two [lng, lat] points.
 */
export function haversineDistanceKm(
  a: [number, number],
  b: [number, number],
): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;

  if (lng1 === lng2 && lat1 === lat2) {
    return 0;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const radLat1 = toRadians(lat1);
  const radLat2 = toRadians(lat2);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(radLat1) * Math.cos(radLat2) * sinHalfLng * sinHalfLng;
  const clamped = Math.min(1, Math.max(0, h));
  const c = 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));

  return EARTH_RADIUS_KM * c;
}

/**
 * Estimates ancient walking distance and duration using Naismith's rule.
 */
export function estimateWalkingStats(
  straightKm: number,
  gainMeters: number,
  lossMeters: number,
): WalkingStats {
  void lossMeters;
  const safeStraightKm = Math.max(0, straightKm);
  const safeGainMeters = Math.max(0, gainMeters);
  const walkKm = safeStraightKm * DETOUR_FACTOR;
  const walkHours =
    walkKm / WALKING_SPEED_KMH + safeGainMeters / NAISMITH_GAIN_METERS_PER_HOUR;
  const walkDays = Math.max(
    0.5,
    Math.round((walkHours / WALKING_HOURS_PER_DAY) * 2) / 2,
  );

  return {
    straightKm: safeStraightKm,
    walkKm,
    walkHours,
    walkDays,
  };
}

function formatRatio(value: number, reference: number): string {
  return (value / reference).toFixed(1);
}

/**
 * Builds relatable Korean distance and vertical-relief comparisons.
 */
export function buildKoreaComparison(
  straightKm: number,
  elevationDiffMeters: number,
): KoreaComparison {
  const absKm = Math.max(0, Math.abs(straightKm));
  let distanceCompare: string;

  if (absKm < 2) {
    distanceCompare = '여의도공원 종단(약 2km) 안팎의 짧은 거리';
  } else if (absKm < 10) {
    distanceCompare = '광화문~여의도(약 8km) 안팎의 도보권 거리';
  } else if (absKm < 24) {
    distanceCompare = '여의도~잠실(약 14km) 정도 거리';
  } else if (absKm < 48) {
    distanceCompare = '서울~수원(약 35km) 정도 거리';
  } else if (absKm < 72) {
    distanceCompare = '서울~평택(약 60km) 정도 거리';
  } else if (absKm < 112) {
    distanceCompare = '서울~천안(약 85km) 정도 거리';
  } else if (absKm < 190) {
    distanceCompare = '서울~대전(약 140km) 정도 거리';
  } else if (absKm < 285) {
    distanceCompare = '서울~대구(약 240km) 정도 거리';
  } else if (absKm < 390) {
    distanceCompare = '서울~부산(약 325km) 정도 거리';
  } else if (absKm < 650) {
    distanceCompare = '서울~제주(약 450km) 정도 거리';
  } else if (absKm < 1400) {
    distanceCompare = '서울~도쿄(약 1,150km) 정도 거리';
  } else {
    distanceCompare = '서울~홍콩(약 2,100km) 정도 거리';
  }

  const absDiff = Math.abs(Math.round(elevationDiffMeters));
  const direction =
    elevationDiffMeters > 0 ? '상승' : elevationDiffMeters < 0 ? '하강' : '';
  const lotteRatio = formatRatio(absDiff, 555);
  let elevationCompare: string;

  if (absDiff < 30) {
    elevationCompare = '남산(262m)의 1/10 미만으로 비교적 평탄한 고도 차이';
  } else if (absDiff < 400) {
    const namsanRatio = formatRatio(absDiff, 262);
    elevationCompare = `남산(262m) 약 ${namsanRatio}배 높이의 ${direction}`;
  } else if (absDiff < 700) {
    elevationCompare = `롯데월드타워(555m) 약 ${lotteRatio}배 높이의 ${direction}`;
  } else if (absDiff < 1300) {
    elevationCompare = `롯데월드타워(555m) 약 ${lotteRatio}배 · 북한산(836m)과 견주는 ${direction}`;
  } else if (absDiff < 2350) {
    const hallasanRatio = formatRatio(absDiff, 1947);
    elevationCompare = `한라산(1,947m) 약 ${hallasanRatio}배 · 롯데월드타워(555m) 약 ${lotteRatio}배 ${direction}`;
  } else {
    const baekduRatio = formatRatio(absDiff, 2744);
    elevationCompare = `백두산(2,744m) 약 ${baekduRatio}배 · 롯데월드타워(555m) 약 ${lotteRatio}배 ${direction}`;
  }

  return {
    distanceCompare,
    elevationCompare,
  };
}

function queryElevationSafe(
  map: MapLibreMap | null,
  lng: number,
  lat: number,
): number | null {
  if (!map || typeof map.queryTerrainElevation !== 'function') {
    return null;
  }

  try {
    // MapLibre GL v5 queryTerrainElevation(lngLatLike) takes 1 argument and
    // returns elevation multiplied by terrain.exaggeration, so normalize back
    // to true meters when exaggeration is active.
    const rawValue = map.queryTerrainElevation([lng, lat]);
    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      const exaggeration =
        typeof map.getTerrain === 'function'
          ? map.getTerrain()?.exaggeration
          : undefined;
      if (
        typeof exaggeration === 'number' &&
        Number.isFinite(exaggeration) &&
        exaggeration > 0
      ) {
        return rawValue / exaggeration;
      }
      return rawValue;
    }
  } catch {
    // Ignore terrain query errors when style/DEM tiles are not ready.
  }

  return null;
}

/**
 * Samples a terrain elevation profile between two places.
 * Uses live MapLibre DEM terrain queries when available, interpolating any
 * unloaded tiles cleanly between valid samples (or place reference elevations).
 */
export function sampleTerrainProfile(
  map: MapLibreMap | null,
  fromPlace: BiblePlace,
  toPlace: BiblePlace,
  sampleCount = 28,
): TerrainProfileResult {
  const count = Math.max(2, Math.floor(sampleCount));
  const straightKm = haversineDistanceKm(
    [fromPlace.lng, fromPlace.lat],
    [toPlace.lng, toPlace.lat],
  );

  const rawSamples: Array<{
    index: number;
    distanceKm: number;
    lng: number;
    lat: number;
    elevation: number | null;
  }> = [];

  const validIndices: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const lng = fromPlace.lng + (toPlace.lng - fromPlace.lng) * t;
    const lat = fromPlace.lat + (toPlace.lat - fromPlace.lat) * t;
    const distanceKm = straightKm * t;
    const liveElevation = queryElevationSafe(map, lng, lat);

    if (liveElevation !== null) {
      validIndices.push(i);
    }

    rawSamples.push({
      index: i,
      distanceKm,
      lng,
      lat,
      elevation: liveElevation,
    });
  }

  // Guard unloaded DEM returning flat 0m across non-sea-level endpoints.
  let effectiveValidIndices = validIndices;
  if (
    validIndices.length > 0 &&
    Math.max(
      Math.abs(fromPlace.elevationMeters),
      Math.abs(toPlace.elevationMeters),
    ) > 30 &&
    validIndices.every((idx) => Math.abs(rawSamples[idx].elevation ?? 0) < 0.01)
  ) {
    effectiveValidIndices = [];
    for (const idx of validIndices) {
      rawSamples[idx].elevation = null;
    }
  }

  const usedLiveTerrainCount = effectiveValidIndices.length;
  const resolvedElevations: number[] = new Array<number>(count);

  if (usedLiveTerrainCount === 0) {
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      resolvedElevations[i] =
        fromPlace.elevationMeters +
        (toPlace.elevationMeters - fromPlace.elevationMeters) * t;
    }
  } else {
    for (const validIdx of effectiveValidIndices) {
      resolvedElevations[validIdx] = rawSamples[validIdx].elevation as number;
    }

    const firstValid = effectiveValidIndices[0];
    if (firstValid > 0) {
      const endElev = resolvedElevations[firstValid];
      for (let i = 0; i < firstValid; i += 1) {
        const t = i / firstValid;
        resolvedElevations[i] =
          fromPlace.elevationMeters + (endElev - fromPlace.elevationMeters) * t;
      }
    }

    for (let v = 0; v < effectiveValidIndices.length - 1; v += 1) {
      const leftIdx = effectiveValidIndices[v];
      const rightIdx = effectiveValidIndices[v + 1];
      const leftElev = resolvedElevations[leftIdx];
      const rightElev = resolvedElevations[rightIdx];
      const span = rightIdx - leftIdx;

      for (let i = leftIdx + 1; i < rightIdx; i += 1) {
        const t = (i - leftIdx) / span;
        resolvedElevations[i] = leftElev + (rightElev - leftElev) * t;
      }
    }

    const lastValid = effectiveValidIndices[effectiveValidIndices.length - 1];
    if (lastValid < count - 1) {
      const startElev = resolvedElevations[lastValid];
      const span = count - 1 - lastValid;
      for (let i = lastValid + 1; i < count; i += 1) {
        const t = (i - lastValid) / span;
        resolvedElevations[i] =
          startElev + (toPlace.elevationMeters - startElev) * t;
      }
    }
  }

  let minElevationMeters = Number.POSITIVE_INFINITY;
  let maxElevationMeters = Number.NEGATIVE_INFINITY;
  let gainMeters = 0;
  let lossMeters = 0;

  const points: ElevationPoint[] = rawSamples.map((sample, i) => {
    const elevationMeters = Math.round(resolvedElevations[i]);
    if (elevationMeters < minElevationMeters) {
      minElevationMeters = elevationMeters;
    }
    if (elevationMeters > maxElevationMeters) {
      maxElevationMeters = elevationMeters;
    }
    if (i > 0) {
      const delta = elevationMeters - Math.round(resolvedElevations[i - 1]);
      if (delta > 0) {
        gainMeters += delta;
      } else if (delta < 0) {
        lossMeters += Math.abs(delta);
      }
    }

    return {
      index: sample.index,
      distanceKm: sample.distanceKm,
      lng: sample.lng,
      lat: sample.lat,
      elevationMeters,
      sampledFromTerrain: sample.elevation !== null,
    };
  });

  const elevationDiffMeters =
    toPlace.elevationMeters - fromPlace.elevationMeters;
  const walking = estimateWalkingStats(straightKm, gainMeters, lossMeters);
  const comparison = buildKoreaComparison(straightKm, elevationDiffMeters);

  return {
    fromPlace,
    toPlace,
    points,
    minElevationMeters,
    maxElevationMeters,
    elevationDiffMeters,
    gainMeters,
    lossMeters,
    walking,
    comparison,
    usedLiveTerrainCount,
  };
}
