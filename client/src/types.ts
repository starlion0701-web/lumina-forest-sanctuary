export type DockTab =
  | 'none'
  | 'breath'
  | 'bowl'
  | 'sound'
  | 'timer'
  | 'worry'
  | 'ai'
  | 'stars';

export type SceneMode = 'flow1' | 'flow2' | 'canvas';

export type BreathPatternId = '4-7-8' | '4-4-4-4' | '5.5-5.5';

export type BowlHz = 136.1 | 174 | 285 | 396 | 432 | 528 | 639 | 741;
export type BowlSize = 'large' | 'medium' | 'small';
export type BowlTimbre =
  | 'tibetan'
  | 'crystal'
  | 'moktak'
  | 'sauna'
  | 'bamboo_drop'
  | 'chime';

export interface SoundMixConfig {
  sauna: number;
  moktak: number;
  waterdrop: number;
  wind: number;
  crickets: number;
  rain: number;
  stream: number;
  fire: number;
  ocean: number;
  pink: number;
  drone: number;
  binaural: number;
}

export interface SoundPreset {
  id: string;
  user_key?: string;
  name: string;
  mix_config: SoundMixConfig;
  created_at?: string;
}

export interface ConstellationStar {
  id: string;
  user_key?: string;
  star_name: string;
  mood_before?: string | null;
  mood_after?: string | null;
  mode: string;
  duration_seconds: number;
  reflection?: string | null;
  star_x: number;
  star_y: number;
  star_color: string;
  created_at?: string;
}

export interface GuidedStep {
  phase: string;
  duration_sec: number;
  text: string;
}

export interface HealingPrescription {
  id?: string;
  title: string;
  empathy_message: string;
  star_name_suggestion?: string;
  recommended_breath: BreathPatternId;
  recommended_bowl_hz: BowlHz;
  recommended_mix: Partial<SoundMixConfig>;
  guided_steps: GuidedStep[];
  source?: string;
  created_at?: string;
}

export interface VisualRipple {
  id: number;
  x: number;
  y: number;
  color: string;
  createdAt: number;
  maxRadius: number;
}

export interface WorryBurst {
  id: number;
  text: string;
  createdAt: number;
}
