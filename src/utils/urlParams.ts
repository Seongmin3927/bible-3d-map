const MAX_PLACE_ID_LENGTH = 64;
const PLACE_ID_PATTERN = /^[a-z0-9-]+$/;

function normalizeValidId(
  raw: string | null | undefined,
  validIds: ReadonlySet<string>,
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const candidate = raw.trim().toLowerCase();
  if (
    candidate.length === 0 ||
    candidate.length > MAX_PLACE_ID_LENGTH ||
    !PLACE_ID_PATTERN.test(candidate)
  ) {
    return null;
  }
  return validIds.has(candidate) ? candidate : null;
}

/**
 * Safely parses and validates the `?place=` query parameter against a whitelist of known place IDs.
 * Returns `null` for missing, empty, malformed, oversized, or disallowed values.
 */
export function parsePlaceIdFromSearch(
  search: string,
  validIds: ReadonlySet<string>,
): string | null {
  if (!search || typeof search !== 'string') {
    return null;
  }

  let raw: string | null = null;
  try {
    const normalizedSearch = search.startsWith('?') ? search : `?${search}`;
    const params = new URLSearchParams(normalizedSearch);
    raw = params.get('place');
  } catch {
    return null;
  }

  return normalizeValidId(raw, validIds);
}

export interface ParsedRoute {
  placeId: string | null;
  tourId: string | null;
  customParam: string | null;
}

/**
 * Parses clean paths (`/place/:id`, `/journey/:id`) as well as legacy query
 * parameters (`?place=:id`, `?journey=:id`, `?custom=...`).
 */
export function parseRouteFromLocation(
  pathname: string,
  search: string,
  validPlaceIds: ReadonlySet<string>,
  validTourIds: ReadonlySet<string>,
): ParsedRoute {
  let placeId: string | null = null;
  let tourId: string | null = null;
  let customParam: string | null = null;

  if (typeof pathname === 'string') {
    const placeMatch = /^\/place\/([^/]+)\/?$/i.exec(pathname.trim());
    if (placeMatch) {
      try {
        placeId = normalizeValidId(decodeURIComponent(placeMatch[1]), validPlaceIds);
      } catch {
        placeId = null;
      }
    }
    const journeyMatch = /^\/journey\/([^/]+)\/?$/i.exec(pathname.trim());
    if (journeyMatch) {
      try {
        tourId = normalizeValidId(decodeURIComponent(journeyMatch[1]), validTourIds);
      } catch {
        tourId = null;
      }
    }
  }

  if (typeof search === 'string' && search.length > 0) {
    try {
      const normalizedSearch = search.startsWith('?') ? search : `?${search}`;
      const params = new URLSearchParams(normalizedSearch);
      if (!placeId) {
        placeId = normalizeValidId(params.get('place'), validPlaceIds);
      }
      if (!tourId) {
        tourId = normalizeValidId(params.get('journey'), validTourIds);
      }
      const rawCustom = params.get('custom');
      if (rawCustom && rawCustom.length <= 1800) {
        customParam = rawCustom;
      }
    } catch {
      // Ignore malformed query string
    }
  }

  return { placeId, tourId, customParam };
}

/**
 * Safely constructs a clean shareable URL `${origin}/place/${placeId}` (never `/place/old?place=new`).
 */
export function buildPlaceShareUrl(
  originOrUrl: string,
  placeId: string,
): string {
  const normalizedId = placeId.trim().toLowerCase();
  const safeId =
    normalizedId.length > 0 &&
    normalizedId.length <= MAX_PLACE_ID_LENGTH &&
    PLACE_ID_PATTERN.test(normalizedId)
      ? normalizedId
      : '';

  try {
    const url = new URL(originOrUrl);
    return safeId ? `${url.origin}/place/${safeId}` : `${url.origin}/`;
  } catch {
    return safeId ? `/place/${safeId}` : '/';
  }
}

/**
 * Safely constructs a clean shareable URL `${origin}/journey/${tourId}`.
 */
export function buildJourneyShareUrl(
  originOrUrl: string,
  tourId: string,
): string {
  const normalizedId = tourId.trim().toLowerCase();
  const safeId =
    normalizedId.length > 0 &&
    normalizedId.length <= MAX_PLACE_ID_LENGTH &&
    PLACE_ID_PATTERN.test(normalizedId)
      ? normalizedId
      : '';

  try {
    const url = new URL(originOrUrl);
    return safeId ? `${url.origin}/journey/${safeId}` : `${url.origin}/`;
  } catch {
    return safeId ? `/journey/${safeId}` : '/';
  }
}

/**
 * Safely updates the browser address bar to clean `/place/:id`, `/journey/:id`, or `/`.
 * Guards against SSR environments and restricted history APIs (e.g., sandboxed iframes).
 */
export function syncRouteInUrl(route: {
  placeId?: string | null;
  tourId?: string | null;
}): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) {
    return;
  }

  try {
    let nextPath = '/';
    if (route.tourId) {
      const normalized = route.tourId.trim().toLowerCase();
      if (normalized.length > 0 && normalized.length <= MAX_PLACE_ID_LENGTH && PLACE_ID_PATTERN.test(normalized)) {
        nextPath = `/journey/${normalized}`;
      }
    } else if (route.placeId) {
      const normalized = route.placeId.trim().toLowerCase();
      if (normalized.length > 0 && normalized.length <= MAX_PLACE_ID_LENGTH && PLACE_ID_PATTERN.test(normalized)) {
        nextPath = `/place/${normalized}`;
      }
    }

    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextPath !== currentRelative) {
      window.history.replaceState(window.history.state, '', nextPath);
    }
  } catch {
    // Ignore history API errors in restricted environments
  }
}

export function syncPlaceParamInUrl(placeId: string | null): void {
  syncRouteInUrl({ placeId });
}
