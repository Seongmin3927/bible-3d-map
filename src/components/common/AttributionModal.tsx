import { useEffect } from 'react';
import { BookOpen, Globe, Layers, MapPin, Mountain, Route, X } from 'lucide-react';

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
    icon: Route,
    title: 'AWMC / Barrington Atlas 고대 로마·팔레스타인 도로망',
    detail:
      'Ancient World Mapping Center (UNC Chapel Hill) geodata derived from Barrington Atlas of the Greek and Roman World & OpenStreetMap.',
    license: 'ODbL 1.0',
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attribution-modal-title"
      onClick={onClose}
    >
      <div
        className="glass-popover apple-enter w-full max-w-lg overflow-hidden rounded-3xl text-[#f5f5f7]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-white/[0.08] px-6 py-4">
          <div>
            <h2
              id="attribution-modal-title"
              className="font-serif text-lg font-semibold text-[#f5f5f7]"
            >
              데이터 출처 및 저작권 안내
            </h2>
            <p className="mt-0.5 text-xs text-[#8e8e93]">
              API 키 없는 공개 지형 데이터와 퍼블릭 도메인 자료로 구성됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="출처 안내 닫기"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white focus-visible:outline-2 focus-visible:outline-[#e5b869]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll max-h-[65vh] divide-y divide-white/[0.07] overflow-y-auto px-6 py-2">
          {DATA_SOURCES.map((source) => {
            const Icon = source.icon;
            return (
              <div key={source.title} className="py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[#e5b869]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <h3 className="text-[13px] font-medium text-[#f5f5f7]">
                      {source.title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-[#a1a1a6]">
                    {source.license}
                  </span>
                </div>
                <p className="mt-1.5 pl-9 text-xs leading-relaxed text-[#a1a1a6]">
                  {source.detail}
                </p>
              </div>
            );
          })}
        </div>

        <div className="space-y-2 border-t border-white/[0.08] px-6 py-3">
          <p className="text-[10.5px] text-[#a1a1a6]">
            <strong className="mr-1.5 text-[#f0d095]">단축키</strong>
            ←/→·Space 이동 · 1–5 조명 · V 눈높이 · C 자막 · F 전체화면 · H UI 숨김 · / 검색 · R 리셋
          </p>
          <div className="flex items-center justify-between text-[11px] text-[#6e6e73]">
            <span>지도 엔진: MapLibre GL JS (BSD-3-Clause)</span>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary-apple cursor-pointer rounded-full px-4 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-[#e5b869]"
            >
              확인
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
