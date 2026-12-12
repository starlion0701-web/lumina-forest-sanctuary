import type {
  ConstellationStar,
  HealingPrescription,
  SoundMixConfig,
  SoundPreset,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const USER_KEY_STORAGE = 'lumina_forest_user_key_v1';
const LOCAL_STARS_KEY = 'lumina_forest_stars_cache_v1';
const LOCAL_PRESETS_KEY = 'lumina_forest_presets_cache_v1';

export function getOrCreateUserKey(): string {
  let existing = localStorage.getItem(USER_KEY_STORAGE);
  if (!existing || existing.length < 8) {
    existing =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? `lumina_${crypto.randomUUID()}`
        : `lumina_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(USER_KEY_STORAGE, existing);
  }
  return existing;
}

export interface HealthStatus {
  status: string;
  supabase_connected: boolean;
  gemini_configured: boolean;
}

export async function checkServerHealth(): Promise<HealthStatus | null> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchStars(): Promise<{
  stars: ConstellationStar[];
  totalMinutes: number;
  synced: boolean;
}> {
  const userKey = getOrCreateUserKey();
  try {
    const res = await fetch(`${API_BASE}/api/stars?user_key=${encodeURIComponent(userKey)}`);
    if (!res.ok) throw new Error('stars fetch failed');
    const data = await res.json();
    const stars: ConstellationStar[] = data.stars || [];
    localStorage.setItem(LOCAL_STARS_KEY, JSON.stringify(stars));
    return {
      stars,
      totalMinutes: data.stats?.total_minutes ?? 0,
      synced: true,
    };
  } catch {
    const raw = localStorage.getItem(LOCAL_STARS_KEY);
    const stars: ConstellationStar[] = raw ? JSON.parse(raw) : [];
    const totalSec = stars.reduce((acc, s) => acc + (s.duration_seconds || 0), 0);
    return {
      stars,
      totalMinutes: Math.round((totalSec / 60) * 10) / 10,
      synced: false,
    };
  }
}

export async function addConstellationStar(input: {
  star_name?: string;
  mood_before?: string;
  mood_after?: string;
  mode: string;
  duration_seconds: number;
  reflection?: string;
  star_color?: string;
}): Promise<ConstellationStar> {
  const userKey = getOrCreateUserKey();
  const palette = ['#FDE68A', '#FCD34D', '#C4B5FD', '#93C5FD', '#A7F3D0', '#FBCFE8'];
  const fallbackStar: ConstellationStar = {
    id: `local_${Date.now()}`,
    user_key: userKey,
    star_name: input.star_name || '고요한 밤의 별',
    mood_before: input.mood_before || null,
    mood_after: input.mood_after || null,
    mode: input.mode,
    duration_seconds: input.duration_seconds,
    reflection: input.reflection || null,
    star_x: 0.12 + Math.random() * 0.76,
    star_y: 0.1 + Math.random() * 0.38,
    star_color: input.star_color || palette[Math.floor(Math.random() * palette.length)],
    created_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${API_BASE}/api/stars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_key: userKey,
        ...input,
        star_x: fallbackStar.star_x,
        star_y: fallbackStar.star_y,
        star_color: fallbackStar.star_color,
      }),
    });
    if (!res.ok) throw new Error('star create failed');
    const data = await res.json();
    const star: ConstellationStar = data.star || fallbackStar;
    const raw = localStorage.getItem(LOCAL_STARS_KEY);
    const prev: ConstellationStar[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_STARS_KEY, JSON.stringify([...prev, star]));
    return star;
  } catch {
    const raw = localStorage.getItem(LOCAL_STARS_KEY);
    const prev: ConstellationStar[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_STARS_KEY, JSON.stringify([...prev, fallbackStar]));
    return fallbackStar;
  }
}

export async function removeConstellationStar(starId: string): Promise<void> {
  const userKey = getOrCreateUserKey();
  const raw = localStorage.getItem(LOCAL_STARS_KEY);
  const prev: ConstellationStar[] = raw ? JSON.parse(raw) : [];
  localStorage.setItem(
    LOCAL_STARS_KEY,
    JSON.stringify(prev.filter((s) => s.id !== starId))
  );
  if (starId.startsWith('local_')) return;
  try {
    await fetch(
      `${API_BASE}/api/stars/${encodeURIComponent(starId)}?user_key=${encodeURIComponent(userKey)}`,
      { method: 'DELETE' }
    );
  } catch {
    // ignore offline delete error
  }
}

export async function fetchSoundPresets(): Promise<SoundPreset[]> {
  const userKey = getOrCreateUserKey();
  try {
    const res = await fetch(`${API_BASE}/api/presets?user_key=${encodeURIComponent(userKey)}`);
    if (!res.ok) throw new Error('presets fetch failed');
    const data = await res.json();
    const presets: SoundPreset[] = data.presets || [];
    localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify(presets));
    return presets;
  } catch {
    const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  }
}

export async function saveSoundPreset(
  name: string,
  mixConfig: SoundMixConfig
): Promise<SoundPreset> {
  const userKey = getOrCreateUserKey();
  const fallback: SoundPreset = {
    id: `local_preset_${Date.now()}`,
    user_key: userKey,
    name,
    mix_config: mixConfig,
    created_at: new Date().toISOString(),
  };
  try {
    const res = await fetch(`${API_BASE}/api/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_key: userKey,
        name,
        mix_config: mixConfig,
      }),
    });
    if (!res.ok) throw new Error('preset save failed');
    const data = await res.json();
    return data.preset || fallback;
  } catch {
    const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
    const prev: SoundPreset[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_PRESETS_KEY, JSON.stringify([fallback, ...prev]));
    return fallback;
  }
}

export async function deleteSoundPreset(presetId: string): Promise<void> {
  const userKey = getOrCreateUserKey();
  const raw = localStorage.getItem(LOCAL_PRESETS_KEY);
  const prev: SoundPreset[] = raw ? JSON.parse(raw) : [];
  localStorage.setItem(
    LOCAL_PRESETS_KEY,
    JSON.stringify(prev.filter((p) => p.id !== presetId))
  );
  if (presetId.startsWith('local_')) return;
  try {
    await fetch(
      `${API_BASE}/api/presets/${encodeURIComponent(presetId)}?user_key=${encodeURIComponent(userKey)}`,
      { method: 'DELETE' }
    );
  } catch {
    // ignore offline delete error
  }
}

export async function requestHealingPrescription(
  feeling: string,
  moodTag?: string
): Promise<HealingPrescription> {
  const userKey = getOrCreateUserKey();
  try {
    const res = await fetch(`${API_BASE}/api/ai/prescribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_key: userKey,
        feeling,
        mood_tag: moodTag,
      }),
    });
    if (!res.ok) throw new Error('prescribe failed');
    const data = await res.json();
    return data.prescription;
  } catch {
    return {
      title: '반딧불이 숲의 잔잔한 쉼표',
      empathy_message:
        '오늘 하루도 애쓰느라 마음이 많이 분주하셨죠. 잠시 모든 생각을 밤바람에 내려두고 별빛 아래 천천히 숨 쉬어 보세요.',
      star_name_suggestion: '고요한 숨결의 별',
      recommended_breath: '4-7-8',
      recommended_bowl_hz: 432,
      recommended_mix: {
        wind: 0.52,
        crickets: 0.45,
        rain: 0.25,
        stream: 0.3,
        fire: 0.2,
        drone: 0.35,
        binaural: 0.2,
      },
      guided_steps: [
        {
          phase: '도입',
          duration_sec: 20,
          text: '어깨의 힘을 천천히 풀고, 밤하늘의 별빛과 흔들리는 나뭇잎을 부드럽게 바라봅니다.',
        },
        {
          phase: '호흡',
          duration_sec: 35,
          text: '4초간 맑은 밤공기를 들이마시고, 7초간 머금은 뒤, 8초에 걸쳐 길게 내쉬어 보세요.',
        },
        {
          phase: '여운',
          duration_sec: 30,
          text: '432Hz 싱잉볼의 맑은 울림 속에 머물며 마음이 가벼워지는 감각을 느껴봅니다.',
        },
      ],
      source: 'offline_fallback',
    };
  }
}
