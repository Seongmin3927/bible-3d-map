import {
  EyeOff,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Presentation,
  ScrollText,
  Subtitles,
  Sun,
  Sunrise,
  Sunset,
  Type,
  X,
} from 'lucide-react';
import type { AtmospherePreset, FontScale } from '../../types/bibleMap';
import { ATMOSPHERE_IDS, ATMOSPHERE_PRESETS } from '../map/mapStyle';

export interface SermonToolbarProps {
  fontScale: FontScale;
  autoRotate: boolean;
  atmosphere: AtmospherePreset;
  hillshadeEnabled: boolean;
  subtitleMode: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onChangeFontScale: (scale: FontScale) => void;
  onToggleAutoRotate: () => void;
  onChangeAtmosphere: (preset: AtmospherePreset) => void;
  onToggleHillshade: () => void;
  onToggleSubtitleMode: () => void;
  onToggleFullscreen: () => void;
  onHideHud: () => void;
  onExit: () => void;
}

const FONT_SCALE_OPTIONS: readonly { value: FontScale; label: string; title: string }[] = [
  { value: 'md', label: '보통', title: '글씨 크기 보통 (md)' },
  { value: 'lg', label: '크게', title: '글씨 크기 크게 (lg)' },
  { value: 'xl', label: '특대', title: '글씨 크기 아주 크게 (xl)' },
];

const ATMOSPHERE_BUTTON_META: Record<
  AtmospherePreset,
  { label: string; Icon: typeof Sun }
> = {
  day: { label: '한낮', Icon: Sun },
  dawn: { label: '새벽', Icon: Sunrise },
  sunset: { label: '노을', Icon: Sunset },
  night: { label: '밤', Icon: Moon },
  sepia: { label: '세피아', Icon: ScrollText },
};

export function SermonToolbar({
  fontScale,
  autoRotate,
  atmosphere,
  hillshadeEnabled,
  subtitleMode,
  isFullscreen,
  fullscreenSupported,
  onChangeFontScale,
  onToggleAutoRotate,
  onChangeAtmosphere,
  onToggleHillshade,
  onToggleSubtitleMode,
  onToggleFullscreen,
  onHideHud,
  onExit,
}: SermonToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="설교 프레젠테이션 도구"
      className="thin-scroll pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-400/45 bg-stone-950/90 px-2 py-1.5 text-stone-100 shadow-2xl backdrop-blur-md sm:gap-1.5 sm:px-2.5"
    >
      {/* Active badge */}
      <div className="hidden shrink-0 items-center gap-1.5 border-r border-stone-800 pr-2 sm:flex">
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
        <span className="px-1 text-stone-400" aria-hidden="true">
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
              className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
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

      {/* 5-preset Atmosphere switcher */}
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-xl border border-stone-800 bg-stone-900/85 p-0.5"
        role="group"
        aria-label="3D 분위기 프리셋 전환"
      >
        {ATMOSPHERE_IDS.map((id) => {
          const preset = ATMOSPHERE_PRESETS[id];
          const meta = ATMOSPHERE_BUTTON_META[id];
          const Icon = meta.Icon;
          const active = atmosphere === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeAtmosphere(id)}
              aria-pressed={active}
              title={`${preset.labelKo} — ${preset.description}`}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                active
                  ? id === 'sepia'
                    ? 'bg-amber-500/90 text-stone-950 shadow-sm'
                    : id === 'night'
                      ? 'bg-indigo-300 text-stone-950 shadow-sm'
                      : id === 'sunset'
                        ? 'bg-orange-400 text-stone-950 shadow-sm'
                        : id === 'dawn'
                          ? 'bg-rose-200 text-stone-950 shadow-sm'
                          : 'bg-stone-100 text-stone-950 shadow-sm'
                  : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>

      {/* Subtitle mode toggle */}
      <button
        type="button"
        onClick={onToggleSubtitleMode}
        aria-pressed={subtitleMode}
        title={
          subtitleMode
            ? '시네마틱 자막 모드 끄기 (우측 상세 카드 보기)'
            : '시네마틱 자막 모드 켜기 (3D 지형 최대화)'
        }
        className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
          subtitleMode
            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
            : 'border-stone-700/80 bg-stone-900/85 text-stone-300 hover:border-amber-400/40 hover:text-amber-200'
        }`}
      >
        <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
        <span>자막 모드</span>
      </button>

      {/* Hillshade toggle */}
      <button
        type="button"
        onClick={onToggleHillshade}
        aria-pressed={hillshadeEnabled}
        title={hillshadeEnabled ? '지형 음영기복 끄기' : '지형 음영기복 켜기'}
        className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
          hillshadeEnabled
            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
            : 'border-stone-700/80 bg-stone-900/85 text-stone-300 hover:border-emerald-400/40 hover:text-emerald-200'
        }`}
      >
        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
        <span>음영기복</span>
      </button>

      {/* Auto-rotate toggle */}
      <button
        type="button"
        onClick={onToggleAutoRotate}
        aria-pressed={autoRotate}
        title={autoRotate ? '3D 자동 회전 정지' : '3D 천천히 자동 회전 시작'}
        className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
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

      {/* Hide HUD toggle */}
      <button
        type="button"
        onClick={onHideHud}
        aria-label="UI 숨기기"
        title="모든 UI 숨기기 (단축키 H)"
        className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/85 px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200"
      >
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        <span>UI 숨기기</span>
        <kbd className="hidden rounded bg-stone-800 px-1 py-0.5 text-[9.5px] text-stone-400 md:inline">
          H
        </kbd>
      </button>

      {/* Fullscreen toggle */}
      {fullscreenSupported && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? '전체화면 종료' : '전체화면 전환'}
          title={isFullscreen ? '전체화면 종료' : '전체화면으로 보기'}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900/85 text-stone-200 transition hover:border-amber-400/40 hover:text-amber-200"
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
        className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-800/80 px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-stone-200 transition hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200"
      >
        <X className="h-3.5 w-3.5" />
        <span>종료</span>
      </button>
    </div>
  );
}
