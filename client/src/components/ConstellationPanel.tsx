import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import type { ConstellationStar } from '../types';

const MOOD_CHIPS = ['평온함', '가벼워짐', '따뜻함', '차분함', '졸림', '감사함'];

interface ConstellationPanelProps {
  stars: ConstellationStar[];
  totalMinutes: number;
  synced: boolean;
  showLines: boolean;
  onToggleLines: () => void;
  onAddStar: (input: {
    star_name: string;
    mood_after: string;
    reflection: string;
    duration_seconds: number;
  }) => Promise<void>;
  onDeleteStar: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ConstellationPanel: React.FC<ConstellationPanelProps> = ({
  stars,
  totalMinutes,
  synced,
  showLines,
  onToggleLines,
  onAddStar,
  onDeleteStar,
  onClose,
}) => {
  const [starName, setStarName] = useState('');
  const [moodAfter, setMoodAfter] = useState('평온함');
  const [reflection, setReflection] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onAddStar({
        star_name: starName.trim() || `${moodAfter}의 별`,
        mood_after: moodAfter,
        reflection: reflection.trim(),
        duration_seconds: 300,
      });
      setStarName('');
      setReflection('');
    } finally {
      setSubmitting(false);
    }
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
        <div>
          <h2 className="font-serif-poetic text-lg text-amber-50">
            나의 밤하늘 별자리
          </h2>
          <p className="text-[11px] text-slate-300/75">
            명상을 마칠 때마다 밤하늘에 나만의 별이 하나씩 켜집니다
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="별자리 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center">
          <div className="tabular-nums text-lg font-medium text-amber-200">
            {stars.length}
          </div>
          <div className="text-[10px] text-slate-400">켜진 별</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center">
          <div className="tabular-nums text-lg font-medium text-sky-200">
            {totalMinutes}분
          </div>
          <div className="text-[10px] text-slate-400">고요한 시간</div>
        </div>
        <button
          onClick={onToggleLines}
          className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center transition hover:bg-white/[0.08]"
        >
          {showLines ? (
            <Eye className="h-4 w-4 text-amber-200" />
          ) : (
            <EyeOff className="h-4 w-4 text-slate-400" />
          )}
          <div className="mt-1 text-[10px] text-slate-300">
            별자리선 {showLines ? '켬' : '끔'}
          </div>
        </button>
      </div>

      {/* Light a New Star Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="mt-4 space-y-2.5 rounded-2xl border border-amber-200/20 bg-slate-950/45 p-3.5"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-amber-100">
            <Sparkles className="h-3.5 w-3.5" />
            지금 밤하늘에 새 별 밝히기
          </span>
          <span className="text-[10px] text-slate-400">
            {synced ? 'Supabase 동기화됨' : '로컬 저장'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {MOOD_CHIPS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMoodAfter(m)}
              className={`rounded-full px-2.5 py-1 text-[10px] transition ${
                moodAfter === m
                  ? 'bg-amber-200/25 text-amber-100'
                  : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={starName}
          onChange={(e) => setStarName(e.target.value)}
          placeholder="별 이름 (비워두면 자동 작명)"
          maxLength={24}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-200/40 focus:outline-none"
        />
        <input
          type="text"
          value={reflection}
          onChange={(e) => setReflection(e.target.value)}
          placeholder="오늘 마음에 남기고 싶은 한 줄 (선택)"
          maxLength={120}
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-200/40 focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200/35 bg-amber-200/18 py-2 text-xs font-medium text-amber-50 transition hover:bg-amber-200/28 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          별자리 기록 남기기
        </button>
      </form>

      {/* Star Timeline */}
      <div className="mt-4 space-y-2">
        {stars.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400">
            아직 밤하늘에 켜진 별이 없어요. 첫 번째 별을 밝혀 보세요.
          </div>
        ) : (
          [...stars].reverse().map((s) => (
            <div
              key={s.id}
              className="flex items-start justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full shadow-[0_0_10px_currentColor]"
                  style={{ backgroundColor: s.star_color || '#FDE68A', color: s.star_color || '#FDE68A' }}
                />
                <div>
                  <div className="text-xs font-medium text-amber-50">
                    {s.star_name}
                    {s.mood_after && (
                      <span className="ml-1.5 text-[10px] font-normal text-amber-200/75">
                        · {s.mood_after}
                      </span>
                    )}
                  </div>
                  {s.reflection && (
                    <p className="mt-0.5 text-[11px] text-slate-300/80">
                      {s.reflection}
                    </p>
                  )}
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    {s.created_at
                      ? new Date(s.created_at).toLocaleDateString('ko-KR', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '방금'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => void onDeleteStar(s.id)}
                className="p-1 text-slate-500 hover:text-rose-300"
                aria-label="별 삭제"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
};
