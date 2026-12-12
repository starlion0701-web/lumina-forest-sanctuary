import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FlameKindling, Send, X } from 'lucide-react';

interface WorryReleaseModalProps {
  onRelease: (text: string, lightStar: boolean) => void;
  onClose: () => void;
}

export const WorryReleaseModal: React.FC<WorryReleaseModalProps> = ({
  onRelease,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [lightStar, setLightStar] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onRelease(text.trim(), lightStar);
    setText('');
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.97 }}
      transition={{ duration: 0.25 }}
      className="glass-panel drawer-safe-bottom fixed left-1/2 z-30 w-[calc(100vw-20px)] max-w-md -translate-x-1/2 rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlameKindling className="h-4 w-4 text-amber-200" />
          <h2 className="font-serif-poetic text-lg text-amber-50">
            마음 비우기 · 반딧불이 날리기
          </h2>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="마음 비우기 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-slate-300/80">
        오늘 머릿속을 맴도는 걱정이나 무거운 생각을 짧게 적어 보세요.
        어디에도 기록되지 않고 빛나는 반딧불이가 되어 밤하늘 너머로 날아갑니다.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={140}
          placeholder="예: 내일 발표를 잘 해낼 수 있을까 걱정돼..."
          className="w-full resize-none rounded-2xl border border-white/12 bg-slate-950/55 px-4 py-3 text-sm text-amber-50 placeholder:text-slate-500 focus:border-amber-200/40 focus:outline-none"
        />

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={lightStar}
            onChange={(e) => setLightStar(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-amber-300"
          />
          마음을 비운 흔적으로 밤하늘에 고요한 별 하나 켜두기
        </label>

        <button
          type="submit"
          disabled={!text.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-200/40 bg-gradient-to-r from-amber-300/25 via-amber-200/20 to-yellow-200/25 py-3 text-xs font-medium text-amber-50 shadow-[0_0_24px_rgba(253,230,138,0.18)] transition hover:from-amber-300/35 hover:to-yellow-200/35 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          반딧불이로 밤하늘에 날려보내기
        </button>
      </form>
    </motion.div>
  );
};
