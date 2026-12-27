import { useEffect } from 'react';
import { BookOpen, Globe, Layers, MapPin, Mountain, X } from 'lucide-react';

export interface AttributionModalProps {
  open: boolean;
  onClose: () => void;
}

const DATA_SOURCES = [
  {
    icon: Globe,
    title: 'Esri World Imagery (기본 위성 영상)',
    detail:
      'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community.',
    license: 'Esri Attribution Required',
  },
  {
    icon: Layers,
    title: 'EOX Sentinel-2 Cloudless (구름 없는 위성 지도)',
    detail:
      'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data).',
    license: 'CC BY 4.0',
  },
  {
    icon: Mountain,
    title: 'AWS Open Data Terrarium DEM (3D 지형 고도)',
    detail:
      'Mapzen / Tilezen Terrarium elevation tiles hosted on AWS Open Data (무료·무인증).',
    license: 'Open Data',
  },
  {
    icon: MapPin,
    title: 'OpenBible.info Bible-Geocoding-Data',
    detail:
      '이스라엘·중동 핵심 성경 지명 좌표 큐레이션 기준 데이터.',
    license: 'CC BY 4.0',
  },
  {
    icon: BookOpen,
    title: '성경 번역본 및 저작권 안내',
    detail:
      '인용된 본문은 저작권이 만료된 개역한글판(퍼블릭 도메인) 및 설교·학습용 자체 요약문만 사용합니다. 저작권이 보호되는 개역개정판(1998) 본문은 무단 포함하지 않습니다.',
    license: 'Public Domain / Summary',
  },
];

export function AttributionModal({ open, onClose }: AttributionModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attribution-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-700/70 bg-stone-900/95 text-stone-100 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-stone-800 px-5 py-4">
          <div>
            <h2
              id="attribution-modal-title"
              className="font-serif text-lg font-semibold text-amber-300"
            >
              데이터 출처 및 저작권 안내
            </h2>
            <p className="mt-0.5 text-xs text-stone-400">
              성경 3D 지형 지도는 API 키 없는 공개 데이터와 퍼블릭 도메인 자료로 구성됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="출처 안내 닫기"
            className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-800 hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll max-h-[65vh] space-y-3 overflow-y-auto px-5 py-4">
          {DATA_SOURCES.map((source) => {
            const Icon = source.icon;
            return (
              <div
                key={source.title}
                className="rounded-xl border border-stone-800 bg-stone-950/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-300">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <h3 className="text-sm font-semibold text-stone-100">
                      {source.title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full border border-stone-700 bg-stone-800/80 px-2 py-0.5 text-[10px] font-medium text-stone-300">
                    {source.license}
                  </span>
                </div>
                <p className="mt-2 pl-9 text-xs leading-relaxed text-stone-400">
                  {source.detail}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-stone-950/50 px-5 py-3 text-[11px] text-stone-500">
          <span>지도 엔진: MapLibre GL JS (BSD-3-Clause)</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
