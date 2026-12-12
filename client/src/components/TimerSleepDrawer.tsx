import React from 'react';
import { motion } from 'framer-motion';
import { Bell, Moon, Play, Pause, RotateCcw, Smartphone, X } from 'lucide-react';

const PRESET_MINUTES = [3, 5, 10, 15, 30, 60];
const INTERVAL_OPTIONS = [
  { label: '없음', value: 0 },
  { label: '3분', value: 3 },
  { label: '5분', value: 5 },
  { label: '10분', value: 10 },
];

interface TimerSleepDrawerProps {
  durationMin: number;
  remainingSec: number;
  running: boolean;
  intervalMin: number;
  sleepFadeEnabled: boolean;
  keepScreenOn: boolean;
  onSelectDuration: (min: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onIntervalChange: (min: number) => void;
  onToggleSleepFade: () => void;
  onToggleKeepScreenOn: () => void;
  onClose: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TimerSleepDrawer: React.FC<TimerSleepDrawerProps> = ({
  durationMin,
  remainingSec,
  running,
  intervalMin,
  sleepFadeEnabled,
  keepScreenOn,
  onSelectDuration,
  onToggleRun,
  onReset,
  onIntervalChange,
  onToggleSleepFade,
  onToggleKeepScreenOn,
  onClose,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ duration: 0.25 }}
      className="glass-panel drawer-safe-bottom fixed left-1/2 z-30 max-h-[68dvh] w-[calc(100vw-20px)] max-w-md -translate-x-1/2 overflow-y-auto lumina-scroll rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-serif-poetic text-base text-amber-50 sm:text-lg">
            명상 & 수면 타이머
          </h2>
          <p className="text-[11px] text-slate-300/75">
            휴대폰 화면을 꺼도 백그라운드에서 소리와 타이머가 이어집니다
          </p>
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="타이머 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Clock Display */}
      <div className="my-4 flex flex-col items-center">
        <div className="tabular-nums text-4xl font-light tracking-wider text-amber-50 sm:text-5xl">
          {formatClock(remainingSec)}
        </div>
        <div className="mt-3.5 flex items-center gap-2.5">
          <button
            onClick={onToggleRun}
            className="flex items-center gap-2 rounded-full border border-amber-200/40 bg-amber-200/20 px-6 py-2.5 text-xs font-medium text-amber-50 shadow-[0_0_24px_rgba(253,230,138,0.2)] transition hover:bg-amber-200/30"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? '일시정지' : '명상 시작'}
          </button>
          <button
            onClick={onReset}
            className="rounded-full border border-white/12 bg-white/[0.05] p-2.5 text-slate-300 transition hover:bg-white/12 hover:text-white"
            aria-label="타이머 초기화"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Duration Presets (3 cols on mobile, 6 cols on desktop) */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {PRESET_MINUTES.map((m) => (
          <button
            key={m}
            onClick={() => onSelectDuration(m)}
            className={`rounded-xl py-2 text-xs tabular-nums transition ${
              durationMin === m
                ? 'border border-amber-200/40 bg-amber-200/18 text-amber-100'
                : 'border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
            }`}
          >
            {m}분
          </button>
        ))}
      </div>

      {/* Interval Singing Bowl */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
        <div className="flex items-center gap-2 text-xs text-slate-200">
          <Bell className="h-3.5 w-3.5 text-amber-200/80" />
          인터벌 싱잉볼
        </div>
        <div className="flex gap-1">
          {INTERVAL_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onIntervalChange(opt.value)}
              className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                intervalMin === opt.value
                  ? 'bg-amber-200/20 text-amber-100'
                  : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sleep Fade-out */}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Moon className="h-4 w-4 shrink-0 text-indigo-300" />
          <div className="min-w-0">
            <div className="text-xs text-slate-100">수면 페이드아웃</div>
            <div className="text-[10px] text-slate-400">
              마지막 2분간 소리와 화면이 서서히 꺼집니다
            </div>
          </div>
        </div>
        <button
          onClick={onToggleSleepFade}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${
            sleepFadeEnabled ? 'bg-amber-300/60' : 'bg-slate-700/80'
          }`}
          aria-pressed={sleepFadeEnabled}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              sleepFadeEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Keep Screen Awake (Wake Lock) */}
      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Smartphone className="h-4 w-4 shrink-0 text-cyan-300" />
          <div className="min-w-0">
            <div className="text-xs text-slate-100">타이머 중 화면 꺼짐 방지</div>
            <div className="text-[10px] text-slate-400">
              켜두면 화면이 유지되며, 직접 잠가도 백그라운드 재생됩니다
            </div>
          </div>
        </div>
        <button
          onClick={onToggleKeepScreenOn}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${
            keepScreenOn ? 'bg-cyan-300/60' : 'bg-slate-700/80'
          }`}
          aria-pressed={keepScreenOn}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              keepScreenOn ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </motion.div>
  );
};
