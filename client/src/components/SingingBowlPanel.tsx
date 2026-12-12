import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Repeat, X } from 'lucide-react';
import type { BowlHz, BowlSize, BowlTimbre } from '../types';
import { audioEngine } from '../audio/audioEngine';

const BOWL_TIMBRES: Array<{
  id: BowlTimbre;
  label: string;
  sub: string;
  ringColor: string;
  outerGrad: string;
  innerGrad: string;
  rippleColor: string;
}> = [
  {
    id: 'tibetan',
    label: '티베트 볼',
    sub: '따뜻한 황동 배음',
    ringColor: 'border-amber-300/60',
    outerGrad:
      'radial-gradient(circle at 35% 30%, #FEF3C7 0%, #D97706 34%, #78350F 74%, #291407 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #1F1208 0%, #451A03 65%, #92400E 100%)',
    rippleColor: 'rgba(253, 230, 138, 0.85)',
  },
  {
    id: 'crystal',
    label: '크리스탈 볼',
    sub: '맑은 수정 공명',
    ringColor: 'border-cyan-200/70',
    outerGrad:
      'radial-gradient(circle at 32% 28%, #ECFEFF 0%, #67E8F9 30%, #6366F1 72%, #1E1B4B 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #0B102B 0%, #1E1B4B 62%, #312E81 100%)',
    rippleColor: 'rgba(165, 243, 252, 0.85)',
  },
  {
    id: 'moktak',
    label: '산사 목탁',
    sub: '단정한 나무 똑똑',
    ringColor: 'border-orange-200/65',
    outerGrad:
      'radial-gradient(circle at 35% 30%, #FFEDD5 0%, #C2410C 38%, #7C2D12 76%, #291008 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #1E0D06 0%, #431407 65%, #9A3412 100%)',
    rippleColor: 'rgba(253, 186, 116, 0.85)',
  },
  {
    id: 'sauna',
    label: '사우나 우웅',
    sub: '포근한 저주파 공명',
    ringColor: 'border-violet-300/65',
    outerGrad:
      'radial-gradient(circle at 35% 30%, #F3E8FF 0%, #7C3AED 36%, #3B0764 76%, #130424 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #0F0520 0%, #2E1065 65%, #5B21B6 100%)',
    rippleColor: 'rgba(216, 180, 254, 0.85)',
  },
  {
    id: 'bamboo_drop',
    label: '대나무 물방울',
    sub: '정원 물방울·대나무',
    ringColor: 'border-sky-200/70',
    outerGrad:
      'radial-gradient(circle at 35% 30%, #E0F2FE 0%, #0284C7 38%, #0C4A6E 76%, #051A2A 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #041320 0%, #082F49 65%, #0369A1 100%)',
    rippleColor: 'rgba(125, 211, 252, 0.85)',
  },
  {
    id: 'chime',
    label: '코시 차임',
    sub: '바람결 4화음',
    ringColor: 'border-teal-200/65',
    outerGrad:
      'radial-gradient(circle at 35% 30%, #CCFBF1 0%, #2DD4BF 35%, #0F766E 74%, #042F2E 100%)',
    innerGrad:
      'radial-gradient(circle at 50% 45%, #041D1D 0%, #0D3B38 65%, #115E59 100%)',
    rippleColor: 'rgba(153, 246, 228, 0.85)',
  },
];

const BOWL_FREQS: Array<{ hz: BowlHz; label: string; desc: string }> = [
  { hz: 136.1, label: '136.1 Hz', desc: '옴 · 대지의 깊은 안정' },
  { hz: 174, label: '174 Hz', desc: '깊은 긴장 이완' },
  { hz: 285, label: '285 Hz', desc: '피로 회복과 온기' },
  { hz: 396, label: '396 Hz', desc: '불안·걱정 해소' },
  { hz: 432, label: '432 Hz', desc: '자연 치유 공명' },
  { hz: 528, label: '528 Hz', desc: '마음의 평온' },
  { hz: 639, label: '639 Hz', desc: '따뜻한 감정 조화' },
  { hz: 741, label: '741 Hz', desc: '잡념을 씻는 맑은 비움' },
];

const BOWL_SIZES: Array<{ id: BowlSize; label: string }> = [
  { id: 'large', label: '대형 (저음)' },
  { id: 'medium', label: '중형 (균형)' },
  { id: 'small', label: '소형 (청아)' },
];

interface SingingBowlPanelProps {
  bowlHz: BowlHz;
  onBowlHzChange: (hz: BowlHz) => void;
  bowlSize: BowlSize;
  onBowlSizeChange: (size: BowlSize) => void;
  bowlTimbre: BowlTimbre;
  onBowlTimbreChange: (timbre: BowlTimbre) => void;
  autoResonate: boolean;
  onToggleAutoResonate: () => void;
  onStrikeVisual: (xNorm: number, yNorm: number, color?: string) => void;
  onClose: () => void;
}

export const SingingBowlPanel: React.FC<SingingBowlPanelProps> = ({
  bowlHz,
  onBowlHzChange,
  bowlSize,
  onBowlSizeChange,
  bowlTimbre,
  onBowlTimbreChange,
  autoResonate,
  onToggleAutoResonate,
  onStrikeVisual,
  onClose,
}) => {
  const bowlRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastAngleRef = useRef<number | null>(null);
  const movedDistRef = useRef(0);
  const [pulseCount, setPulseCount] = useState(0);
  const [isRubbing, setIsRubbing] = useState(false);

  const currentTimbre =
    BOWL_TIMBRES.find((t) => t.id === bowlTimbre) || BOWL_TIMBRES[0];

  const triggerStrike = (
    clientX?: number,
    clientY?: number,
    overrideHz?: BowlHz,
    overrideTimbre?: BowlTimbre
  ) => {
    const hz = overrideHz ?? bowlHz;
    const timbre = overrideTimbre ?? bowlTimbre;
    const theme = BOWL_TIMBRES.find((t) => t.id === timbre) || currentTimbre;
    audioEngine.strikeSingingBowl(hz, bowlSize, 0.9, timbre);
    setPulseCount((c) => c + 1);
    const xNorm = clientX ? clientX / window.innerWidth : 0.5;
    const yNorm = clientY ? clientY / window.innerHeight : 0.48;
    onStrikeVisual(xNorm, yNorm, theme.rippleColor);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(20);
      } catch {
        // ignore
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    movedDistRef.current = 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    lastAngleRef.current = Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !bowlRef.current) return;
    const rect = bowlRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const distFromCenter = Math.hypot(e.clientX - cx, e.clientY - cy);
    const angle = Math.atan2(e.clientY - cy, e.clientX - cx);

    if (lastAngleRef.current !== null) {
      let delta = angle - lastAngleRef.current;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      const absDelta = Math.abs(delta);
      movedDistRef.current += absDelta * distFromCenter;

      if (movedDistRef.current > 18 && distFromCenter > rect.width * 0.2) {
        setIsRubbing(true);
        audioEngine.pulseRimRub(bowlHz, bowlSize, absDelta * 28, bowlTimbre);
        if (Math.random() < 0.08) {
          onStrikeVisual(
            cx / window.innerWidth,
            cy / window.innerHeight,
            currentTimbre.rippleColor
          );
        }
      }
    }
    lastAngleRef.current = angle;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    lastAngleRef.current = null;
    if (movedDistRef.current < 18) {
      triggerStrike(e.clientX, e.clientY);
    } else {
      audioEngine.stopRimRub();
    }
    setIsRubbing(false);
  };

  const autoLabel =
    bowlTimbre === 'moktak'
      ? '자동 울림 켜짐 (2.2초 목탁 리듬)'
      : bowlTimbre === 'bamboo_drop'
      ? '자동 울림 켜짐 (4초 정원 물방울)'
      : '자동 울림 켜짐 (9초 연속 공명)';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.96 }}
      transition={{ duration: 0.26 }}
      className="glass-panel drawer-safe-bottom fixed left-1/2 z-30 max-h-[68dvh] w-[calc(100vw-20px)] max-w-md -translate-x-1/2 overflow-y-auto lumina-scroll rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif-poetic text-lg text-amber-50">
            싱잉볼 · 목탁 · 힐링 공명
          </h2>
          <p className="text-[11px] text-slate-300/75">
            악기를 고른 뒤 중앙을 탭하거나 테두리를 문질러 소리를 울려 보세요
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
          aria-label="싱잉볼 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 6 Distinct Instrument Timbres */}
      <div className="mt-3.5 grid grid-cols-3 gap-1.5">
        {BOWL_TIMBRES.map((t) => {
          const active = bowlTimbre === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                onBowlTimbreChange(t.id);
                triggerStrike(undefined, undefined, bowlHz, t.id);
              }}
              className={`rounded-2xl border px-2 py-2 text-center transition ${
                active
                  ? 'border-cyan-200/45 bg-cyan-200/14 text-cyan-50 shadow-[0_0_16px_rgba(103,232,249,0.18)]'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <div className="text-[11px] font-medium">{t.label}</div>
              <div className="mt-0.5 text-[9px] text-slate-400">{t.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Interactive Resonance Instrument */}
      <div className="my-4 flex flex-col items-center justify-center">
        <div
          ref={bowlRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative flex h-42 w-42 cursor-pointer touch-none items-center justify-center select-none"
        >
          <motion.div
            key={pulseCount}
            initial={{ scale: 0.88, opacity: 0.72 }}
            animate={{ scale: 1.44, opacity: 0 }}
            transition={{ duration: 2.0, ease: 'easeOut' }}
            className={`pointer-events-none absolute inset-2 rounded-full border ${currentTimbre.ringColor}`}
          />

          {isRubbing && (
            <motion.div
              animate={{ scale: [1, 1.09, 1], opacity: [0.35, 0.72, 0.35] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              className="pointer-events-none absolute inset-0 rounded-full bg-cyan-300/15 blur-xl"
            />
          )}

          <motion.div
            whileTap={{ scale: 0.96 }}
            className="relative flex h-36 w-36 items-center justify-center rounded-full shadow-[0_18px_45px_rgba(0,0,0,0.68),0_0_38px_rgba(103,232,249,0.18)]"
            style={{
              background: currentTimbre.outerGrad,
              border: '2.5px solid rgba(255, 255, 255, 0.45)',
            }}
          >
            <div
              className="flex h-26 w-26 flex-col items-center justify-center rounded-full border border-white/25"
              style={{
                background: currentTimbre.innerGrad,
                boxShadow: 'inset 0 8px 24px rgba(0,0,0,0.75)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-100/85" />
              <span className="mt-1 font-serif-poetic text-xs text-amber-50">
                {currentTimbre.label}
              </span>
              <span className="text-[9.5px] tracking-wider text-slate-200/75">
                {isRubbing ? '공명 중...' : `${bowlHz} Hz`}
              </span>
            </div>
          </motion.div>
        </div>

        {/* Auto-Resonance Toggle */}
        <button
          onClick={onToggleAutoResonate}
          className={`mt-1 flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] transition ${
            autoResonate
              ? 'border-cyan-200/45 bg-cyan-300/18 text-cyan-50 shadow-[0_0_16px_rgba(103,232,249,0.2)]'
              : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
          }`}
        >
          <Repeat className={`h-3 w-3 ${autoResonate ? 'animate-spin' : ''}`} />
          {autoResonate ? autoLabel : '자동 울림 켜기 (눈 감고 연속 듣기)'}
        </button>
      </div>

      {/* 8 Healing Frequencies */}
      <div className="grid grid-cols-2 gap-1.5">
        {BOWL_FREQS.map((item) => {
          const active = bowlHz === item.hz;
          return (
            <button
              key={item.hz}
              onClick={() => {
                onBowlHzChange(item.hz);
                triggerStrike(undefined, undefined, item.hz, bowlTimbre);
              }}
              className={`rounded-2xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-amber-200/45 bg-amber-200/14 text-amber-50'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <div className="text-xs font-semibold tabular-nums">{item.label}</div>
              <div className="mt-0.5 text-[10px] text-slate-300/75">{item.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Bowl Size */}
      <div className="mt-3 flex items-center justify-between gap-2">
        {BOWL_SIZES.map((s) => (
          <button
            key={s.id}
            onClick={() => onBowlSizeChange(s.id)}
            className={`flex-1 rounded-xl py-1.5 text-[11px] transition ${
              bowlSize === s.id
                ? 'border border-amber-200/35 bg-amber-200/20 text-amber-100'
                : 'border border-transparent bg-white/[0.04] text-slate-400 hover:text-slate-200'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </motion.div>
  );
};
