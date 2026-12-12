import React, { useEffect, useRef, useState } from 'react';

import type { SceneMode } from '../types';

interface FlowBackgroundProps {
  /** Which background scene to show */
  sceneMode?: SceneMode;
  /** 0..1 brightness dimming for sleep fade-out */
  dimOpacity?: number;
  /** Breath scale 0..1 to subtly breathe ambient moonlight & aurora */
  breathFactor?: number;
}

/**
 * Layer 1: Google Flow cinematic looping video (seamless dual-video crossfade)
 * backed by a calming Dark Bioluminescent Soft-Neon 2D Anime Night Forest canvas
 * (swaying rim-lit trees, tranquil pastel-neon aurora, glowing crescent moon,
 * mirror water shimmer, and drifting mist).
 */
export const FlowBackground: React.FC<FlowBackgroundProps> = ({
  sceneMode = 'flow1',
  dimOpacity = 0,
  breathFactor = 0,
}) => {
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);

  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const breathRef = useRef(breathFactor);
  breathRef.current = breathFactor;

  const useCanvasOnly = sceneMode === 'canvas';
  const videoSrc =
    sceneMode === 'flow2' ? '/media/forest-desktop-2.mp4' : '/media/forest-desktop.mp4';

  useEffect(() => {
    setVideoReady(false);
    setVideoError(false);
    setActiveSlot(0);
  }, [videoSrc, useCanvasOnly]);

  // Dual-video seamless crossfade loop controller
  useEffect(() => {
    if (useCanvasOnly || !videoReady || videoError) return;
    const vidA = videoARef.current;
    const vidB = videoBRef.current;
    if (!vidA || !vidB) return;

    let rafId = 0;
    let current: 0 | 1 = 0;
    let fading = false;

    const tick = () => {
      const active = current === 0 ? vidA : vidB;
      const standby = current === 0 ? vidB : vidA;

      if (active.duration && active.duration > 2.2) {
        const remaining = active.duration - active.currentTime;
        if (remaining <= 1.35 && !fading) {
          fading = true;
          standby.currentTime = 0;
          void standby.play().catch(() => {});
          current = current === 0 ? 1 : 0;
          setActiveSlot(current);
          window.setTimeout(() => {
            fading = false;
          }, 1500);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [useCanvasOnly, videoReady, videoError, videoSrc]);

  // Calming Soft-Neon Bioluminescent 2D Anime Night Forest Canvas
  useEffect(() => {
    if (!useCanvasOnly && videoReady && !videoError) return;
    const canvas = fallbackCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pastel-neon anime starfield
    const stars = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.66,
      r: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random() * 1.1,
      sparkle: Math.random() > 0.84,
      color:
        Math.random() > 0.72
          ? '#A5F3FC'
          : Math.random() > 0.45
          ? '#DDD6FE'
          : '#FEF3C7',
    }));

    // Bioluminescent stylized swaying trees (far & near layers)
    const treeLayers = [
      {
        count: 16,
        baseY: 0.85,
        minH: 0.22,
        maxH: 0.36,
        fill: '#0A0F26',
        rimColor: 'rgba(139, 92, 246, 0.24)',
        swayAmp: 5,
        swayFreq: 0.38,
      },
      {
        count: 11,
        baseY: 0.89,
        minH: 0.3,
        maxH: 0.5,
        fill: '#060A1A',
        rimColor: 'rgba(56, 189, 248, 0.30)',
        swayAmp: 9,
        swayFreq: 0.52,
      },
    ].map((layer) => ({
      ...layer,
      trees: Array.from({ length: layer.count }, (_, idx) => {
        // Leave a calm central clearing so the moon & sky breathe openly
        const rawX = (idx + 0.2 + Math.random() * 0.6) / layer.count;
        const centerDist = Math.abs(rawX - 0.5);
        const hScale = centerDist < 0.16 ? 0.58 : 1.0;
        return {
          xRatio: rawX,
          hRatio: (layer.minH + Math.random() * (layer.maxH - layer.minH)) * hScale,
          wRatio: 0.055 + Math.random() * 0.05,
          phase: Math.random() * Math.PI * 2,
        };
      }),
    }));

    // Glowing bioluminescent forest reeds / flora orbs near shoreline
    const floraOrbs = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: 0.82 + Math.random() * 0.075,
      r: 1.8 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.45 ? '#38BDF8' : '#C084FC',
    }));

    const drawStylizedTree = (
      cx: number,
      baseY: number,
      treeH: number,
      treeW: number,
      sway: number,
      fill: string,
      rimColor: string
    ) => {
      const tiers = 4;
      // Soft glowing canopy curves (2D anime painterly feel)
      for (let i = 0; i < tiers; i++) {
        const t0 = i / tiers;
        const t1 = (i + 1) / tiers;
        const tipY = baseY - treeH * (1 - t0 * 0.72);
        const botY = baseY - treeH * (1 - t1 * 0.9);
        const halfW = treeW * (0.32 + t1 * 0.68);
        const topSway = sway * (1 - t0 * 0.65);
        const botSway = sway * (1 - t1 * 0.85);

        ctx.beginPath();
        ctx.moveTo(cx + topSway, tipY);
        ctx.quadraticCurveTo(
          cx - halfW * 0.65 + botSway,
          (tipY + botY) * 0.55,
          cx - halfW + botSway,
          botY
        );
        ctx.quadraticCurveTo(
          cx + botSway,
          botY + treeH * 0.04,
          cx + halfW + botSway,
          botY
        );
        ctx.quadraticCurveTo(
          cx + halfW * 0.65 + botSway,
          (tipY + botY) * 0.55,
          cx + topSway,
          tipY
        );
        ctx.closePath();

        ctx.fillStyle = fill;
        ctx.fill();

        // Delicate soft-neon rim highlight on upper foliage
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      // Trunk
      ctx.fillStyle = fill;
      ctx.fillRect(cx - treeW * 0.07, baseY - treeH * 0.18, treeW * 0.14, treeH * 0.22);
    };

    const drawAuroraRibbon = (
      t: number,
      yBase: number,
      amp: number,
      freq: number,
      speed: number,
      colorA: string,
      colorB: string
    ) => {
      ctx.save();
      const grad = ctx.createLinearGradient(0, yBase - amp * 2, width, yBase + amp * 2);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.28, colorA);
      grad.addColorStop(0.68, colorB);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= width; x += 28) {
        const y =
          yBase +
          Math.sin(x * freq + t * speed) * amp +
          Math.cos(x * freq * 0.5 - t * speed * 0.7) * (amp * 0.5);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, yBase - amp * 2.6);
      for (let x = width; x >= 0; x -= 28) {
        const y =
          yBase -
          amp * 1.8 +
          Math.sin(x * freq * 0.85 + t * speed * 0.9 + 1.2) * (amp * 0.65);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.filter = 'blur(26px)';
      ctx.fill();
      ctx.restore();
    };

    const render = (nowMs: number) => {
      const t = nowMs * 0.001;
      const breath = breathRef.current;

      // 1. Velvety Midnight Indigo-Violet Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#040614');
      skyGrad.addColorStop(0.38, '#0b102b');
      skyGrad.addColorStop(0.72, '#141538');
      skyGrad.addColorStop(0.86, '#0b1830');
      skyGrad.addColorStop(1, '#040713');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Calm Soft-Neon Aurora Ribbons (slow breathing flow)
      drawAuroraRibbon(
        t,
        height * 0.28,
        32 + breath * 14,
        0.0032,
        0.24,
        'rgba(56, 189, 248, 0.14)',
        'rgba(167, 139, 250, 0.13)'
      );
      drawAuroraRibbon(
        t + 3.5,
        height * 0.42,
        24 + breath * 10,
        0.0041,
        0.18,
        'rgba(45, 212, 191, 0.10)',
        'rgba(129, 140, 248, 0.11)'
      );

      // 3. Soft Neon-Pastel Crescent Moon & Concentric Halo
      const moonX = width * 0.5;
      const moonY = height * 0.24;
      const moonHaloR = 155 + Math.sin(t * 0.6) * 8 + breath * 22;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, moonHaloR);
      moonGlow.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
      moonGlow.addColorStop(0.28, 'rgba(167, 139, 250, 0.16)');
      moonGlow.addColorStop(0.6, 'rgba(56, 189, 248, 0.06)');
      moonGlow.addColorStop(1, 'rgba(4, 6, 20, 0)');
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonHaloR, 0, Math.PI * 2);
      ctx.fill();

      // Delicate neon moon ring
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 44 + breath * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Crescent silhouette
      ctx.save();
      ctx.shadowColor = 'rgba(186, 230, 253, 0.75)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#F0F9FF';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0d1332';
      ctx.beginPath();
      ctx.arc(moonX + 8.5, moonY - 5, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Twinkling Pastel-Neon Stars
      for (const s of stars) {
        const alpha = 0.25 + 0.72 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        const sx = s.x * width;
        const sy = s.y * height;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.sparkle && alpha > 0.65) {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(sx - 5.5, sy);
          ctx.lineTo(sx + 5.5, sy);
          ctx.moveTo(sx, sy - 5.5);
          ctx.lineTo(sx, sy + 5.5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 5. Distant Glowing Mist Mountains
      ctx.beginPath();
      ctx.moveTo(0, height * 0.86);
      for (let x = 0; x <= width; x += 36) {
        const y =
          height * 0.72 +
          Math.sin(x * 0.0042 + 0.4) * 28 +
          Math.cos(x * 0.0095) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height * 0.86);
      ctx.closePath();
      const mtGrad = ctx.createLinearGradient(0, height * 0.66, 0, height * 0.86);
      mtGrad.addColorStop(0, 'rgba(30, 27, 75, 0.75)');
      mtGrad.addColorStop(1, 'rgba(8, 15, 36, 0.96)');
      ctx.fillStyle = mtGrad;
      ctx.fill();

      // Soft neon horizon mist line
      const mistGrad = ctx.createLinearGradient(0, height * 0.74, 0, height * 0.88);
      mistGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      mistGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.09)');
      mistGrad.addColorStop(1, 'rgba(139, 92, 246, 0.04)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, height * 0.74, width, height * 0.14);

      // 6. Stylized Rim-Lit Swaying Anime Trees
      treeLayers.forEach((layer) => {
        const baseY = height * layer.baseY;
        layer.trees.forEach((tree) => {
          const sway =
            Math.sin(t * layer.swayFreq + tree.phase) * layer.swayAmp +
            Math.sin(t * 0.25 + tree.xRatio * 6) * (layer.swayAmp * 0.4);
          drawStylizedTree(
            tree.xRatio * width,
            baseY,
            height * tree.hRatio,
            Math.max(60, width * tree.wRatio),
            sway,
            layer.fill,
            layer.rimColor
          );
        });
      });

      // 7. Tranquil Bioluminescent Lake Reflection Strip at Bottom
      const waterY = height * 0.855;
      const waterGrad = ctx.createLinearGradient(0, waterY, 0, height);
      waterGrad.addColorStop(0, '#071226');
      waterGrad.addColorStop(0.45, '#091129');
      waterGrad.addColorStop(1, '#03050e');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, waterY, width, height - waterY);

      // Soft horizontal neon-moonlight ripples on water
      for (let i = 0; i < 16; i++) {
        const ry = waterY + 6 + i * ((height - waterY) / 16);
        const rippleW = Math.max(18, 110 - i * 5 + Math.sin(t * 1.4 + i) * 14);
        const rx = moonX + Math.sin(t * 0.9 + i * 0.8) * 10;
        ctx.fillStyle =
          i % 2 === 0
            ? `rgba(125, 211, 252, ${0.14 - i * 0.007})`
            : `rgba(196, 181, 253, ${0.12 - i * 0.006})`;
        ctx.beginPath();
        ctx.roundRect(rx - rippleW / 2, ry, rippleW, 1.8, 2);
        ctx.fill();
      }

      // 8. Bioluminescent Shoreline Flora Glow Orbs
      for (const orb of floraOrbs) {
        const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.2 + orb.phase));
        const ox = orb.x * width;
        const oy = orb.y * height;
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.r * 5.5);
        g.addColorStop(0, orb.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.45 * pulse;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.r * 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [useCanvasOnly, videoReady, videoError]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#040614]">
      {/* Stylized Soft-Neon Anime Sanctuary fallback / Canvas mode */}
      {(useCanvasOnly || !videoReady || videoError) && (
        <canvas
          ref={fallbackCanvasRef}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        />
      )}

      {/* Google Flow Veo 3.1 Dual-Video Crossfade Loop */}
      {!useCanvasOnly && !videoError && (
        <>
          <video
            ref={videoARef}
            key={`slotA-${videoSrc}`}
            src={videoSrc}
            autoPlay
            muted
            playsInline
            preload="auto"
            onLoadedData={() => setVideoReady(true)}
            onError={() => setVideoError(true)}
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              opacity: videoReady ? (activeSlot === 0 ? 1 : 0) : 0,
              filter: 'contrast(1.09) saturate(1.08) brightness(0.98)',
              transform: `scale(${1.01 + breathFactor * 0.02})`,
              transition: 'opacity 1.4s ease-in-out, transform 1.2s ease-out',
            }}
          />
          <video
            ref={videoBRef}
            key={`slotB-${videoSrc}`}
            src={videoSrc}
            muted
            playsInline
            preload="auto"
            onError={() => setVideoError(true)}
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              opacity: videoReady ? (activeSlot === 1 ? 1 : 0) : 0,
              filter: 'contrast(1.09) saturate(1.08) brightness(0.98)',
              transform: `scale(${1.01 + breathFactor * 0.02})`,
              transition: 'opacity 1.4s ease-in-out, transform 1.2s ease-out',
            }}
          />
        </>
      )}

      {/* Soft cinematic twilight vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(7, 11, 28, 0.04) 0%, rgba(4, 6, 20, 0.42) 78%, rgba(3, 5, 16, 0.76) 100%)',
        }}
      />

      {/* Sleep fade-out dark veil */}
      {dimOpacity > 0 && (
        <div
          className="pointer-events-none absolute inset-0 bg-[#02030a] transition-opacity duration-1000"
          style={{ opacity: Math.min(0.88, dimOpacity) }}
        />
      )}
    </div>
  );
};
