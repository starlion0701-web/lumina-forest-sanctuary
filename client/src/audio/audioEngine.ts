import type { BowlHz, BowlSize, BowlTimbre, SoundMixConfig } from '../types';

export const DEFAULT_MIX: SoundMixConfig = {
  sauna: 0.25,
  moktak: 0.0,
  waterdrop: 0.15,
  wind: 0.36,
  crickets: 0.25,
  rain: 0.0,
  stream: 0.0,
  fire: 0.0,
  ocean: 0.0,
  pink: 0.0,
  drone: 0.18,
  binaural: 0.0,
};

interface RimVoice {
  oscs: OscillatorNode[];
  gains: GainNode[];
  masterGain: GainNode;
}

class LuminaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private bowlBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private layerGains: Partial<Record<keyof SoundMixConfig, GainNode>> = {};
  private initializedLayers = false;
  private cricketTimer: number | null = null;
  private fireCrackleTimer: number | null = null;
  private moktakLoopTimer: number | null = null;
  private waterdropTimer: number | null = null;

  private currentMix: SoundMixConfig = { ...DEFAULT_MIX };
  private isMuted = false;
  private sleepFadeMultiplier = 1.0;

  private rimVoice: RimVoice | null = null;
  private rimTargetLevel = 0;
  private rimDecayTimer: number | null = null;

  // Mobile background playback keepalive (<audio> + MediaSession + WakeLock)
  private keepaliveAudio: HTMLAudioElement | null = null;
  private keepaliveUrl: string | null = null;
  private visibilityBound = false;
  private wakeLock: { release: () => Promise<void> } | null = null;
  private onExternalPauseToggle: ((paused: boolean) => void) | null = null;

  /**
   * Generates a valid tiny silent PCM WAV Blob URL to hold an OS-level
   * background audio session on Android Chrome & iOS Safari when screen locks.
   */
  private createSilentWavUrl(): string {
    if (this.keepaliveUrl) return this.keepaliveUrl;
    const sampleRate = 8000;
    const numSamples = sampleRate * 2; // 2-second seamless silent loop
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    // Near-silent 1-LSB dither so iOS/Android treats the media stream as active audio
    for (let i = 0; i < numSamples; i++) {
      view.setInt16(44 + i * 2, i % 2 === 0 ? 1 : -1, true);
    }
    const blob = new Blob([buffer], { type: 'audio/wav' });
    this.keepaliveUrl = URL.createObjectURL(blob);
    return this.keepaliveUrl;
  }

  private ensureKeepaliveAudio(): void {
    if (typeof window === 'undefined') return;
    if (!this.keepaliveAudio) {
      const audio = document.createElement('audio');
      audio.src = this.createSilentWavUrl();
      audio.loop = true;
      audio.preload = 'auto';
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.volume = 0.01;
      this.keepaliveAudio = audio;
    }

    if (!this.isMuted && this.keepaliveAudio.paused) {
      void this.keepaliveAudio.play().catch(() => {});
    }

    this.setupMediaSession();

    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.isMuted && this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        if (!this.isMuted && this.keepaliveAudio && this.keepaliveAudio.paused) {
          void this.keepaliveAudio.play().catch(() => {});
        }
      });
    }
  }

  private setupMediaSession(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      ms.metadata = new MediaMetadata({
        title: '빛숲 · Lumina Forest',
        artist: '밤하늘 명상 & 힐링 사운드',
        album: 'Lumina Forest Sanctuary',
        artwork: [{ src: '/icon.svg', sizes: '512x512', type: 'image/svg+xml' }],
      });
      ms.playbackState = this.isMuted ? 'paused' : 'playing';
      ms.setActionHandler('play', () => {
        this.setMuted(false);
        this.onExternalPauseToggle?.(false);
      });
      ms.setActionHandler('pause', () => {
        this.setMuted(true);
        this.onExternalPauseToggle?.(true);
      });
      ms.setActionHandler('stop', () => {
        this.setMuted(true);
        this.onExternalPauseToggle?.(true);
      });
    } catch {
      // ignore unsupported MediaSession handlers
    }
  }

  public setMediaSessionCallback(cb: (muted: boolean) => void): void {
    this.onExternalPauseToggle = cb;
  }

  public updateMediaSessionTitle(subtitle: string): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: subtitle || '빛숲 · Lumina Forest',
        artist: '빛숲 명상 사운드',
        album: 'Lumina Forest Sanctuary',
        artwork: [{ src: '/icon.svg', sizes: '512x512', type: 'image/svg+xml' }],
      });
    } catch {
      // ignore
    }
  }

  public async requestWakeLock(): Promise<boolean> {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return false;
    try {
      if (this.wakeLock) return true;
      this.wakeLock = await nav.wakeLock.request('screen');
      return true;
    } catch {
      return false;
    }
  }

  public async releaseWakeLock(): Promise<void> {
    if (!this.wakeLock) return;
    try {
      await this.wakeLock.release();
    } catch {
      // ignore
    } finally {
      this.wakeLock = null;
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 1.0;
      this.ambientBus.connect(this.masterGain);

      this.bowlBus = this.ctx.createGain();
      this.bowlBus.gain.value = 0.92;

      this.reverbNode = this.createImpulseReverb(this.ctx, 4.4, 2.5);
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.48;
      const dryGain = this.ctx.createGain();
      dryGain.gain.value = 0.74;

      this.bowlBus.connect(dryGain);
      dryGain.connect(this.masterGain);
      this.bowlBus.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      wetGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.initializedLayers) {
      this.setupAmbientLayers(this.ctx);
      this.initializedLayers = true;
    }

    return this.ctx;
  }

  private createImpulseReverb(
    ctx: AudioContext,
    duration: number,
    decay: number
  ): ConvolverNode {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.65;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: 'pink' | 'brown' | 'white',
    seconds = 5
  ): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < length; i++) out[i] = Math.random() * 2 - 1;
      } else if (type === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      } else {
        let last = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          out[i] = last * 3.1;
        }
      }
    }
    return buffer;
  }

  private setupAmbientLayers(ctx: AudioContext): void {
    if (!this.ambientBus) return;

    const pinkBuf = this.createNoiseBuffer(ctx, 'pink', 5);
    const brownBuf = this.createNoiseBuffer(ctx, 'brown', 5);

    // 1. Hinoki Sauna Warm Low-Frequency Hum ("우웅~" cozy spa acoustic room)
    const saunaGain = ctx.createGain();
    saunaGain.gain.value = this.currentMix.sauna * 0.36;
    const saunaLp = ctx.createBiquadFilter();
    saunaLp.type = 'lowpass';
    saunaLp.frequency.value = 210;
    saunaLp.Q.value = 0.7;

    // Gentle thermal room breathing LFO
    const saunaSwell = ctx.createGain();
    saunaSwell.gain.value = 0.85;
    const saunaLfo = ctx.createOscillator();
    saunaLfo.frequency.value = 0.14;
    const saunaLfoGain = ctx.createGain();
    saunaLfoGain.gain.value = 0.14;
    saunaLfo.connect(saunaLfoGain);
    saunaLfoGain.connect(saunaSwell.gain);
    saunaLfo.start();

    // Warm sub-harmonic hum oscillators (58Hz + 58.6Hz + 116Hz + 174Hz)
    [
      [58, 0.42, 'sine'],
      [58.55, 0.36, 'sine'],
      [116, 0.22, 'triangle'],
      [174, 0.08, 'sine'],
    ].forEach(([freq, amp, type]) => {
      const osc = ctx.createOscillator();
      osc.type = type as OscillatorType;
      osc.frequency.value = freq as number;
      const g = ctx.createGain();
      g.gain.value = amp as number;
      osc.connect(g);
      g.connect(saunaLp);
      osc.start();
    });

    // Warm muffled sauna air circulation blanket
    const saunaAir = ctx.createBufferSource();
    saunaAir.buffer = brownBuf;
    saunaAir.loop = true;
    const saunaAirGain = ctx.createGain();
    saunaAirGain.gain.value = 0.45;
    saunaAir.connect(saunaAirGain);
    saunaAirGain.connect(saunaLp);
    saunaAir.start();

    saunaLp.connect(saunaSwell);
    saunaSwell.connect(saunaGain);
    saunaGain.connect(this.ambientBus);
    this.layerGains.sauna = saunaGain;

    // 2. Moktak Rhythmic Pulse Bus
    const moktakGain = ctx.createGain();
    moktakGain.gain.value = this.currentMix.moktak * 0.75;
    moktakGain.connect(this.ambientBus);
    if (this.reverbNode) moktakGain.connect(this.reverbNode);
    this.layerGains.moktak = moktakGain;

    // 3. Bamboo Courtyard Water Drop Bus
    const dropGain = ctx.createGain();
    dropGain.gain.value = this.currentMix.waterdrop * 0.72;
    dropGain.connect(this.ambientBus);
    if (this.reverbNode) dropGain.connect(this.reverbNode);
    this.layerGains.waterdrop = dropGain;

    // 4. Night Wind
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = brownBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 170;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();
    const windGain = ctx.createGain();
    windGain.gain.value = this.currentMix.wind * 0.4;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientBus);
    windSrc.start();
    this.layerGains.wind = windGain;

    // 5. Soft Rain
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pinkBuf;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 620;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 3600;
    const rainGain = ctx.createGain();
    rainGain.gain.value = this.currentMix.rain * 0.45;
    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainGain);
    rainGain.connect(this.ambientBus);
    rainSrc.start();
    this.layerGains.rain = rainGain;

    // 6. Forest Stream
    const streamSrc = ctx.createBufferSource();
    streamSrc.buffer = pinkBuf;
    streamSrc.loop = true;
    const streamFilter = ctx.createBiquadFilter();
    streamFilter.type = 'bandpass';
    streamFilter.frequency.value = 920;
    streamFilter.Q.value = 0.9;
    const streamLfo = ctx.createOscillator();
    streamLfo.frequency.value = 0.37;
    const streamLfoGain = ctx.createGain();
    streamLfoGain.gain.value = 260;
    streamLfo.connect(streamLfoGain);
    streamLfoGain.connect(streamFilter.frequency);
    streamLfo.start();
    const streamGain = ctx.createGain();
    streamGain.gain.value = this.currentMix.stream * 0.34;
    streamSrc.connect(streamFilter);
    streamFilter.connect(streamGain);
    streamGain.connect(this.ambientBus);
    streamSrc.start();
    this.layerGains.stream = streamGain;

    // 7. Campfire
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = brownBuf;
    fireSrc.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 180;
    const fireGain = ctx.createGain();
    fireGain.gain.value = this.currentMix.fire * 0.48;
    fireSrc.connect(fireLp);
    fireLp.connect(fireGain);
    fireGain.connect(this.ambientBus);
    fireSrc.start();
    this.layerGains.fire = fireGain;

    // 8. Night Ocean Waves
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = brownBuf;
    oceanSrc.loop = true;
    const oceanLp = ctx.createBiquadFilter();
    oceanLp.type = 'lowpass';
    oceanLp.frequency.value = 320;
    const oceanWaveGain = ctx.createGain();
    oceanWaveGain.gain.value = 0.55;
    const oceanLfo = ctx.createOscillator();
    oceanLfo.frequency.value = 0.11;
    const oceanLfoFreq = ctx.createGain();
    oceanLfoFreq.gain.value = 220;
    oceanLfo.connect(oceanLfoFreq);
    oceanLfoFreq.connect(oceanLp.frequency);
    const oceanLfoAmp = ctx.createGain();
    oceanLfoAmp.gain.value = 0.35;
    oceanLfo.connect(oceanLfoAmp);
    oceanLfoAmp.connect(oceanWaveGain.gain);
    oceanLfo.start();
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = this.currentMix.ocean * 0.52;
    oceanSrc.connect(oceanLp);
    oceanLp.connect(oceanWaveGain);
    oceanWaveGain.connect(oceanGain);
    oceanGain.connect(this.ambientBus);
    oceanSrc.start();
    this.layerGains.ocean = oceanGain;

    // 9. Warm Sleep Pink Noise
    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = pinkBuf;
    pinkSrc.loop = true;
    const pinkLp = ctx.createBiquadFilter();
    pinkLp.type = 'lowpass';
    pinkLp.frequency.value = 1350;
    const pinkGain = ctx.createGain();
    pinkGain.gain.value = this.currentMix.pink * 0.36;
    pinkSrc.connect(pinkLp);
    pinkLp.connect(pinkGain);
    pinkGain.connect(this.ambientBus);
    pinkSrc.start();
    this.layerGains.pink = pinkGain;

    // 10. Night Crickets
    const cricketGain = ctx.createGain();
    cricketGain.gain.value = this.currentMix.crickets * 0.22;
    cricketGain.connect(this.ambientBus);
    this.layerGains.crickets = cricketGain;

    // 11. 432Hz Healing Ambient Drone Pad
    const droneGain = ctx.createGain();
    droneGain.gain.value = this.currentMix.drone * 0.14;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 520;
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambientBus);
    [108, 162, 216, 216.6].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.35 : 0.16;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
    });
    this.layerGains.drone = droneGain;

    // 12. Binaural Theta Beat
    const binauralGain = ctx.createGain();
    binauralGain.gain.value = this.currentMix.binaural * 0.11;
    binauralGain.connect(this.ambientBus);
    const merger = ctx.createChannelMerger(2);
    const leftOsc = ctx.createOscillator();
    const rightOsc = ctx.createOscillator();
    leftOsc.type = 'sine';
    rightOsc.type = 'sine';
    leftOsc.frequency.value = 200;
    rightOsc.frequency.value = 206;
    leftOsc.connect(merger, 0, 0);
    rightOsc.connect(merger, 0, 1);
    merger.connect(binauralGain);
    leftOsc.start();
    rightOsc.start();
    this.layerGains.binaural = binauralGain;

    this.startOrganicGenerators();
  }

  private startOrganicGenerators(): void {
    if (this.cricketTimer === null) {
      this.cricketTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        if (this.currentMix.crickets <= 0.02 || this.isMuted) return;
        if (Math.random() > 0.62) return;
        this.triggerCricketChirp();
      }, 850);
    }

    if (this.fireCrackleTimer === null) {
      this.fireCrackleTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        if (this.currentMix.fire <= 0.02 || this.isMuted) return;
        if (Math.random() > 0.55) return;
        this.triggerFireCrackle();
      }, 320);
    }

    // Slow calm Moktak wooden knock loop (~2.3s meditative tempo)
    if (this.moktakLoopTimer === null) {
      this.moktakLoopTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        if (this.currentMix.moktak <= 0.02 || this.isMuted) return;
        const bus = this.layerGains.moktak;
        if (bus) this.synthMoktakKnock(this.ctx, bus, 560, 0.72);
      }, 2350);
    }

    // Sparse Zen courtyard water drop loop (~3.6s organic intervals)
    if (this.waterdropTimer === null) {
      this.waterdropTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        if (this.currentMix.waterdrop <= 0.02 || this.isMuted) return;
        if (Math.random() > 0.68) return;
        const bus = this.layerGains.waterdrop;
        if (bus) {
          this.synthWaterDrop(
            this.ctx,
            bus,
            680 + Math.random() * 440,
            0.65,
            Math.random() < 0.25
          );
        }
      }, 2800);
    }
  }

  /**
   * Authentic Korean Wooden Moktak (목탁) synthesis:
   * Hollow camphor-wood dual-cavity resonance + crisp woody mallet knock
   */
  private synthMoktakKnock(
    ctx: AudioContext,
    dest: AudioNode,
    pitchHz = 560,
    intensity = 0.85
  ): void {
    const now = ctx.currentTime;
    const f1 = Math.max(360, Math.min(820, pitchHz));
    const f2 = f1 * 1.94; // Hollow wooden upper cavity formant

    const out = ctx.createGain();
    out.gain.value = intensity;
    out.connect(dest);

    // Primary hollow wood body resonance
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(f1 * 1.07, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(f1, now + 0.028);
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.value = f1;
    bodyFilter.Q.value = 5.5;
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.68, now + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.42);

    // Secondary crisp hollow knock overtone
    const cavityOsc = ctx.createOscillator();
    cavityOsc.type = 'sine';
    cavityOsc.frequency.setValueAtTime(f2 * 1.04, now);
    cavityOsc.frequency.exponentialRampToValueAtTime(f2, now + 0.02);
    const cavityGain = ctx.createGain();
    cavityGain.gain.setValueAtTime(0.0001, now);
    cavityGain.gain.linearRampToValueAtTime(0.28, now + 0.003);
    cavityGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    cavityOsc.connect(cavityGain);
    cavityGain.connect(out);
    cavityOsc.start(now);
    cavityOsc.stop(now + 0.18);

    // Hard wooden striker transient ("똑")
    const clickLen = Math.floor(ctx.sampleRate * 0.018);
    const clickBuf = ctx.createBuffer(1, clickLen, ctx.sampleRate);
    const d = clickBuf.getChannelData(0);
    for (let i = 0; i < clickLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.18));
    }
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.value = f1 * 2.4;
    clickBp.Q.value = 2.2;
    const clickGain = ctx.createGain();
    clickGain.gain.value = 0.55;
    clickSrc.connect(clickBp);
    clickBp.connect(clickGain);
    clickGain.connect(out);
    clickSrc.start(now);
  }

  /**
   * Zen Bamboo & Stone Basin Water Drop ("똑—" upward bubble pitch bend)
   */
  private synthWaterDrop(
    ctx: AudioContext,
    dest: AudioNode,
    baseHz = 760,
    intensity = 0.8,
    includeBambooKnock = true
  ): void {
    const now = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 0.65;
    pan.connect(dest);

    // Pure rising bubble pitch-sweep (signature water-drop physics)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz * 0.68, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.48, now + 0.085);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32 * intensity, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.25);

    // Delicate secondary echo droplet
    const t2 = now + 0.14;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseHz * 1.1, t2);
    osc2.frequency.exponentialRampToValueAtTime(baseHz * 1.9, t2 + 0.06);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t2);
    g2.gain.linearRampToValueAtTime(0.11 * intensity, t2 + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.14);
    osc2.connect(g2);
    g2.connect(pan);
    osc2.start(t2);
    osc2.stop(t2 + 0.16);

    // Occasional hollow bamboo shishi-odoshi knock
    if (includeBambooKnock) {
      const bOsc = ctx.createOscillator();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(310, now + 0.03);
      bOsc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, now + 0.03);
      bGain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.038);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      bOsc.connect(bGain);
      bGain.connect(pan);
      bOsc.start(now + 0.03);
      bOsc.stop(now + 0.3);
    }
  }

  /**
   * Warm Cedar Sauna / Hinoki Spa Hum Pulse ("우웅~" enveloping deep low-frequency resonance)
   */
  private triggerSaunaHumPulse(
    ctx: AudioContext,
    baseHz: number,
    intensity: number
  ): void {
    if (!this.bowlBus) return;
    const now = ctx.currentTime;
    // Anchor deep in comforting sauna resonance register (55Hz ~ 82Hz)
    const lowRoot = Math.max(54, Math.min(86, baseHz * 0.18));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, now);
    lp.frequency.exponentialRampToValueAtTime(165, now + 11);

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = Math.max(0.25, Math.min(1.0, intensity)) * 0.85;
    lp.connect(voiceGain);
    voiceGain.connect(this.bowlBus);

    // Rich warm enveloping sauna chord hum
    const humLayers: Array<[number, number, number]> = [
      [lowRoot, 0.52, 0],
      [lowRoot + 0.65, 0.45, 0],
      [lowRoot * 2, 0.22, 0.9],
      [lowRoot * 3, 0.09, -0.7],
    ];

    humLayers.forEach(([freq, amp, detune]) => {
      const osc = ctx.createOscillator();
      osc.type = freq < 100 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq + detune, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 12.5);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 12.8);
    });
  }

  private triggerCricketChirp(): void {
    const ctx = this.ctx;
    const bus = this.layerGains.crickets;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const baseFreq = 3850 + Math.random() * 480;
    const pulses = 3 + Math.floor(Math.random() * 2);

    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.058;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.4 - 0.7;
      osc.connect(g);
      g.connect(pan);
      pan.connect(bus);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  private triggerFireCrackle(): void {
    const ctx = this.ctx;
    const bus = this.layerGains.fire;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.022);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 2600;
    bp.Q.value = 2.5;
    const g = ctx.createGain();
    g.gain.value = 0.08 + Math.random() * 0.14;
    src.connect(bp);
    bp.connect(g);
    g.connect(bus);
    src.start(now);
  }

  public unlockAndStartAmbient(mix?: SoundMixConfig): void {
    this.ensureContext();
    this.ensureKeepaliveAudio();
    if (mix) {
      this.setMix(mix);
    } else {
      this.setMix(this.currentMix);
    }
  }

  public setMix(mix: SoundMixConfig): void {
    this.currentMix = { ...DEFAULT_MIX, ...mix };
    if (!this.ctx || !this.initializedLayers) return;

    const now = this.ctx.currentTime;
    const scale: Record<keyof SoundMixConfig, number> = {
      sauna: 0.36,
      moktak: 0.75,
      waterdrop: 0.72,
      wind: 0.4,
      crickets: 0.22,
      rain: 0.45,
      stream: 0.34,
      fire: 0.48,
      ocean: 0.52,
      pink: 0.36,
      drone: 0.14,
      binaural: 0.11,
    };

    (Object.keys(scale) as (keyof SoundMixConfig)[]).forEach((key) => {
      const gain = this.layerGains[key];
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime((this.currentMix[key] || 0) * scale[key], now, 0.25);
      }
    });
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.keepaliveAudio) {
      if (muted) {
        this.keepaliveAudio.pause();
      } else {
        void this.keepaliveAudio.play().catch(() => {});
      }
    }
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = muted ? 'paused' : 'playing';
      } catch {
        // ignore
      }
    }
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = muted ? 0.0001 : 0.85 * this.sleepFadeMultiplier;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.18);
  }

  public setSleepFadeMultiplier(multiplier: number): void {
    this.sleepFadeMultiplier = Math.max(0.0, Math.min(1.0, multiplier));
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(
      Math.max(0.0001, 0.85 * this.sleepFadeMultiplier),
      now,
      0.35
    );
  }

  /**
   * Schedules hardware-clock smooth fade-out inside Web Audio so even if the
   * mobile screen is locked and JS intervals throttle, sleep fade-out stays exact.
   */
  public scheduleSleepTimerAudio(remainingSec: number, sleepFadeEnabled: boolean): void {
    const ctx = this.ensureContext();
    this.ensureKeepaliveAudio();
    if (!this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.25);

    if (sleepFadeEnabled && remainingSec > 5) {
      const fadeDuration = Math.min(120, remainingSec * 0.4);
      const fadeStart = now + Math.max(0.5, remainingSec - fadeDuration);
      this.masterGain.gain.setValueAtTime(0.85, fadeStart);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + remainingSec);
    }
  }

  public cancelScheduledTimerAudio(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (!this.isMuted) {
      this.masterGain.gain.setTargetAtTime(0.85, now, 0.25);
    }
  }

  /**
   * 6 Distinct Grounded & Healing Acoustic Instruments:
   * tibetan | crystal | moktak | sauna | bamboo_drop | chime
   */
  public strikeSingingBowl(
    hz: BowlHz = 432,
    size: BowlSize = 'medium',
    intensity = 0.85,
    timbre: BowlTimbre = 'tibetan'
  ): void {
    const ctx = this.ensureContext();
    if (!this.bowlBus) return;

    const now = ctx.currentTime;
    const octaveFactor = size === 'large' ? 0.5 : size === 'small' ? 1.45 : 1.0;
    const base = hz * octaveFactor;

    if (timbre === 'moktak') {
      const woodPitch =
        size === 'large' ? 440 : size === 'small' ? 690 : Math.max(460, Math.min(680, hz * 1.25));
      this.synthMoktakKnock(ctx, this.bowlBus, woodPitch, intensity);
      return;
    }

    if (timbre === 'sauna') {
      this.triggerSaunaHumPulse(ctx, hz, intensity);
      return;
    }

    if (timbre === 'bamboo_drop') {
      const dropPitch = size === 'large' ? 580 : size === 'small' ? 1050 : 780;
      this.synthWaterDrop(ctx, this.bowlBus, dropPitch, intensity, true);
      return;
    }

    if (timbre === 'chime') {
      this.triggerKoshiChime(ctx, base, intensity);
      return;
    }

    if (timbre === 'crystal') {
      this.triggerCrystalBowl(ctx, base, size, intensity);
      return;
    }

    // Default: Tibetan Brass Singing Bowl
    const partials: Array<[number, number, number, number]> = [
      [1.0, 0.44, size === 'large' ? 18 : 14, 1.35],
      [2.756, 0.26, size === 'large' ? 12 : 9.5, 2.2],
      [5.404, 0.13, 6.5, 3.1],
      [8.933, 0.055, 3.6, 4.0],
    ];

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = Math.max(0.2, Math.min(1.0, intensity)) * 0.72;
    voiceGain.connect(this.bowlBus);

    partials.forEach(([ratio, amp, decay, detune]) => {
      const freq = base * ratio;
      if (freq > 14000) return;

      [-detune * 0.5, detune * 0.5].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq + offset, now);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp * (idx === 0 ? 0.56 : 0.44), now + 0.032);
        g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        osc.connect(g);
        g.connect(voiceGain);
        osc.start(now);
        osc.stop(now + decay + 0.1);
      });
    });

    this.addSoftMallet(ctx, voiceGain, Math.min(2400, base * 2.2), 0.22 * intensity);
  }

  private triggerCrystalBowl(
    ctx: AudioContext,
    base: number,
    size: BowlSize,
    intensity: number
  ): void {
    if (!this.bowlBus) return;
    const now = ctx.currentTime;
    const decay = size === 'large' ? 20 : size === 'small' ? 13 : 16;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = Math.max(0.2, Math.min(1.0, intensity)) * 0.62;
    voiceGain.connect(this.bowlBus);

    const layers: Array<[number, number, number]> = [
      [1.0, 0.52, 0.7],
      [1.0, 0.46, -0.7],
      [2.0, 0.14, 1.4],
      [3.0, 0.06, -1.8],
    ];

    layers.forEach(([ratio, amp, detuneHz]) => {
      const freq = base * ratio + detuneHz;
      if (freq > 14000) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      g.connect(voiceGain);
      osc.start(now);
      osc.stop(now + decay + 0.15);
    });
  }

  private triggerKoshiChime(ctx: AudioContext, base: number, intensity: number): void {
    if (!this.bowlBus) return;
    const now = ctx.currentTime;
    const anchor = base < 260 ? base * 2 : base > 650 ? base * 0.75 : base;
    const pentatonic = [1, 1.125, 1.25, 1.5, 1.875, 2.0];
    const chosen = [0, 2, 3, 5].map(
      (i) => pentatonic[(i + Math.floor(Math.random() * 2)) % pentatonic.length]
    );

    chosen.forEach((ratio, idx) => {
      const startT = now + idx * (0.14 + Math.random() * 0.08);
      const freq = Math.min(3600, anchor * ratio);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startT);

      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.75, startT);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startT);
      g.gain.linearRampToValueAtTime(0.16 * intensity, startT + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, startT + 5.2);

      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, startT);
      og.gain.linearRampToValueAtTime(0.045 * intensity, startT + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, startT + 2.1);

      const pan = ctx.createStereoPanner();
      pan.pan.value = (idx - 1.5) * 0.35;

      osc.connect(g);
      overtone.connect(og);
      g.connect(pan);
      og.connect(pan);
      pan.connect(this.bowlBus!);

      osc.start(startT);
      overtone.start(startT);
      osc.stop(startT + 5.4);
      overtone.stop(startT + 2.3);
    });
  }

  private addSoftMallet(
    ctx: AudioContext,
    target: AudioNode,
    freq: number,
    gainVal: number
  ): void {
    const now = ctx.currentTime;
    const malletLen = Math.floor(ctx.sampleRate * 0.045);
    const malletBuf = ctx.createBuffer(1, malletLen, ctx.sampleRate);
    const mData = malletBuf.getChannelData(0);
    for (let i = 0; i < malletLen; i++) {
      mData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (malletLen * 0.22));
    }
    const malletSrc = ctx.createBufferSource();
    malletSrc.buffer = malletBuf;
    const malletFilter = ctx.createBiquadFilter();
    malletFilter.type = 'bandpass';
    malletFilter.frequency.value = freq;
    malletFilter.Q.value = 1.8;
    const malletGain = ctx.createGain();
    malletGain.gain.value = gainVal;
    malletSrc.connect(malletFilter);
    malletFilter.connect(malletGain);
    malletGain.connect(target);
    malletSrc.start(now);
  }

  public pulseRimRub(
    hz: BowlHz,
    size: BowlSize,
    speed: number,
    timbre: BowlTimbre = 'tibetan'
  ): void {
    const ctx = this.ensureContext();
    if (!this.bowlBus) return;
    const now = ctx.currentTime;
    const octaveFactor = size === 'large' ? 0.5 : size === 'small' ? 1.45 : 1.0;
    const base = timbre === 'sauna' ? Math.max(58, hz * 0.16) : hz * octaveFactor;

    const ratios =
      timbre === 'crystal'
        ? [1.0, 1.002, 2.0, 2.004]
        : timbre === 'sauna'
        ? [1.0, 1.008, 2.0, 3.0]
        : [1.0, 1.0035, 2.756, 2.764];

    if (!this.rimVoice) {
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(this.bowlBus);

      const weights = [0.36, 0.34, 0.16, 0.14];
      const oscs: OscillatorNode[] = [];
      const gains: GainNode[] = [];

      ratios.forEach((r, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = base * r;
        const g = ctx.createGain();
        g.gain.value = weights[idx];
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        oscs.push(osc);
        gains.push(g);
      });

      this.rimVoice = { oscs, gains, masterGain };
    } else {
      this.rimVoice.oscs.forEach((osc, idx) => {
        osc.frequency.setTargetAtTime(base * ratios[idx], now, 0.12);
      });
    }

    this.rimTargetLevel = Math.min(0.42, this.rimTargetLevel + Math.min(0.12, speed * 0.015));
    this.rimVoice.masterGain.gain.setTargetAtTime(this.rimTargetLevel, now, 0.16);

    if (this.rimDecayTimer) window.clearTimeout(this.rimDecayTimer);
    this.rimDecayTimer = window.setTimeout(() => {
      this.stopRimRub();
    }, 320);
  }

  public stopRimRub(): void {
    if (!this.ctx || !this.rimVoice) return;
    const now = this.ctx.currentTime;
    this.rimTargetLevel = 0;
    this.rimVoice.masterGain.gain.cancelScheduledValues(now);
    this.rimVoice.masterGain.gain.setTargetAtTime(0.0001, now, 0.85);
  }

  public playStarChime(): void {
    const ctx = this.ensureContext();
    if (!this.bowlBus) return;
    const now = ctx.currentTime;
    const notes = [528, 660, 792, 1056];
    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      osc.connect(g);
      g.connect(this.bowlBus!);
      osc.start(t);
      osc.stop(t + 2.9);
    });
  }
}

export const audioEngine = new LuminaAudioEngine();
