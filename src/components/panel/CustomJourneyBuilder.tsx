import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  Orbit,
  Play,
  Plus,
  QrCode,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { BiblePlace, ViewPerspective } from '../../types/bibleMap';
import { copyTextSafely } from '../../utils/clipboard';
import {
  MAX_CUSTOM_STOPS,
  MAX_QR_URL_LENGTH,
  MIN_CUSTOM_STOPS,
  buildCustomJourneyShareUrl,
  type CustomJourneyDraft,
  type CustomJourneyStop,
} from '../../utils/customJourney';

export interface CustomJourneyBuilderProps {
  places: readonly BiblePlace[];
  draft: CustomJourneyDraft;
  onChangeDraft: (next: CustomJourneyDraft) => void;
  onSaveDraft: (draft: CustomJourneyDraft) => void;
  onPlayDraft: (draft: CustomJourneyDraft) => void;
  onClose: () => void;
}

export function CustomJourneyBuilder({
  places,
  draft,
  onChangeDraft,
  onSaveDraft,
  onPlayDraft,
  onClose,
}: CustomJourneyBuilderProps) {
  const [selectedAddId, setSelectedAddId] = useState(places[0]?.id ?? 'jerusalem');
  const [savedNotice, setSavedNotice] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrUrlLength, setQrUrlLength] = useState(0);

  const canPlay = draft.stops.length >= MIN_CUSTOM_STOPS;
  const canAddMore = draft.stops.length < MAX_CUSTOM_STOPS;

  const getPlace = (id: string) => places.find((p) => p.id === id);

  const handleAddStop = () => {
    if (!canAddMore || !selectedAddId) return;
    onChangeDraft({
      ...draft,
      stops: [
        ...draft.stops,
        { placeId: selectedAddId, perspective: 'aerial', memo: '' },
      ],
    });
  };

  const handleUpdateStop = (idx: number, patch: Partial<CustomJourneyStop>) => {
    const nextStops = draft.stops.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChangeDraft({ ...draft, stops: nextStops });
  };

  const handleRemoveStop = (idx: number) => {
    onChangeDraft({
      ...draft,
      stops: draft.stops.filter((_, i) => i !== idx),
    });
  };

  const handleMoveStop = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.stops.length) return;
    const next = [...draft.stops];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChangeDraft({ ...draft, stops: next });
  };

  const handleSave = () => {
    if (!canPlay) return;
    onSaveDraft(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCopyFullLink = async () => {
    if (!canPlay || typeof window === 'undefined') return;
    const url = buildCustomJourneyShareUrl(window.location.origin, draft, {
      compactForQr: false,
    });
    const ok = await copyTextSafely(url);
    if (!ok) return;
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1800);
  };

  useEffect(() => {
    if (!qrOpen || !canPlay || typeof window === 'undefined') return;
    const compactUrl = buildCustomJourneyShareUrl(window.location.origin, draft, {
      compactForQr: true,
    });
    setQrUrlLength(compactUrl.length);
    let cancelled = false;
    void QRCode.toDataURL(compactUrl, { width: 240, margin: 2 })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [qrOpen, canPlay, draft]);

  return (
    <section
      aria-label="나만의 설교 동선 빌더"
      className="glass-panel apple-enter flex w-full flex-col overflow-hidden rounded-t-3xl text-[#f5f5f7] md:rounded-3xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-serif text-[16px] font-semibold text-[#f5f5f7]">
            나만의 설교 동선 만들기
          </h2>
          <p className="text-[10.5px] text-[#8e8e93]">
            지명 {MIN_CUSTOM_STOPS}~{MAX_CUSTOM_STOPS}곳 선택 (지도 위 핀 클릭으로도 바로 추가됩니다)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="빌더 닫기"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="thin-scroll flex max-h-[56vh] flex-col gap-3 overflow-y-auto px-5 py-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
          <input
            type="text"
            value={draft.title}
            maxLength={48}
            onChange={(e) => onChangeDraft({ ...draft, title: e.target.value })}
            placeholder="설교 동선 제목 (예: 주일 설교 — 은혜의 길)"
            aria-label="동선 제목"
            className="glass-well h-9 rounded-xl px-3 text-[12.5px] text-[#f5f5f7] placeholder:text-[#6e6e73] focus:outline-none focus:ring-1 focus:ring-[#e5b869]/55"
          />
          <div className="flex items-center gap-1.5">
            <select
              value={selectedAddId}
              onChange={(e) => setSelectedAddId(e.target.value)}
              aria-label="추가할 지명 선택"
              className="glass-well h-9 min-w-[140px] flex-1 rounded-xl px-2.5 text-[12px] text-[#f5f5f7] focus:outline-none"
            >
              {places.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#18181c] text-[#f5f5f7]">
                  {p.nameKo} ({p.nameEn})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddStop}
              disabled={!canAddMore}
              className="btn-primary-apple inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 text-[11.5px] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              추가
            </button>
          </div>
        </div>

        {draft.stops.length === 0 ? (
          <div className="glass-well rounded-2xl px-4 py-6 text-center text-xs text-[#8e8e93]">
            아직 추가된 장소가 없습니다. 위 선택창이나 지도 위의 핀을 클릭해 2~6곳을 추가하세요.
          </div>
        ) : (
          <ol className="space-y-2">
            {draft.stops.map((stop, idx) => {
              const place = getPlace(stop.placeId);
              const isEye: ViewPerspective =
                stop.perspective === 'eye-level' ? 'eye-level' : 'aerial';
              return (
                <li
                  key={`${stop.placeId}-${idx}`}
                  className="glass-well rounded-2xl px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e5b869] text-[10.5px] font-bold text-[#141418]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-[13px] font-medium text-[#f5f5f7]">
                        {place?.nameKo ?? stop.placeId}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {place?.eyeLevelView && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStop(idx, {
                              perspective:
                                isEye === 'eye-level' ? 'aerial' : 'eye-level',
                            })
                          }
                          aria-pressed={isEye === 'eye-level'}
                          title="시점 전환"
                          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10.5px] transition ${
                            isEye === 'eye-level'
                              ? 'bg-[#e5b869]/25 text-[#f0d095]'
                              : 'bg-white/[0.06] text-[#a1a1a6] hover:text-white'
                          }`}
                        >
                          {isEye === 'eye-level' ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <Orbit className="h-3 w-3" />
                          )}
                          <span>{isEye === 'eye-level' ? '눈높이' : '조감도'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveStop(idx, -1)}
                        aria-label="위로 이동"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.05] text-[#a1a1a6] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.stops.length - 1}
                        onClick={() => handleMoveStop(idx, 1)}
                        aria-label="아래로 이동"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.05] text-[#a1a1a6] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStop(idx)}
                        aria-label="삭제"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.05] text-[#a1a1a6] hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={stop.memo ?? ''}
                    maxLength={120}
                    onChange={(e) => handleUpdateStop(idx, { memo: e.target.value })}
                    placeholder="한 줄 설교 메모 (링크 공유 시 포함 · QR에는 용량상 제외)"
                    aria-label={`${place?.nameKo ?? stop.placeId} 한 줄 메모`}
                    className="mt-2 h-8 w-full rounded-lg bg-black/25 px-2.5 text-[11.5px] text-[#d1d1d6] placeholder:text-[#6e6e73] focus:outline-none focus:ring-1 focus:ring-[#e5b869]/40"
                  />
                </li>
              );
            })}
          </ol>
        )}

        {qrOpen && canPlay && (
          <div className="apple-enter glass-well flex flex-col items-center gap-2 rounded-2xl border border-[#e5b869]/35 p-4 text-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="나만의 설교 동선 공유 QR 코드"
                className="h-44 w-44 rounded-xl bg-white p-2"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-xl bg-white/10 text-xs text-[#a1a1a6]">
                QR 생성 중…
              </div>
            )}
            <p className="text-[11px] text-[#d1d1d6]">
              주보 인쇄용 경량 QR ({qrUrlLength}자 / 권장 {MAX_QR_URL_LENGTH}자 이하)
            </p>
            <p className="text-[10px] text-[#8e8e93]">
              스캔 인식률을 높이기 위해 QR에는 지명·시점만 담기며, 메모는 아래 &lsquo;링크 복사&rsquo;에 포함됩니다.
            </p>
            <button
              type="button"
              onClick={() => setQrOpen(false)}
              className="mt-1 cursor-pointer rounded-full bg-white/[0.1] px-3 py-1 text-[10.5px] text-[#f5f5f7] hover:bg-white/[0.18]"
            >
              QR 닫기
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!canPlay}
            onClick={handleSave}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:opacity-40"
          >
            {savedNotice ? <Check className="h-3.5 w-3.5 text-[#7cc4a6]" /> : <Save className="h-3.5 w-3.5" />}
            <span>{savedNotice ? '저장됨' : '저장'}</span>
          </button>
          <button
            type="button"
            disabled={!canPlay}
            onClick={() => void handleCopyFullLink()}
            className="glass-well inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11.5px] font-medium text-[#e5e5ea] transition hover:bg-white/[0.12] disabled:opacity-40"
          >
            {linkCopied ? <Check className="h-3.5 w-3.5 text-[#7cc4a6]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{linkCopied ? '복사됨' : '링크 복사'}</span>
          </button>
          <button
            type="button"
            disabled={!canPlay}
            onClick={() => setQrOpen((prev) => !prev)}
            aria-pressed={qrOpen}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11.5px] font-medium transition disabled:opacity-40 ${
              qrOpen
                ? 'bg-[#e5b869]/25 text-[#f0d095]'
                : 'glass-well text-[#e5e5ea] hover:bg-white/[0.12]'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR 코드</span>
          </button>
        </div>

        <button
          type="button"
          disabled={!canPlay}
          onClick={() => onPlayDraft(draft)}
          className="btn-primary-apple inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[11.5px] disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5" />
          <span>바로 재생</span>
        </button>
      </div>
    </section>
  );
}
