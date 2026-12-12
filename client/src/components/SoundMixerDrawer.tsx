import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ThermometerSun,
  Hammer,
  Droplets,
  Wind,
  Bug,
  CloudRain,
  Waves,
  Flame,
  ShipWheel,
  Sparkle,
  Radio,
  Headphones,
  BookmarkPlus,
  Trash2,
  X,
} from 'lucide-react';
import type { SoundMixConfig, SoundPreset } from '../types';

const SOUND_CHANNELS: Array<{
  key: keyof SoundMixConfig;
  label: string;
  sub?: string;
  icon: React.FC<{ className?: string }>;
}> = [
    { key: 'sauna', label: '편백 사우나 우웅 소리', sub: '저주파 안정', icon: ThermometerSun },
    { key: 'moktak', label: '산사 목탁 느린 리듬', sub: '똑 · 똑', icon: Hammer },
    { key: 'waterdrop', label: '대나무 정원 물방울', sub: '고요한 울림', icon: Droplets },
    { key: 'ocean', label: '잔잔한 밤바다 파도', sub: '호흡 파동', icon: ShipWheel },
    { key: 'wind', label: '밤바람과 나뭇잎', icon: Wind },
    { key: 'rain', label: '잔잔한 밤비', icon: CloudRain },
    { key: 'fire', label: '타닥거리는 모닥불', icon: Flame },
    { key: 'crickets', label: '풀벌레 · 귀뚜라미', icon: Bug },
    { key: 'stream', label: '숲속 시냇물', icon: Waves },
    { key: 'pink', label: '포근한 핑크 노이즈', sub: '수면 덮개', icon: Sparkle },
    { key: 'drone', label: '432Hz 치유 드론', icon: Radio },
    { key: 'binaural', label: '세타파 바이노럴', sub: '이어폰 권장', icon: Headphones },
  ];

const ZERO_MIX: SoundMixConfig = {
  sauna: 0,
  moktak: 0,
  waterdrop: 0,
  wind: 0,
  crickets: 0,
  rain: 0,
  stream: 0,
  fire: 0,
  ocean: 0,
  pink: 0,
  drone: 0,
  binaural: 0,
};

const BUILTIN_PRESETS: Array<{ name: string; mix: SoundMixConfig }> = [
  {
    name: '편백 사우나 휴식',
    mix: { ...ZERO_MIX, sauna: 0.72, waterdrop: 0.28, pink: 0.18 },
  },
  {
    name: '산사 목탁 명상',
    mix: { ...ZERO_MIX, moktak: 0.65, wind: 0.34, waterdrop: 0.36 },
  },
  {
    name: '반딧불이 밤숲',
    mix: { ...ZERO_MIX, sauna: 0.22, wind: 0.42, crickets: 0.34, drone: 0.2 },
  },
  {
    name: '달빛 밤바다',
    mix: { ...ZERO_MIX, ocean: 0.68, sauna: 0.25, pink: 0.16, binaural: 0.15 },
  },
  {
    name: '밤비 · 모닥불',
    mix: { ...ZERO_MIX, rain: 0.62, fire: 0.45, sauna: 0.2 },
  },
];

interface SoundMixerDrawerProps {
  mix: SoundMixConfig;
  onChangeMix: (next: SoundMixConfig) => void;
  savedPresets: SoundPreset[];
  onSavePreset: (name: string) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
  onClose: () => void;
}

export const SoundMixerDrawer: React.FC<SoundMixerDrawerProps> = ({
  mix,
  onChangeMix,
  savedPresets,
  onSavePreset,
  onDeletePreset,
  onClose,
}) => {
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSaving(true);
    try {
      await onSavePreset(presetName.trim());
      setPresetName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ duration: 0.26 }}
      className="glass-panel drawer-safe-bottom fixed left-1/2 z-30 max-h-[68dvh] w-[calc(100vw-20px)] max-w-md -translate-x-1/2 overflow-y-auto lumina-scroll rounded-3xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif-poetic text-lg text-amber-50">
            안정 사운드스케이프
          </h2>
          <p className="text-[11px] text-slate-300/75">
            편백 사우나 공명·목탁·물방울·자연음을 취향대로 섞어 보세요
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
          aria-label="사운드 믹서 닫기"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Built-in Quick Presets */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {BUILTIN_PRESETS.map((p) => (
          <button
            key={p.name}
            onClick={() => onChangeMix(p.mix)}
            className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] text-slate-200 transition hover:border-cyan-200/40 hover:bg-cyan-200/12 hover:text-cyan-50"
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* Sliders */}
      <div className="mt-4 space-y-3">
        {SOUND_CHANNELS.map(({ key, label, sub, icon: Icon }) => {
          const val = mix[key] ?? 0;
          return (
            <div key={key} className="flex items-center gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${val > 0.02
                  ? 'border-cyan-200/35 bg-cyan-200/12 text-cyan-100'
                  : 'border-white/10 bg-white/[0.03] text-slate-400'
                  }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs text-slate-200">
                    {label}
                    {sub && (
                      <span className="ml-1.5 rounded bg-indigo-400/20 px-1.5 py-0.5 text-[9px] text-indigo-200">
                        {sub}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-[10px] text-slate-400">
                    {Math.round(val * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={val}
                  onChange={(e) =>
                    onChangeMix({ ...mix, [key]: parseFloat(e.target.value) })
                  }
                  className="lumina-slider w-full"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Custom Preset to Supabase */}
      <form onSubmit={handleSave} className="mt-5 flex gap-2 border-t border-white/10 pt-4">
        <input
          type="text"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="나만의 소리 조합 이름..."
          maxLength={28}
          className="flex-1 rounded-xl border border-white/12 bg-slate-950/50 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-200/40 focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !presetName.trim()}
          className="flex items-center gap-1 rounded-xl border border-cyan-200/35 bg-cyan-200/15 px-3 py-2 text-xs font-medium text-cyan-50 transition hover:bg-cyan-200/25 disabled:opacity-40"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
          저장
        </button>
      </form>

      {savedPresets.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            저장된 프리셋 (클라우드 동기화)
          </div>
          {savedPresets.map((sp) => (
            <div
              key={sp.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5"
            >
              <button
                onClick={() => onChangeMix({ ...ZERO_MIX, ...sp.mix_config })}
                className="flex-1 text-left text-xs text-slate-200 hover:text-cyan-100"
              >
                {sp.name}
              </button>
              <button
                onClick={() => void onDeletePreset(sp.id)}
                className="p-1 text-slate-500 hover:text-rose-300"
                aria-label="프리셋 삭제"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};
