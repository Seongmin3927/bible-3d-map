import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Presentation,
  Type,
  X,
} from 'lucide-react';
import type { FontScale, MapTone } from '../../types/bibleMap';

export interface SermonToolbarProps {
  fontScale: FontScale;
  autoRotate: boolean;
  tone: MapTone;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onChangeFontScale: (scale: FontScale) => void;
  onToggleAutoRotate: () => void;
  onChangeTone: (tone: MapTone) => void;
  onToggleFullscreen: () => void;
  onExit: () => void;
}

const FONT_SCALE_OPTIONS: readonly { value: FontScale; label: string; title: string }[] = [
  { value: 'md', label: '보통', title: '글씨 크기 보통 (md)' },
  { value: 'lg', label: '크게', title: '글씨 크기 크게 (lg)' },
  { value: 'xl', label: '특대', title: '글씨 크기 아주 크게 (xl)' },
];

export function SermonToolbar({
  fontScale,
  autoRotate,
  tone,
  isFullscreen,
  fullscreenSupported,
  onChangeFontScale,
  onToggleAutoRotate,
  onChangeTone,
  onToggleFullscreen,
  onExit,
}: SermonToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="설교 프레젠테이션 도구"
      className="thin-scroll pointer-events-auto flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 overflow-x-auto rounded-2xl border border-amber-400/45 bg-stone-950/90 px-2.5 py-1.5 text-stone-100 shadow-2xl backdrop-blur-md sm:gap-2 sm:px-3"
    >
      {/* Active badge */}
      <div className="hidden shrink-0 items-center gap-1.5 border-r border-stone-800 pr-2.5 sm:flex">
        <Presentation className="h-3.5 w-3.5 text-amber-400" />
        <span className="text-[11px] font-bold whitespace-nowrap text-amber-200">
          설교 모드
        </span>
      </div>

      {/* Font scale controls (md / lg / xl) */}
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-xl border border-stone-800 bg-stone-900/85 p-0.5"
        role="group"
        aria-label="성경구절 및 라벨 글자 크기"
      >
        <span className="px-1.5 text-stone-400" aria-hidden="true">
          <Type className="h-3.5 w-3.5" />
        </span>
        {FONT_SCALE_OPTIONS.map((option) => {
          const active = fontScale === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChangeFontScale(option.value)}
              aria-pressed={active}
              title={option.title}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                active
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* Map tone toggle */}
      <div
        className="flex shrink-0 items-center rounded-xl border border-stone-800 bg-stone-900/85 p-0.5"
        role="group"
        aria-label="지도 색감 전환"
      >
        <button
          type="button"
          onClick={() => onChangeTone('satellite')}
          aria-pressed={tone === 'satellite'}
          className={`rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
            tone === 'satellite'
              ? 'bg-stone-200 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
          }`}
        >
          위성
        </button>
        <button
          type="button"
          onClick={() => onChangeTone('sepia')}
          aria-pressed={tone === 'sepia'}
          className={`rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
            tone === 'sepia'
              ? 'bg-amber-500/90 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
          }`}
        >
          고대 세피아
        </button>
      </div>

      {/* Auto-rotate toggle */}
      <button
        type="button"
        onClick={onToggleAutoRotate}
        aria-pressed={autoRotate}
        title={autoRotate ? '3D 자동 회전 정지' : '3D 천천히 자동 회전 시작'}
        className={`flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
          autoRotate
            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
            : 'border-stone-700/80 bg-stone-900/85 text-stone-300 hover:border-amber-400/40 hover:text-amber-200'
        }`}
      >
        {autoRotate ? (
          <Pause className="h-3.5 w-3.5 text-amber-300" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
        <span>자동 회전</span>
      </button>

      {/* Fullscreen toggle */}
      {fullscreenSupported && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? '전체화면 종료' : '전체화면 전환'}
          title={isFullscreen ? '전체화면 종료' : '전체화면으로 보기'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900/85 text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {/* Exit button */}
      <button
        type="button"
        onClick={onExit}
        aria-label="설교 모드 종료"
        title="설교 모드 종료 (Esc)"
        className="flex shrink-0 items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-800/80 px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-stone-200 transition hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200"
      >
        <X className="h-3.5 w-3.5" />
        <span>종료</span>
      </button>
    </div>
  );
}
