import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  EyeOff,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  ScrollText,
  Subtitles,
  Sun,
  Sunrise,
  Sunset,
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
  onCaptureSlide?: () => void;
  onHideHud: () => void;
  onExit: () => void;
}

const FONT_SCALE_OPTIONS: readonly { value: FontScale; label: string; title: string }[] = [
  { value: 'md', label: '보통', title: '글씨 크기 보통 (md)' },
  { value: 'lg', label: '크게', title: '글씨 크기 크게 (lg)' },
  { value: 'xl', label: '특대', title: '글씨 크기 아주 크게 (xl)' },
];

const ATMOSPHERE_ICON_MAP: Record<AtmospherePreset, typeof Sun> = {
  day: Sun,
  dawn: Sunrise,
  sunset: Sunset,
  night: Moon,
  sepia: ScrollText,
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
  onCaptureSlide,
  onHideHud,
  onExit,
}: SermonToolbarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [moreOpen]);

  return (
    <div
      role="toolbar"
      aria-label="설교 프레젠테이션 도구"
      className="glass-island apple-enter pointer-events-auto relative flex h-11 max-w-full flex-nowrap items-center gap-1.5 rounded-full px-2 text-[#f5f5f7] sm:gap-2 sm:px-2.5"
    >
      {/* Active dot + label */}
      <div className="hidden shrink-0 items-center gap-1.5 pl-1 pr-0.5 sm:flex">
        <span className="h-2 w-2 rounded-full bg-[#e5b869]" aria-hidden="true" />
        <span className="text-[11.5px] font-semibold whitespace-nowrap text-[#f5f5f7]">
          설교
        </span>
      </div>

      <span className="hidden h-4 w-px shrink-0 bg-white/[0.12] sm:block" aria-hidden="true" />

      {/* Font scale segmented control */}
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5"
        role="group"
        aria-label="성경구절 및 라벨 글자 크기"
      >
        {FONT_SCALE_OPTIONS.map((option) => {
          const active = fontScale === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChangeFontScale(option.value)}
              aria-pressed={active}
              title={option.title}
              className={`h-7 cursor-pointer rounded-full px-2 text-[11px] font-medium whitespace-nowrap transition ${
                active
                  ? 'bg-white/[0.2] text-white shadow-sm'
                  : 'text-[#a1a1a6] hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <span className="h-4 w-px shrink-0 bg-white/[0.12]" aria-hidden="true" />

      {/* Compact icon-only 5-preset Atmosphere switcher */}
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5"
        role="group"
        aria-label="3D 분위기 프리셋 전환"
      >
        {ATMOSPHERE_IDS.map((id) => {
          const preset = ATMOSPHERE_PRESETS[id];
          const Icon = ATMOSPHERE_ICON_MAP[id];
          const active = atmosphere === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeAtmosphere(id)}
              aria-pressed={active}
              aria-label={`${preset.labelKo} 분위기`}
              title={`${preset.labelKo} — ${preset.description}`}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition ${
                active
                  ? 'bg-white/[0.22] text-[#f0d095] shadow-sm'
                  : 'text-[#a1a1a6] hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
            ? '시네마틱 자막 모드 끄기 (상세 패널 보기)'
            : '시네마틱 자막 모드 켜기 (3D 지형 최대화)'
        }
        className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap transition ${
          subtitleMode
            ? 'bg-white/[0.2] text-[#f5f5f7]'
            : 'text-[#a1a1a6] hover:bg-white/[0.1] hover:text-white'
        }`}
      >
        <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">자막</span>
      </button>

      {/* Overflow menu for secondary presentation options */}
      <div ref={moreRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-label="추가 설교 옵션"
          title="음영기복 · 자동 회전 · 전체화면"
          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
            moreOpen || autoRotate
              ? 'bg-white/[0.18] text-[#e5b869]'
              : 'text-[#a1a1a6] hover:bg-white/[0.1] hover:text-white'
          }`}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>

        {moreOpen && (
          <div className="glass-popover apple-enter absolute top-full right-0 mt-2 w-48 space-y-1 rounded-2xl p-1.5 text-[12px]">
            <button
              type="button"
              onClick={() => {
                onToggleAutoRotate();
                setMoreOpen(false);
              }}
              aria-pressed={autoRotate}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[#e5e5ea] transition hover:bg-white/[0.08]"
            >
              <span className="inline-flex items-center gap-2">
                {autoRotate ? (
                  <Pause className="h-3.5 w-3.5 text-[#e5b869]" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[#a1a1a6]" />
                )}
                자동 회전
              </span>
              <span className="text-[10.5px] text-[#8e8e93]">
                {autoRotate ? '켜짐' : '꺼짐'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleHillshade();
                setMoreOpen(false);
              }}
              aria-pressed={hillshadeEnabled}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[#e5e5ea] transition hover:bg-white/[0.08]"
            >
              <span className="inline-flex items-center gap-2">
                <Layers
                  className={`h-3.5 w-3.5 ${
                    hillshadeEnabled ? 'text-[#7cc4a6]' : 'text-[#a1a1a6]'
                  }`}
                />
                음영기복
              </span>
              <span className="text-[10.5px] text-[#8e8e93]">
                {hillshadeEnabled ? '켜짐' : '꺼짐'}
              </span>
            </button>

            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => {
                  onToggleFullscreen();
                  setMoreOpen(false);
                }}
                aria-pressed={isFullscreen}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[#e5e5ea] transition hover:bg-white/[0.08]"
              >
                <span className="inline-flex items-center gap-2">
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5 text-[#a1a1a6]" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5 text-[#a1a1a6]" />
                  )}
                  {isFullscreen ? '전체화면 종료' : '전체화면'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Hide HUD */}
      {onCaptureSlide && (
        <button
          type="button"
          onClick={onCaptureSlide}
          aria-label="슬라이드 저장 (16:9 PNG)"
          title="슬라이드 저장 (16:9 PNG · 1920×1080)"
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap text-[#e5e5ea] transition hover:bg-white/[0.12] hover:text-white"
        >
          <Camera className="h-3.5 w-3.5 text-[#e5b869]" aria-hidden="true" />
          <span className="hidden lg:inline">PNG</span>
        </button>
      )}

      <button
        type="button"
        onClick={onHideHud}
        aria-label="UI 숨기기"
        title="모든 UI 숨기기 (단축키 H)"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#a1a1a6] transition hover:bg-white/[0.1] hover:text-white"
      >
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Exit Sermon Mode */}
      <button
        type="button"
        onClick={onExit}
        aria-label="설교 모드 종료"
        title="설교 모드 종료 (Esc)"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-[#e5e5ea] transition hover:bg-white/[0.18] hover:text-white"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
