import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { LngLat } from '../../utils/routePathing';
import type { RoutePoint } from './RouteOverlayLayer';

export interface FirstPersonMinimapHandle {
  update: (point: LngLat, bearingDeg: number) => void;
}

export interface FirstPersonMinimapProps {
  points: readonly RoutePoint[];
  allSnappedCoords: readonly LngLat[];
  activeLegCoords: readonly LngLat[];
  initialPoint: LngLat | null;
  initialBearingDeg?: number;
  accentColor?: string;
  className?: string;
}

interface WaterwayGeom {
  kind: 'line' | 'polygon';
  coords: LngLat[];
}

// Built-in lightweight outlines for Sea of Galilee & Eastern Mediterranean coast
const GALILEE_OUTLINE: LngLat[] = [
  [35.53, 32.89],
  [35.63, 32.88],
  [35.65, 32.78],
  [35.58, 32.71],
  [35.52, 32.79],
  [35.53, 32.89],
];

const MEDITERRANEAN_COAST: LngLat[] = [
  [26.0, 38.0],
  [29.0, 37.0],
  [32.5, 36.4],
  [35.9, 36.4],
  [35.8, 35.5],
  [35.55, 34.4],
  [35.1, 33.1],
  [34.95, 32.65],
  [34.75, 32.0],
  [34.4, 31.45],
  [33.8, 31.15],
  [32.3, 31.25],
  [30.0, 31.2],
  [26.0, 31.8],
  [26.0, 38.0],
];

let cachedWaterwaysPromise: Promise<WaterwayGeom[]> | null = null;
let cachedWaterwaysSync: WaterwayGeom[] | null = null;

function isLngLatPair(raw: unknown): raw is LngLat {
  return (
    Array.isArray(raw) &&
    raw.length >= 2 &&
    typeof raw[0] === 'number' &&
    typeof raw[1] === 'number' &&
    Number.isFinite(raw[0]) &&
    Number.isFinite(raw[1])
  );
}

function loadWaterwaysForMinimap(): Promise<WaterwayGeom[]> {
  if (cachedWaterwaysSync) return Promise.resolve(cachedWaterwaysSync);
  if (cachedWaterwaysPromise) return cachedWaterwaysPromise;
  if (typeof fetch !== 'function') return Promise.resolve([]);

  cachedWaterwaysPromise = fetch('/data/geography/waterways.geojson')
    .then(async (res) => {
      if (!res.ok) return [];
      const data = (await res.json()) as {
        features?: Array<{
          geometry?: { type?: string; coordinates?: unknown };
        }>;
      };
      const out: WaterwayGeom[] = [];
      for (const feat of data.features ?? []) {
        const g = feat.geometry;
        if (!g) continue;
        if (g.type === 'LineString' && Array.isArray(g.coordinates)) {
          const coords = g.coordinates.filter(isLngLatPair).map((c) => [c[0], c[1]] as LngLat);
          if (coords.length >= 2) out.push({ kind: 'line', coords });
        } else if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
          const ring = (g.coordinates[0] as unknown[])
            .filter(isLngLatPair)
            .map((c) => [c[0], c[1]] as LngLat);
          if (ring.length >= 3) out.push({ kind: 'polygon', coords: ring });
        }
      }
      cachedWaterwaysSync = out;
      return out;
    })
    .catch(() => {
      cachedWaterwaysPromise = null;
      return [];
    });

  return cachedWaterwaysPromise;
}

/**
 * Ultra-lightweight North-Up circular 2D radar minimap (zero extra WebGL contexts).
 * Updates at 60fps via imperative ref handle so map/journey tracking causes 0 React re-renders.
 */
export const FirstPersonMinimap = forwardRef<FirstPersonMinimapHandle, FirstPersonMinimapProps>(
  function FirstPersonMinimap(
    {
      points,
      allSnappedCoords,
      activeLegCoords,
      initialPoint,
      initialBearingDeg = 0,
      accentColor = '#f59e0b',
      className = '',
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [waterways, setWaterways] = useState<WaterwayGeom[]>(() => cachedWaterwaysSync ?? []);
    const livePosRef = useRef<LngLat | null>(initialPoint);
    const liveBearingRef = useRef<number>(initialBearingDeg);
    const drawRef = useRef<(() => void) | null>(null);

    useEffect(() => {
      if (initialPoint) {
        livePosRef.current = initialPoint;
        liveBearingRef.current = initialBearingDeg;
        drawRef.current?.();
      }
    }, [initialPoint, initialBearingDeg]);

    useEffect(() => {
      if (cachedWaterwaysSync) return;
      let alive = true;
      void loadWaterwaysForMinimap().then((loaded) => {
        if (alive && loaded.length > 0) setWaterways(loaded);
      });
      return () => {
        alive = false;
      };
    }, []);

    useEffect(() => {
      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const size = Math.max(72, Math.round(rect.width || 112));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pxSize = Math.round(size * dpr);
        if (canvas.width !== pxSize || canvas.height !== pxSize) {
          canvas.width = pxSize;
          canvas.height = pxSize;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const r = size * 0.5;
        const cx = r;
        const cy = r;

        ctx.clearRect(0, 0, size, size);

        // Clip inside circular radar aperture
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
        ctx.clip();

        // Warm parchment-slate dark radar base
        const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        bgGrad.addColorStop(0, '#23201b');
        bgGrad.addColorStop(1, '#121318');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, size, size);

        // Compute geographic framing around entire journey bounds
        let minLng = Infinity;
        let maxLng = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;
        const fitSource =
          allSnappedCoords.length >= 2
            ? allSnappedCoords
            : points.map((p) => [p.lng, p.lat] as LngLat);
        for (const [lng, lat] of fitSource) {
          if (lng < minLng) minLng = lng;
          if (lng > maxLng) maxLng = lng;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
        if (!Number.isFinite(minLng)) {
          minLng = 34.8;
          maxLng = 35.8;
          minLat = 31.3;
          maxLat = 32.9;
        }

        const midLat = (minLat + maxLat) * 0.5;
        const cosLat = Math.max(0.3, Math.cos((midLat * Math.PI) / 180));
        const midLng = (minLng + maxLng) * 0.5;
        const spanX = Math.max(0.35, (maxLng - minLng) * cosLat) * 1.48;
        const spanY = Math.max(0.35, maxLat - minLat) * 1.48;
        const span = Math.max(spanX, spanY);
        const scale = (size * 0.88) / span;

        const project = (pt: LngLat): [number, number] => [
          cx + (pt[0] - midLng) * cosLat * scale,
          cy - (pt[1] - midLat) * scale,
        ];

        // Draw subtle Mediterranean, Galilee, Dead Sea & rivers
        const drawPoly = (ring: readonly LngLat[], fill: string) => {
          if (ring.length < 3) return;
          ctx.beginPath();
          ring.forEach((pt, idx) => {
            const [x, y] = project(pt);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
        };

        drawPoly(MEDITERRANEAN_COAST, 'rgba(34, 82, 122, 0.52)');
        drawPoly(GALILEE_OUTLINE, 'rgba(56, 132, 184, 0.65)');
        for (const w of waterways) {
          if (w.kind === 'polygon') {
            drawPoly(w.coords, 'rgba(38, 96, 140, 0.58)');
          } else {
            ctx.beginPath();
            w.coords.forEach((pt, idx) => {
              const [x, y] = project(pt);
              if (idx === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            });
            ctx.strokeStyle = 'rgba(72, 152, 206, 0.48)';
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }

        // Concentric radar hairlines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        // Full journey dashed line
        if (allSnappedCoords.length >= 2) {
          ctx.beginPath();
          allSnappedCoords.forEach((pt, idx) => {
            const [x, y] = project(pt);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(245, 198, 108, 0.48)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Active leg solid highlight
        if (activeLegCoords.length >= 2) {
          ctx.beginPath();
          activeLegCoords.forEach((pt, idx) => {
            const [x, y] = project(pt);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        // Tour stop dots
        for (const p of points) {
          const [x, y] = project([p.lng, p.lat]);
          ctx.beginPath();
          ctx.arc(x, y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 243, 199, 0.85)';
          ctx.fill();
        }

        // Live traveler position + North-Up viewing-direction FOV cone
        const cur = livePosRef.current;
        if (cur) {
          const [px, py] = project(cur);
          const bearingRad = ((liveBearingRef.current - 90) * Math.PI) / 180;
          const halfFov = 0.48; // ~55° total viewing wedge
          const coneLen = Math.max(18, r * 0.42);

          const coneGrad = ctx.createRadialGradient(px, py, 2, px, py, coneLen);
          coneGrad.addColorStop(0, 'rgba(245, 196, 92, 0.46)');
          coneGrad.addColorStop(1, 'rgba(245, 196, 92, 0.0)');
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.arc(px, py, coneLen, bearingRad - halfFov, bearingRad + halfFov);
          ctx.closePath();
          ctx.fillStyle = coneGrad;
          ctx.fill();

          // Glowing traveler dot
          ctx.beginPath();
          ctx.arc(px, py, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(245, 184, 72, 0.34)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, py, 3.1, 0, Math.PI * 2);
          ctx.fillStyle = '#fffbeb';
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();

        // Crisp circular border ring
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(229, 184, 105, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      };

      drawRef.current = draw;
      draw();
      window.addEventListener('resize', draw);
      return () => {
        window.removeEventListener('resize', draw);
        drawRef.current = null;
      };
    }, [points, allSnappedCoords, activeLegCoords, waterways, accentColor]);

    useImperativeHandle(
      ref,
      () => ({
        update: (point: LngLat, bearingDeg: number) => {
          livePosRef.current = point;
          liveBearingRef.current = bearingDeg;
          drawRef.current?.();
        },
      }),
      [],
    );

    return (
      <div
        aria-label="1인칭 북쪽 고정 원형 2D 미니맵"
        className={`relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-full shadow-[0_10px_28px_rgba(0,0,0,0.52)] sm:h-[110px] sm:w-[110px] lg:h-[124px] lg:w-[124px] ${className}`}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-[#121318]/85 px-1.5 py-[1px] text-[8.5px] font-bold tracking-wider text-[#f0d095] ring-1 ring-[#e5b869]/35"
        >
          N
        </span>
      </div>
    );
  },
);
