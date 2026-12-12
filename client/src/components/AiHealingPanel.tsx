import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Volume2, VolumeX, Wand2, CheckCircle2, X, Loader2 } from 'lucide-react';
import type { HealingPrescription } from '../types';
import { requestHealingPrescription } from '../lib/api';

const QUICK_FEELINGS = [
  { tag: '불면', text: '생각이 많아서 잠이 쉽게 오지 않아요' },
  { tag: '지침', text: '오늘 하루가 너무 길고 몸과 마음이 지쳤어요' },
  { tag: '불안', text: '앞일이 걱정되고 가슴이 조금 답답해요' },
  { tag: '복잡함', text: '머릿속이 시끄러워서 잠시 비우고 싶어요' },
];

interface AiHealingPanelProps {
  activePrescription: HealingPrescription | null;
  onPrescriptionReady: (p: HealingPrescription) => void;
  onApplyPrescription: (p: HealingPrescription) => void;
  onClose: () => void;
}

export const AiHealingPanel: React.FC<AiHealingPanelProps> = ({
  activePrescription,
  onPrescriptionReady,
  onApplyPrescription,
  onClose,
}) => {
  const [feeling, setFeeling] = useState('');
  const [moodTag, setMoodTag] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSubmit = async (e?: React.FormEvent, overrideText?: string, overrideTag?: string) => {
    e?.preventDefault();
    const query = (overrideText ?? feeling).trim();
    if (!query || loading) return;
    setLoading(true);
    setApplied(false);
    try {
      const result = await requestHealingPrescription(query, overrideTag ?? moodTag);
      onPrescriptionReady(result);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceGuide = () => {
    if (!activePrescription || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const script = [
      activePrescription.empathy_message,
      ...activePrescription.guided_steps.map((s) => s.text),
    ].join(' ... ');

    const utter = new SpeechSynthesisUtterance(script);
    utter.lang = 'ko-KR';
    utter.rate = 0.84;
    utter.pitch = 0.94;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ duration: 0.25 }}
      className="glass-panel drawer-safe-bottom fixed left-1/2 z-30 max-h-[68dvh] w-[calc(100vw-20px)] max-w-md -translate-x-1/2 overflow-y-auto lumina-scroll rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-200" />
          <h2 className="font-serif-poetic text-lg text-amber-50">
            AI 빛숲 마음 처방
          </h2>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="AI 처방 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-1 text-[11px] text-slate-300/75">
        지금의 기분을 들려주시면 Gemini가 맞춤 명상 대본과 숲의 소리·호흡을 조합해 드려요
      </p>

      {/* Quick Emotion Chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_FEELINGS.map((q) => (
          <button
            key={q.tag}
            type="button"
            onClick={() => {
              setFeeling(q.text);
              setMoodTag(q.tag);
              void handleSubmit(undefined, q.text, q.tag);
            }}
            className="rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] text-slate-200 transition hover:border-amber-200/35 hover:bg-amber-200/12 hover:text-amber-100"
          >
            #{q.tag}
          </button>
        ))}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 flex gap-2">
        <input
          type="text"
          value={feeling}
          onChange={(e) => setFeeling(e.target.value)}
          placeholder="지금 어떤 마음이 드나요?"
          className="flex-1 rounded-2xl border border-white/12 bg-slate-950/55 px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-200/40 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !feeling.trim()}
          className="flex items-center gap-1.5 rounded-2xl border border-amber-200/35 bg-amber-200/18 px-4 py-2.5 text-xs font-medium text-amber-50 transition hover:bg-amber-200/28 disabled:opacity-40"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Wand2 className="h-3.5 w-3.5" />
          )}
          처방
        </button>
      </form>

      {/* Prescription Result */}
      {activePrescription && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-3.5 rounded-2xl border border-amber-200/20 bg-slate-950/45 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] tracking-wider text-amber-200/75">
                오늘의 숲 처방전
              </div>
              <h3 className="font-serif-poetic text-base text-amber-50">
                {activePrescription.title}
              </h3>
            </div>
            <button
              onClick={toggleVoiceGuide}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${
                speaking
                  ? 'border-amber-200/45 bg-amber-200/20 text-amber-100'
                  : 'border-white/12 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              {speaking ? (
                <VolumeX className="h-3 w-3" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              {speaking ? '낭독 중지' : '음성 안내'}
            </button>
          </div>

          <p className="font-serif-poetic text-xs leading-relaxed text-slate-200/90">
            “{activePrescription.empathy_message}”
          </p>

          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <span className="rounded-full bg-indigo-400/15 px-2.5 py-0.5 text-indigo-200">
              추천 호흡 · {activePrescription.recommended_breath}
            </span>
            <span className="rounded-full bg-amber-300/15 px-2.5 py-0.5 text-amber-200">
              싱잉볼 · {activePrescription.recommended_bowl_hz}Hz
            </span>
          </div>

          {/* Guided Steps */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            {activePrescription.guided_steps.map((step, idx) => (
              <div key={idx} className="flex gap-2.5 text-xs">
                <span className="mt-0.5 shrink-0 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-amber-200/85">
                  {step.phase}
                </span>
                <p className="leading-relaxed text-slate-300/90">{step.text}</p>
              </div>
            ))}
          </div>

          <button
            onClick={() => {
              onApplyPrescription(activePrescription);
              setApplied(true);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200/40 bg-amber-200/20 py-2.5 text-xs font-medium text-amber-50 transition hover:bg-amber-200/30"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {applied
              ? '숲의 소리·호흡·싱잉볼이 적용되었습니다'
              : '이 처방으로 숲 소리 · 호흡 · 싱잉볼 자동 세팅'}
          </button>
        </motion.div>
      )}
    </motion.div>
  );
};
