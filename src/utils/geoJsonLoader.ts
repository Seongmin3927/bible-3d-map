const geoJsonCache = new Map<string, GeoJSON.FeatureCollection>();

/**
 * Fetches and caches a GeoJSON FeatureCollection safely.
 * Guards against non-OK HTTP statuses, SPA HTML fallback pages, and invalid root types.
 */
export async function loadGeoJson(url: string): Promise<GeoJSON.FeatureCollection> {
  const cached = geoJsonCache.get(url);
  if (cached) return cached;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${url}`);
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    throw new Error(`Unexpected HTML fallback for ${url}`);
  }
  const data = (await res.json()) as unknown;
  if (
    !data ||
    typeof data !== 'object' ||
    (data as { type?: unknown }).type !== 'FeatureCollection' ||
    !Array.isArray((data as { features?: unknown }).features)
  ) {
    throw new Error(`Invalid GeoJSON FeatureCollection at ${url}`);
  }

  const fc = data as GeoJSON.FeatureCollection;
  geoJsonCache.set(url, fc);
  return fc;
}

export function clearGeoJsonCache(): void {
  geoJsonCache.clear();
}
