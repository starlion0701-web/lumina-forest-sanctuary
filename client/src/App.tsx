import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Wind,
  Disc3,
  SlidersHorizontal,
  Timer,
  FlameKindling,
  Wand2,
  Sparkles,
  Volume2,
  VolumeX,
  Maximize2,
  EyeOff,
  X,
} from 'lucide-react';
import type {
  BowlHz,
  BowlSize,
  BowlTimbre,
  BreathPatternId,
  ConstellationStar,
  DockTab,
  HealingPrescription,
  SceneMode,
  SoundMixConfig,
  SoundPreset,
  VisualRipple,
  WorryBurst,
} from './types';
import { audioEngine, DEFAULT_MIX } from './audio/audioEngine';
import {
  addConstellationStar,
  checkServerHealth,
  deleteSoundPreset,
  fetchSoundPresets,
  fetchStars,
  removeConstellationStar,
  saveSoundPreset,
} from './lib/api';
import { FlowBackground } from './components/FlowBackground';
import { InteractiveSkyCanvas } from './components/InteractiveSkyCanvas';
import { BreathingOverlay } from './components/BreathingOverlay';
import { SingingBowlPanel } from './components/SingingBowlPanel';
import { SoundMixerDrawer } from './components/SoundMixerDrawer';
import { TimerSleepDrawer } from './components/TimerSleepDrawer';
import { WorryReleaseModal } from './components/WorryReleaseModal';
import { AiHealingPanel } from './components/AiHealingPanel';
import { ConstellationPanel } from './components/ConstellationPanel';

const DOCK_ITEMS: Array<{
  id: Exclude<DockTab, 'none'>;
  label: string;
  mobileLabel?: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'breath', label: '호흡', icon: Wind },
  { id: 'bowl', label: '싱잉볼', icon: Disc3 },
  { id: 'sound', label: '사운드', icon: SlidersHorizontal },
  { id: 'timer', label: '타이머', icon: Timer },
  { id: 'worry', label: '비우기', icon: FlameKindling },
  { id: 'ai', label: 'AI처방', mobileLabel: 'AI', icon: Wand2 },
  { id: 'stars', label: '별자리', icon: Sparkles },
];

export default function App() {
  const [entered, setEntered] = useState(false);
  const [sceneMode, setSceneMode] = useState<SceneMode>('flow1');
  const [activeTab, setActiveTab] = useState<DockTab>('none');
  const [zenHidden, setZenHidden] = useState(false);
  const [uiIdle, setUiIdle] = useState(false);

  // Audio & Soundscape state
  const [muted, setMuted] = useState(false);
  const [mix, setMix] = useState<SoundMixConfig>(DEFAULT_MIX);
  const [bowlHz, setBowlHz] = useState<BowlHz>(432);
  const [bowlSize, setBowlSize] = useState<BowlSize>('medium');
  const [bowlTimbre, setBowlTimbre] = useState<BowlTimbre>('tibetan');
  const [autoResonate, setAutoResonate] = useState(false);
  const [savedPresets, setSavedPresets] = useState<SoundPreset[]>([]);

  // Breathing & Visual Sync
  const [breathPattern, setBreathPattern] = useState<BreathPatternId>('4-7-8');
  const [breathFactor, setBreathFactor] = useState(0);
  const [ripples, setRipples] = useState<VisualRipple[]>([]);
  const [worryBursts, setWorryBursts] = useState<WorryBurst[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Timer & Sleep Fade-out (wall-clock accurate in background + WakeLock)
  const [durationMin, setDurationMin] = useState(10);
  const [remainingSec, setRemainingSec] = useState(600);
  const [timerRunning, setTimerRunning] = useState(false);
  const [intervalMin, setIntervalMin] = useState(5);
  const [sleepFadeEnabled, setSleepFadeEnabled] = useState(true);
  const [keepScreenOn, setKeepScreenOn] = useState(true);
  const [sleepDimOpacity, setSleepDimOpacity] = useState(0);

  // AI Prescription & Constellation Stars
  const [prescription, setPrescription] = useState<HealingPrescription | null>(null);
  const [stars, setStars] = useState<ConstellationStar[]>([]);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [synced, setSynced] = useState(false);
  const [showConstellationLines, setShowConstellationLines] = useState(true);
  const [selectedStar, setSelectedStar] = useState<ConstellationStar | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  const idleTimerRef = useRef<number | null>(null);
  const timerEndMsRef = useRef<number | null>(null);
  const timerStartMsRef = useRef<number | null>(null);
  const lastIntervalBucketRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3800);
  }, []);

  const emitRipple = useCallback(
    (xNorm = 0.5, yNorm = 0.5, color = 'rgba(253, 230, 138, 0.85)') => {
      const id = Date.now() + Math.random();
      setRipples((prev) => [
        ...prev.slice(-8),
        {
          id,
          x: xNorm,
          y: yNorm,
          color,
          createdAt: Date.now(),
          maxRadius: Math.max(window.innerWidth, window.innerHeight) * 0.48,
        },
      ]);
    },
    []
  );

  // Initial load from FastAPI / Supabase
  useEffect(() => {
    void checkServerHealth().then((h) => setServerOnline(Boolean(h)));
    void fetchStars().then((res) => {
      setStars(res.stars);
      setTotalMinutes(res.totalMinutes);
      setSynced(res.synced);
    });
    void fetchSoundPresets().then(setSavedPresets);
  }, []);

  // Calm Auto-Fade after 5s of inactivity when no drawer is open
  useEffect(() => {
    if (!entered) return;
    const resetIdle = () => {
      setUiIdle(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      if (activeTab === 'none') {
        idleTimerRef.current = window.setTimeout(() => {
          setUiIdle(true);
        }, 5000);
      }
    };

    resetIdle();
    window.addEventListener('pointermove', resetIdle, { passive: true });
    window.addEventListener('pointerdown', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle);
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', resetIdle);
      window.removeEventListener('pointerdown', resetIdle);
      window.removeEventListener('keydown', resetIdle);
    };
  }, [entered, activeTab]);

  // Auto-resonance singing bowl / moktak / waterdrop loop
  useEffect(() => {
    if (!entered || !autoResonate || muted) return;
    const rippleColors: Record<BowlTimbre, string> = {
      tibetan: 'rgba(253, 230, 138, 0.85)',
      crystal: 'rgba(165, 243, 252, 0.85)',
      moktak: 'rgba(253, 186, 116, 0.85)',
      sauna: 'rgba(216, 180, 254, 0.85)',
      bamboo_drop: 'rgba(125, 211, 252, 0.85)',
      chime: 'rgba(153, 246, 228, 0.85)',
    };
    const intervalMs =
      bowlTimbre === 'moktak' ? 2200 : bowlTimbre === 'bamboo_drop' ? 4000 : 9000;
    const id = window.setInterval(() => {
      audioEngine.strikeSingingBowl(bowlHz, bowlSize, 0.65, bowlTimbre);
      emitRipple(0.5, 0.48, rippleColors[bowlTimbre]);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [entered, autoResonate, muted, bowlHz, bowlSize, bowlTimbre, emitRipple]);

  // Sync external lock-screen play/pause MediaSession events
  useEffect(() => {
    audioEngine.setMediaSessionCallback((externalMuted) => {
      setMuted(externalMuted);
    });
  }, []);

  // Screen Wake Lock during active timer (re-acquires when returning from lock)
  useEffect(() => {
    if (!timerRunning || !keepScreenOn) {
      void audioEngine.releaseWakeLock();
      return;
    }
    void audioEngine.requestWakeLock();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && timerRunning && keepScreenOn) {
        void audioEngine.requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void audioEngine.releaseWakeLock();
    };
  }, [timerRunning, keepScreenOn]);

  // Wall-Clock Drift-Proof Meditation & Sleep Countdown (stays exact when screen locks)
  useEffect(() => {
    if (!timerRunning) {
      timerEndMsRef.current = null;
      return;
    }

    const now = Date.now();
    if (!timerEndMsRef.current) {
      timerStartMsRef.current = now;
      timerEndMsRef.current = now + remainingSec * 1000;
      lastIntervalBucketRef.current = 0;
    }
    audioEngine.updateMediaSessionTitle(`빛숲 · 명상 타이머 (${durationMin}분)`);

    const syncClock = () => {
      const endMs = timerEndMsRef.current;
      if (!endMs) return;
      const leftSec = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
      setRemainingSec(leftSec);

      if (leftSec <= 0) {
        timerEndMsRef.current = null;
        setTimerRunning(false);
        audioEngine.updateMediaSessionTitle('빛숲 · Lumina Forest');
        const sessionSec = Math.max(60, durationMin * 60);
        if (!sleepFadeEnabled) {
          audioEngine.strikeSingingBowl(bowlHz, 'large', 0.85, bowlTimbre);
          emitRipple(0.5, 0.45);
        } else {
          setMuted(true);
          audioEngine.setMuted(true);
        }
        void addConstellationStar({
          star_name: prescription?.star_name_suggestion || `${durationMin}분 고요의 별`,
          mood_after: sleepFadeEnabled ? '깊은 휴식' : '평온함',
          mode: 'meditation',
          duration_seconds: sessionSec,
          reflection: `${durationMin}분간의 밤숲 명상을 마쳤습니다.`,
        }).then((newStar) => {
          setStars((s) => [...s, newStar]);
          setTotalMinutes((m) => Math.round((m + sessionSec / 60) * 10) / 10);
          showToast(`밤하늘에 "${newStar.star_name}"이 켜졌습니다 ✦`);
        });
        return;
      }

      // Interval Singing Bowl based on real elapsed wall-clock time
      if (intervalMin > 0 && timerStartMsRef.current && leftSec > 15) {
        const elapsedSec = Math.floor((Date.now() - timerStartMsRef.current) / 1000);
        const bucket = Math.floor(elapsedSec / (intervalMin * 60));
        if (bucket > lastIntervalBucketRef.current) {
          lastIntervalBucketRef.current = bucket;
          if (!muted) {
            audioEngine.strikeSingingBowl(bowlHz, bowlSize, 0.55, bowlTimbre);
            emitRipple(0.5, 0.48);
          }
        }
      }

      // Visual screen dim during last 120s (audio fade is already hardware-scheduled)
      if (sleepFadeEnabled && leftSec <= 120) {
        const ratio = leftSec / 120;
        setSleepDimOpacity((1 - ratio) * 0.72);
      }
    };

    const tickId = window.setInterval(syncClock, 1000);
    document.addEventListener('visibilitychange', syncClock);
    return () => {
      window.clearInterval(tickId);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [
    timerRunning,
    durationMin,
    intervalMin,
    sleepFadeEnabled,
    bowlHz,
    bowlSize,
    bowlTimbre,
    muted,
    prescription,
    emitRipple,
    showToast,
  ]);

  const handleEnterForest = (withSound: boolean) => {
    setEntered(true);
    if (withSound) {
      setMuted(false);
      audioEngine.unlockAndStartAmbient(mix);
      audioEngine.strikeSingingBowl(432, 'medium', 0.62);
      emitRipple(0.5, 0.5);
    } else {
      setMuted(true);
    }
  };

  const handleMixChange = (next: SoundMixConfig) => {
    setMix(next);
    if (!muted) {
      audioEngine.unlockAndStartAmbient(next);
    } else {
      audioEngine.setMix(next);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (!nextMuted) {
      audioEngine.unlockAndStartAmbient(mix);
      audioEngine.setSleepFadeMultiplier(1);
      setSleepDimOpacity(0);
    }
    audioEngine.setMuted(nextMuted);
  };

  const handleReleaseWorry = (text: string, lightStar: boolean) => {
    setWorryBursts((prev) => [
      ...prev.slice(-4),
      { id: Date.now(), text, createdAt: Date.now() },
    ]);
    if (!muted) {
      audioEngine.playStarChime();
    }
    emitRipple(0.5, 0.56, 'rgba(253, 224, 71, 0.7)');
    showToast('복잡한 생각이 반딧불이가 되어 밤하늘로 날아갔어요');

    if (lightStar) {
      void addConstellationStar({
        star_name: '비움의 반딧불 별',
        mood_after: '가벼워짐',
        mode: 'worry_release',
        duration_seconds: 60,
        reflection: '무거운 생각 하나를 숲에 내려놓았습니다.',
      }).then((newStar) => {
        setStars((s) => [...s, newStar]);
        setTotalMinutes((m) => Math.round((m + 1) * 10) / 10);
      });
    }
  };

  const handleApplyPrescription = (p: HealingPrescription) => {
    setPrescription(p);
    setBreathPattern(p.recommended_breath);
    setBowlHz(p.recommended_bowl_hz);
    handleMixChange({ ...DEFAULT_MIX, ...p.recommended_mix });
    setMuted(false);
    audioEngine.setMuted(false);
    audioEngine.strikeSingingBowl(p.recommended_bowl_hz, 'medium', 0.7, bowlTimbre);
    emitRipple(0.5, 0.48);
    showToast(`"${p.title}" 숲 세팅이 적용되었습니다`);
  };

  const handleSavePreset = async (name: string) => {
    const created = await saveSoundPreset(name, mix);
    setSavedPresets((prev) => [created, ...prev]);
    showToast(`"${name}" 사운드 프리셋을 저장했어요`);
  };

  const handleDeletePreset = async (id: string) => {
    await deleteSoundPreset(id);
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddManualStar = async (input: {
    star_name: string;
    mood_after: string;
    reflection: string;
    duration_seconds: number;
  }) => {
    const created = await addConstellationStar({
      ...input,
      mode: 'reflection',
    });
    setStars((prev) => [...prev, created]);
    setTotalMinutes((m) => Math.round((m + input.duration_seconds / 60) * 10) / 10);
    if (!muted) audioEngine.playStarChime();
    emitRipple(created.star_x, created.star_y);
    showToast(`"${created.star_name}"이 밤하늘에 밝혀졌습니다 ✦`);
  };

  const handleDeleteStar = async (id: string) => {
    await removeConstellationStar(id);
    setStars((prev) => prev.filter((s) => s.id !== id));
    if (selectedStar?.id === id) setSelectedStar(null);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const chromeDimmed = uiIdle && activeTab === 'none' && !zenHidden;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#040711]">
      {/* Layer 1: Google Flow Video Background + Procedural Night Forest Fallback */}
      <FlowBackground
        sceneMode={sceneMode}
        dimOpacity={sleepDimOpacity}
        breathFactor={activeTab === 'breath' ? breathFactor : 0}
      />

      {/* Layer 2: Interactive Fireflies, Shooting Stars, Ripples & Constellation */}
      <InteractiveSkyCanvas
        stars={stars}
        showConstellationLines={showConstellationLines}
        ripples={ripples}
        worryBursts={worryBursts}
        breathFactor={activeTab === 'breath' ? breathFactor : 0}
        onSelectStar={(star) => setSelectedStar(star)}
      />

      {/* Initial Entry Veil */}
      <AnimatePresence>
        {!entered && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.7 }}
            className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#040711]/35 px-6 text-center backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.8 }}
              className="max-w-md"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-slate-950/40 px-3.5 py-1 text-[11px] tracking-[0.22em] text-amber-200/90 backdrop-blur-md">
                LUMINA FOREST
              </div>
              <h1 className="mt-4 font-serif-poetic text-4xl font-normal tracking-wide text-amber-50 sm:text-5xl">
                빛숲
              </h1>
              <p className="mt-3 font-serif-poetic text-sm leading-relaxed text-slate-200/85 sm:text-base">
                잠시 모든 소음을 내려놓고,
                <br />
                별빛과 반딧불이가 머무는 밤의 숲으로 들어오세요.
              </p>

              <div className="mt-8 flex flex-col items-center gap-3">
                <button
                  onClick={() => handleEnterForest(true)}
                  className="group relative overflow-hidden rounded-full border border-amber-200/45 bg-amber-200/18 px-8 py-3.5 text-sm font-medium text-amber-50 shadow-[0_0_40px_rgba(253,230,138,0.22)] backdrop-blur-xl transition hover:scale-[1.02] hover:bg-amber-200/28"
                >
                  숲으로 입장하기 · 소리 켜기
                </button>
                <button
                  onClick={() => handleEnterForest(false)}
                  className="text-xs text-slate-300/70 underline-offset-4 transition hover:text-slate-100 hover:underline"
                >
                  고요하게 소리 없이 둘러보기
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Layer 3: Minimal Top Header (clean mobile non-wrapping row) */}
      {entered && !zenHidden && (
        <header
          className={`pt-safe fixed top-0 right-0 left-0 z-30 flex items-center justify-between gap-2 px-3 pb-2 sm:px-6 sm:py-4 transition-opacity duration-700 ${
            chromeDimmed ? 'opacity-15 hover:opacity-100' : 'opacity-100'
          }`}
        >
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <div className="glass-pill flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 sm:px-3.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  serverOnline
                    ? 'bg-emerald-300 shadow-[0_0_8px_#6ee7b7]'
                    : 'bg-amber-200/80 shadow-[0_0_8px_#fde68a]'
                }`}
                title={serverOnline ? '클라우드·AI 연결됨' : '오프라인 힐링 모드'}
              />
              <span className="font-serif-poetic text-xs tracking-wide text-amber-50 sm:text-sm">
                빛숲
              </span>
              <span className="hidden text-[10px] tracking-[0.18em] text-slate-400 md:inline">
                LUMINA FOREST
              </span>
            </div>

            {/* Mobile: compact 1-tap scene cycle pill */}
            <button
              onClick={() =>
                setSceneMode((prev) =>
                  prev === 'flow1' ? 'flow2' : prev === 'flow2' ? 'canvas' : 'flow1'
                )
              }
              className="glass-pill shrink-0 rounded-full px-2.5 py-1.5 text-[10.5px] font-medium text-cyan-100 sm:hidden"
              title="배경 전환"
            >
              {sceneMode === 'flow1' ? '숲 I' : sceneMode === 'flow2' ? '숲 II' : '캔버스'}
            </button>

            {/* Desktop: 3-way scene switcher */}
            <div className="glass-pill hidden items-center gap-0.5 rounded-full p-0.5 text-[10px] sm:flex">
              {(
                [
                  { id: 'flow1', label: '숲 I' },
                  { id: 'flow2', label: '숲 II' },
                  { id: 'canvas', label: '캔버스' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSceneMode(s.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 transition ${
                    sceneMode === s.id
                      ? 'bg-cyan-200/20 text-cyan-50 shadow-[0_0_12px_rgba(103,232,249,0.22)]'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Active Timer Mini Pill */}
            {timerRunning && (
              <button
                onClick={() => setActiveTab('timer')}
                className="glass-pill flex items-center gap-1 rounded-full border-amber-200/35 px-2.5 py-1.5 text-[11px] tabular-nums text-amber-100 sm:px-3 sm:text-xs"
              >
                <Timer className="h-3 w-3 text-amber-200 sm:h-3.5 sm:w-3.5" />
                {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:
                {String(remainingSec % 60).padStart(2, '0')}
              </button>
            )}

            {/* Star Count Pill */}
            <button
              onClick={() => setActiveTab((t) => (t === 'stars' ? 'none' : 'stars'))}
              className="glass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] text-amber-100/90 transition hover:bg-white/10 sm:px-3 sm:text-xs"
              title="나의 밤하늘 별자리"
            >
              <Sparkles className="h-3 w-3 text-amber-200 sm:h-3.5 sm:w-3.5" />
              <span className="tabular-nums">{stars.length}</span>
            </button>

            {/* Mute Toggle */}
            <button
              onClick={handleToggleMute}
              className="glass-pill rounded-full p-2 text-slate-200 transition hover:bg-white/10 hover:text-amber-100"
              aria-label={muted ? '소리 켜기' : '음소거'}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </button>

            {/* Zen Immersion Mode (hide all UI) */}
            <button
              onClick={() => {
                setActiveTab('none');
                setZenHidden(true);
              }}
              className="glass-pill rounded-full p-2 text-slate-200 transition hover:bg-white/10 hover:text-amber-100"
              title="화면 완전히 비우기 (몰입 모드)"
            >
              <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="glass-pill hidden rounded-full p-2 text-slate-200 transition hover:bg-white/10 hover:text-amber-100 sm:flex"
              title="전체화면"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* Zen Mode Wake Tap Button */}
      {entered && zenHidden && (
        <button
          onClick={() => setZenHidden(false)}
          className="fixed right-5 bottom-5 z-30 rounded-full border border-white/10 bg-slate-950/35 px-3.5 py-1.5 text-[11px] text-slate-300/60 backdrop-blur-md transition hover:bg-slate-950/70 hover:text-amber-100"
        >
          메뉴 보기
        </button>
      )}

      {/* Subtle Ambient Poetic Caption when idle on pure forest */}
      {entered && activeTab === 'none' && !zenHidden && !selectedStar && (
        <div
          className={`pointer-events-none fixed bottom-28 left-1/2 z-20 -translate-x-1/2 text-center transition-opacity duration-1000 ${
            chromeDimmed ? 'opacity-35' : 'opacity-80'
          }`}
        >
          <p className="font-serif-poetic text-xs tracking-wide text-slate-200/75 sm:text-sm">
            {prescription
              ? `“${prescription.title}” · 밤하늘을 탭하면 별똥별이 흐릅니다`
              : '밤하늘을 부드럽게 쓸어 반딧불이와 함께 쉬어 보세요'}
          </p>
        </div>
      )}

      {/* Selected Constellation Star Floating Card */}
      <AnimatePresence>
        {selectedStar && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="glass-panel fixed top-20 left-1/2 z-30 w-[86vw] max-w-xs -translate-x-1/2 rounded-2xl p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shadow-[0_0_12px_currentColor]"
                  style={{
                    backgroundColor: selectedStar.star_color,
                    color: selectedStar.star_color,
                  }}
                />
                <span className="font-serif-poetic text-sm text-amber-50">
                  {selectedStar.star_name}
                </span>
              </div>
              <button
                onClick={() => setSelectedStar(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {selectedStar.mood_after && (
              <div className="mt-1 text-[11px] text-amber-200/80">
                그날의 마음 · {selectedStar.mood_after}
              </div>
            )}
            {selectedStar.reflection && (
              <p className="mt-2 font-serif-poetic text-xs leading-relaxed text-slate-200/90">
                “{selectedStar.reflection}”
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-pill pointer-events-none fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full border-amber-200/30 px-4 py-2 text-xs text-amber-100 shadow-lg"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Feature Panels */}
      <AnimatePresence mode="wait">
        {entered && activeTab === 'breath' && (
          <BreathingOverlay
            key="breath"
            pattern={breathPattern}
            onPatternChange={setBreathPattern}
            bowlHz={bowlHz}
            onBreathFactorChange={setBreathFactor}
            onRipple={() => emitRipple(0.5, 0.48)}
            onClose={() => {
              setBreathFactor(0);
              setActiveTab('none');
            }}
          />
        )}

        {entered && activeTab === 'bowl' && (
          <SingingBowlPanel
            key="bowl"
            bowlHz={bowlHz}
            onBowlHzChange={setBowlHz}
            bowlSize={bowlSize}
            onBowlSizeChange={setBowlSize}
            bowlTimbre={bowlTimbre}
            onBowlTimbreChange={setBowlTimbre}
            autoResonate={autoResonate}
            onToggleAutoResonate={() => {
              const next = !autoResonate;
              setAutoResonate(next);
              if (next) {
                setMuted(false);
                audioEngine.setMuted(false);
                audioEngine.strikeSingingBowl(bowlHz, bowlSize, 0.7, bowlTimbre);
                emitRipple(0.5, 0.48);
              }
            }}
            onStrikeVisual={(x, y, color) => emitRipple(x, y, color)}
            onClose={() => setActiveTab('none')}
          />
        )}

        {entered && activeTab === 'sound' && (
          <SoundMixerDrawer
            key="sound"
            mix={mix}
            onChangeMix={handleMixChange}
            savedPresets={savedPresets}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onClose={() => setActiveTab('none')}
          />
        )}

        {entered && activeTab === 'timer' && (
          <TimerSleepDrawer
            key="timer"
            durationMin={durationMin}
            remainingSec={remainingSec}
            running={timerRunning}
            intervalMin={intervalMin}
            sleepFadeEnabled={sleepFadeEnabled}
            keepScreenOn={keepScreenOn}
            onSelectDuration={(m) => {
              setDurationMin(m);
              setRemainingSec(m * 60);
              setTimerRunning(false);
              timerEndMsRef.current = null;
              lastIntervalBucketRef.current = 0;
              setSleepDimOpacity(0);
              audioEngine.cancelScheduledTimerAudio();
            }}
            onToggleRun={() => {
              const targetSec = remainingSec === 0 ? durationMin * 60 : remainingSec;
              if (!timerRunning) {
                if (remainingSec === 0) setRemainingSec(durationMin * 60);
                timerStartMsRef.current = Date.now();
                timerEndMsRef.current = Date.now() + targetSec * 1000;
                lastIntervalBucketRef.current = 0;
                setSleepDimOpacity(0);
                setMuted(false);
                audioEngine.setMuted(false);
                audioEngine.unlockAndStartAmbient(mix);
                audioEngine.scheduleSleepTimerAudio(targetSec, sleepFadeEnabled);
                audioEngine.strikeSingingBowl(bowlHz, 'medium', 0.55, bowlTimbre);
                emitRipple(0.5, 0.5);
                showToast('타이머 시작 · 화면을 꺼도 백그라운드 재생됩니다');
              } else {
                timerEndMsRef.current = null;
                audioEngine.cancelScheduledTimerAudio();
              }
              setTimerRunning((r) => !r);
            }}
            onReset={() => {
              setTimerRunning(false);
              setRemainingSec(durationMin * 60);
              timerEndMsRef.current = null;
              lastIntervalBucketRef.current = 0;
              setSleepDimOpacity(0);
              audioEngine.cancelScheduledTimerAudio();
            }}
            onIntervalChange={setIntervalMin}
            onToggleSleepFade={() => {
              const nextFade = !sleepFadeEnabled;
              setSleepFadeEnabled(nextFade);
              if (timerRunning && timerEndMsRef.current) {
                const leftSec = Math.max(1, Math.ceil((timerEndMsRef.current - Date.now()) / 1000));
                audioEngine.scheduleSleepTimerAudio(leftSec, nextFade);
              }
            }}
            onToggleKeepScreenOn={() => setKeepScreenOn((k) => !k)}
            onClose={() => setActiveTab('none')}
          />
        )}

        {entered && activeTab === 'worry' && (
          <WorryReleaseModal
            key="worry"
            onRelease={handleReleaseWorry}
            onClose={() => setActiveTab('none')}
          />
        )}

        {entered && activeTab === 'ai' && (
          <AiHealingPanel
            key="ai"
            activePrescription={prescription}
            onPrescriptionReady={setPrescription}
            onApplyPrescription={handleApplyPrescription}
            onClose={() => setActiveTab('none')}
          />
        )}

        {entered && activeTab === 'stars' && (
          <ConstellationPanel
            key="stars"
            stars={stars}
            totalMinutes={totalMinutes}
            synced={synced}
            showLines={showConstellationLines}
            onToggleLines={() => setShowConstellationLines((v) => !v)}
            onAddStar={handleAddManualStar}
            onDeleteStar={handleDeleteStar}
            onClose={() => setActiveTab('none')}
          />
        )}
      </AnimatePresence>

      {/* Layer 3: Floating Glass Dock (mobile 7-col responsive safe-area fit) */}
      {entered && !zenHidden && (
        <nav
          aria-label="빛숲 명상 도구"
          className={`pb-safe fixed right-0 bottom-0 left-0 z-30 flex justify-center px-2 transition-opacity duration-700 ${
            chromeDimmed ? 'opacity-15 hover:opacity-100' : 'opacity-100'
          }`}
        >
          <div className="glass-dock grid w-full max-w-[460px] grid-cols-7 gap-0.5 rounded-full px-1.5 py-1.5 sm:gap-1 sm:px-3">
            {DOCK_ITEMS.map(({ id, label, mobileLabel, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    setSelectedStar(null);
                    setActiveTab((prev) => (prev === id ? 'none' : id));
                  }}
                  className={`relative flex min-w-0 flex-col items-center justify-center rounded-full px-0.5 py-1.5 transition-all sm:px-2 ${
                    active
                      ? 'bg-amber-200/18 text-amber-100 shadow-[0_0_18px_rgba(253,230,138,0.18)]'
                      : 'text-slate-300/80 hover:bg-white/[0.06] hover:text-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                  <span className="mt-0.5 whitespace-nowrap text-[9.5px] leading-none font-medium tracking-tight sm:text-[10px]">
                    {mobileLabel ? (
                      <>
                        <span className="sm:hidden">{mobileLabel}</span>
                        <span className="hidden sm:inline">{label}</span>
                      </>
                    ) : (
                      label
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
