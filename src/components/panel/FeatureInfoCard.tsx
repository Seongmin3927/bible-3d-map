import { Compass, X } from 'lucide-react';
import { CERTAINTY_META, TRANSLATION_META } from '../common/placeMeta';
import type { GeographyFeatureInfo } from '../map/GeographyOverlayLayer';

export interface FeatureInfoCardProps {
  feature: GeographyFeatureInfo;
  onClose: () => void;
}

const KIND_LABELS: Record<string, string> = {
  wilderness: '광야',
  plain: '평야',
  hill: '구릉지',
  mountain: '산지',
  plateau: '고원·평지',
  river: '강·시내',
  valley: '골짜기',
  sea: '바다·호수',
  road: '고대 도로',
  border: '시대 경계',
};

export function FeatureInfoCard({ feature, onClose }: FeatureInfoCardProps) {
  const kindLabel = KIND_LABELS[feature.kind] ?? '성경 지형';
  const certainty = feature.certainty ? CERTAINTY_META[feature.certainty] : null;
  const transLabel = feature.verseTranslation
    ? TRANSLATION_META[feature.verseTranslation].labelKo
    : '설교 요약';

  return (
    <section
      aria-label={`${feature.nameKo} 지형 설명`}
      className="glass-panel apple-enter pointer-events-auto w-full max-w-[380px] rounded-3xl px-5 py-4 text-[#f5f5f7]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#a1a1a6]">
            <Compass className="h-3 w-3 shrink-0 text-[#e5b869]" aria-hidden="true" />
            <span className="font-medium text-[#f0d095]">{kindLabel}</span>
            {certainty && (
              <>
                <span className="text-[#48484a]">·</span>
                <span>고증 {certainty.labelKo}</span>
              </>
            )}
          </div>
          <h3 className="mt-1 font-serif text-[18px] font-semibold tracking-tight text-[#f5f5f7]">
            {feature.nameKo}
          </h3>
          {feature.nameEn && (
            <p className="text-[11px] text-[#8e8e93]">{feature.nameEn}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="지형 설명 닫기"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#d1d1d6]">
        {feature.summary}
      </p>

      {feature.verseText && (
        <div className="mt-3 border-l-[1.5px] border-[#e5b869]/55 pl-3">
          <p className="font-serif text-[12.5px] leading-relaxed text-[#f5f5f7]">
            “{feature.verseText}”
          </p>
          {feature.verseRef && (
            <p className="mt-1 text-[10.5px] text-[#a1a1a6]">
              <span className="font-medium text-[#f0d095]">{feature.verseRef}</span>
              {' · '}
              {transLabel}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
