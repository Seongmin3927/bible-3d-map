const MAX_PLACE_ID_LENGTH = 64;
const PLACE_ID_PATTERN = /^[a-z0-9-]+$/;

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

  if (!raw) {
    return null;
  }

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
 * Safely constructs a shareable URL containing `?place={placeId}` using URLSearchParams.
 */
export function buildPlaceShareUrl(
  originAndPath: string,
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
    const url = new URL(originAndPath);
    if (safeId) {
      url.searchParams.set('place', safeId);
    } else {
      url.searchParams.delete('place');
    }
    return url.toString();
  } catch {
    const [withoutHash, hash] = originAndPath.split('#', 2);
    const [base, existingQuery = ''] = withoutHash.split('?', 2);
    const params = new URLSearchParams(existingQuery);
    if (safeId) {
      params.set('place', safeId);
    } else {
      params.delete('place');
    }
    const query = params.toString();
    const hashSuffix = hash !== undefined ? `#${hash}` : '';
    return query ? `${base}?${query}${hashSuffix}` : `${base}${hashSuffix}`;
  }
}

/**
 * Safely updates the `?place=` query parameter in the browser address bar without navigation.
 * Guards against SSR environments and restricted history APIs (e.g., sandboxed iframes).
 */
export function syncPlaceParamInUrl(placeId: string | null): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) {
    return;
  }

  try {
    const url = new URL(window.location.href);
    if (placeId) {
      const normalized = placeId.trim().toLowerCase();
      if (
        normalized.length > 0 &&
        normalized.length <= MAX_PLACE_ID_LENGTH &&
        PLACE_ID_PATTERN.test(normalized)
      ) {
        url.searchParams.set('place', normalized);
      } else {
        url.searchParams.delete('place');
      }
    } else {
      url.searchParams.delete('place');
    }

    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(window.history.state, '', nextRelative);
    }
  } catch {
    // Ignore history API errors in restricted environments
  }
}
