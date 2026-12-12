import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Sparkles, X } from 'lucide-react';
import type { BowlHz, BreathPatternId } from '../types';
import { audioEngine } from '../audio/audioEngine';

interface BreathPhase {
  label: string;
  sub: string;
  seconds: number;
  targetScale: number;
}

const PATTERNS: Record<
  BreathPatternId,
  { name: string; desc: string; phases: BreathPhase[] }
> = {
  '4-7-8': {
    name: '4-7-8 숙면 호흡',
    desc: '긴장을 풀고 깊은 잠으로 이끌어 줍니다',
    phases: [
      { label: '들이마시기', sub: '코로 천천히 밤공기를', seconds: 4, targetScale: 1 },
      { label: '머무르기', sub: '가슴의 고요를 느끼며', seconds: 7, targetScale: 1 },
      { label: '내쉬기', sub: '입으로 길게 내려놓으며', seconds: 8, targetScale: 0 },
    ],
  },
  '4-4-4-4': {
    name: '4-4-4-4 박스 호흡',
    desc: '불안과 분주한 마음을 고르게 진정시킵니다',
    phases: [
      { label: '들이마시기', sub: '천천히 채워 넣기', seconds: 4, targetScale: 1 },
      { label: '멈추기', sub: '고요히 머무르기', seconds: 4, targetScale: 1 },
      { label: '내쉬기', sub: '부드럽게 비워내기', seconds: 4, targetScale: 0 },
      { label: '쉬어가기', sub: '빈 공간 느끼기', seconds: 4, targetScale: 0 },
    ],
  },
  '5.5-5.5': {
    name: '5.5초 공명 호흡',
    desc: '심박과 자율신경의 자연스러운 균형을 맞춥니다',
    phases: [
      { label: '들이마시기', sub: '부드럽게 열리는 숲', seconds: 5.5, targetScale: 1 },
      { label: '내쉬기', sub: '고요히 가라앉는 숨', seconds: 5.5, targetScale: 0 },
    ],
  },
};

interface BreathingOverlayProps {
  pattern: BreathPatternId;
  onPatternChange: (p: BreathPatternId) => void;
  bowlHz: BowlHz;
  onBreathFactorChange: (factor: number) => void;
  onRipple: () => void;
  onClose: () => void;
}

export const BreathingOverlay: React.FC<BreathingOverlayProps> = ({
  pattern,
  onPatternChange,
  bowlHz,
  onBreathFactorChange,
  onRipple,
  onClose,
}) => {
  const [running, setRunning] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remaining, setRemaining] = useState(PATTERNS[pattern].phases[0].seconds);
  const [cycles, setCycles] = useState(0);
  const [bowlCue, setBowlCue] = useState(true);

  const phases = PATTERNS[pattern].phases;
  const currentPhase = phases[phaseIdx % phases.length];
  const lastPhaseRef = useRef(-1);

  useEffect(() => {
    setPhaseIdx(0);
    setRemaining(PATTERNS[pattern].phases[0].seconds);
    lastPhaseRef.current = -1;
  }, [pattern]);

  useEffect(() => {
    if (!running) {
      onBreathFactorChange(0);
      return;
    }

    const phaseDurationMs = currentPhase.seconds * 1000;
    const startMs = performance.now();
    const startScale =
      phaseIdx === 0
        ? 0
        : phases[(phaseIdx - 1 + phases.length) % phases.length].targetScale;
    const endScale = currentPhase.targetScale;

    if (lastPhaseRef.current !== phaseIdx) {
      lastPhaseRef.current = phaseIdx;
      if (bowlCue && (phaseIdx === 0 || currentPhase.label === '내쉬기')) {
        audioEngine.strikeSingingBowl(bowlHz, 'medium', phaseIdx === 0 ? 0.45 : 0.3);
        onRipple();
      }
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(phaseIdx === 0 ? 25 : 15);
        } catch {
          // ignore unsupported vibration
        }
      }
    }

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startMs;
      const progress = Math.min(1, elapsed / phaseDurationMs);
      const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
      const scale = startScale + (endScale - startScale) * eased;
      onBreathFactorChange(scale);

      const leftSec = Math.max(0, (phaseDurationMs - elapsed) / 1000);
      setRemaining(leftSec);

      if (progress >= 1) {
        const nextIdx = (phaseIdx + 1) % phases.length;
        if (nextIdx === 0) setCycles((c) => c + 1);
        setPhaseIdx(nextIdx);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, phaseIdx, pattern, bowlCue, bowlHz, currentPhase, phases, onBreathFactorChange, onRipple]);

  const orbScale = running
    ? currentPhase.targetScale === 1
      ? 1.28
      : 0.86
    : 1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center px-4 pb-24"
    >
      {/* Pattern Selector Pill (mobile-safe single clean row) */}
      <div className="pointer-events-auto glass-pill mb-6 flex max-w-[94vw] items-center gap-0.5 rounded-full p-1 sm:mb-8 sm:gap-1">
        {(Object.keys(PATTERNS) as BreathPatternId[]).map((id) => {
          const shortLabel =
            id === '4-7-8' ? '4-7-8 숙면' : id === '4-4-4-4' ? '박스 호흡' : '5.5 공명';
          return (
            <button
              key={id}
              onClick={() => onPatternChange(id)}
              className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-all sm:px-3.5 sm:text-xs ${
                pattern === id
                  ? 'bg-amber-200/20 text-amber-100 shadow-[0_0_18px_rgba(253,230,138,0.2)]'
                  : 'text-slate-300/75 hover:text-slate-100'
              }`}
            >
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{PATTERNS[id].name}</span>
            </button>
          );
        })}
        <button
          onClick={onClose}
          className="ml-0.5 shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="호흡 가이드 닫기"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Luminous Breathing Orb */}
      <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
        <motion.div
          animate={{ scale: orbScale, opacity: running ? 0.55 : 0.25 }}
          transition={{ duration: currentPhase.seconds, ease: 'easeInOut' }}
          className="absolute h-56 w-56 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(253,230,138,0.26) 0%, rgba(147,197,253,0.12) 48%, rgba(4,7,17,0) 74%)',
            filter: 'blur(10px)',
          }}
        />
        <motion.div
          animate={{ scale: orbScale }}
          transition={{ duration: currentPhase.seconds, ease: 'easeInOut' }}
          className="flex h-44 w-44 flex-col items-center justify-center rounded-full border border-amber-200/25 bg-slate-950/30 backdrop-blur-xl shadow-[0_0_60px_rgba(253,230,138,0.16)]"
        >
          <span className="font-serif-poetic text-xl tracking-wide text-amber-50">
            {running ? currentPhase.label : '일시정지'}
          </span>
          <span className="mt-1 tabular-nums text-2xl font-light text-amber-200/90">
            {remaining.toFixed(1)}
          </span>
          <span className="mt-1.5 px-3 text-center text-[11px] text-slate-300/80">
            {currentPhase.sub}
          </span>
        </motion.div>
      </div>

      {/* Bottom Controls */}
      <div className="pointer-events-auto mt-6 flex flex-wrap items-center justify-center gap-2 sm:mt-8 sm:gap-3">
        <button
          onClick={() => setRunning((r) => !r)}
          className="glass-pill flex items-center gap-2 rounded-full px-4 py-2 text-xs text-slate-100 transition hover:bg-white/15"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {running ? '잠시 멈춤' : '다시 시작'}
        </button>

        <button
          onClick={() => setBowlCue((b) => !b)}
          className={`glass-pill flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs transition ${
            bowlCue ? 'border-amber-200/35 text-amber-100' : 'text-slate-400'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          싱잉볼 안내 {bowlCue ? '켜짐' : '꺼짐'}
        </button>

        <span className="text-xs text-slate-300/70 tabular-nums">
          {cycles}회 호흡
        </span>
      </div>
    </motion.div>
  );
};
