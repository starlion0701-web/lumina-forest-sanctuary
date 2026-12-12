import React, { useEffect, useRef } from 'react';
import type { ConstellationStar, VisualRipple, WorryBurst } from '../types';

interface InteractiveSkyCanvasProps {
  stars: ConstellationStar[];
  showConstellationLines: boolean;
  ripples: VisualRipple[];
  worryBursts: WorryBurst[];
  breathFactor: number;
  onSelectStar?: (star: ConstellationStar) => void;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  speed: number;
  hue: number;
  trail: Array<{ x: number; y: number }>;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface ReleasedParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  hue: number;
  swirlPhase: number;
  char?: string;
}

/**
 * Layer 2: Real-time 60fps interactive fireflies, shooting stars,
 * worry-release lantern particles, singing bowl golden ripples,
 * and the user's personal Supabase constellation.
 */
export const InteractiveSkyCanvas: React.FC<InteractiveSkyCanvasProps> = ({
  stars,
  showConstellationLines,
  ripples,
  worryBursts,
  breathFactor,
  onSelectStar,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });
  const starsRef = useRef(stars);
  const linesRef = useRef(showConstellationLines);
  const ripplesRef = useRef(ripples);
  const breathRef = useRef(breathFactor);
  const processedBurstIds = useRef<Set<number>>(new Set());
  const releasedRef = useRef<ReleasedParticle[]>([]);
  const shootingStarsRef = useRef<ShootingStar[]>([]);

  starsRef.current = stars;
  linesRef.current = showConstellationLines;
  ripplesRef.current = ripples;
  breathRef.current = breathFactor;

  // Spawn rising golden firefly swarm when user releases a worry
  useEffect(() => {
    for (const burst of worryBursts) {
      if (processedBurstIds.current.has(burst.id)) continue;
      processedBurstIds.current.add(burst.id);

      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.56;
      const chars = Array.from(burst.text.trim()).slice(0, 22);

      // Character embers that dissolve into fireflies
      chars.forEach((ch, idx) => {
        const offset = (idx - chars.length / 2) * 14;
        releasedRef.current.push({
          x: cx + offset,
          y: cy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -(0.85 + Math.random() * 0.9),
          r: 2.8 + Math.random() * 2.2,
          alpha: 1,
          hue: 40 + Math.random() * 14,
          swirlPhase: Math.random() * Math.PI * 2,
          char: ch,
        });
      });

      // Surrounding golden stardust swarm
      for (let i = 0; i < 42; i++) {
        releasedRef.current.push({
          x: cx + (Math.random() - 0.5) * 220,
          y: cy + (Math.random() - 0.5) * 55,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -(0.75 + Math.random() * 1.45),
          r: 1.8 + Math.random() * 3.1,
          alpha: 0.95,
          hue: 36 + Math.random() * 20,
          swirlPhase: Math.random() * Math.PI * 2,
        });
      }
    }
  }, [worryBursts]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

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

    // Minimal, uncluttered soft-neon fireflies (clean breathing glow without visual noise)
    const count = width < 640 ? 10 : 16;
    const fireflyHues = [44, 48, 188, 265];
    const fireflies: Firefly[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: height * (0.28 + Math.random() * 0.58),
      vx: (Math.random() - 0.5) * 0.24,
      vy: (Math.random() - 0.5) * 0.2,
      radius: 1.5 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      speed: 0.65 + Math.random() * 0.9,
      hue: fireflyHues[Math.floor(Math.random() * fireflyHues.length)],
      trail: [],
    }));

    const spawnShootingStar = (originX?: number, originY?: number) => {
      shootingStarsRef.current.push({
        x: originX ?? width * (0.18 + Math.random() * 0.65),
        y: originY ?? height * (0.06 + Math.random() * 0.22),
        vx: (Math.random() > 0.35 ? 1 : -1) * (6.5 + Math.random() * 4),
        vy: 2.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 48 + Math.random() * 25,
      });
    };

    const meteorInterval = window.setInterval(() => {
      if (Math.random() < 0.72) spawnShootingStar();
    }, 11000);

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target !== canvas) return;

      // Check if user tapped a personal constellation star
      const px = e.clientX;
      const py = e.clientY;
      for (const s of starsRef.current) {
        const sx = s.star_x * width;
        const sy = s.star_y * height;
        if (Math.hypot(px - sx, py - sy) < 22) {
          onSelectStar?.(s);
          return;
        }
      }

      // Tap upper night sky to gently summon a shooting star
      if (py < height * 0.45) {
        spawnShootingStar(px, py);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);

    const render = (nowMs: number) => {
      const t = nowMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      // 1. Personal Constellation Threads & Stars
      const userStars = starsRef.current;
      if (userStars.length > 0) {
        if (linesRef.current && userStars.length > 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.26)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          userStars.forEach((s, idx) => {
            const sx = s.star_x * width;
            const sy = s.star_y * height;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
          ctx.restore();
        }

        userStars.forEach((s, idx) => {
          const sx = s.star_x * width;
          const sy = s.star_y * height;
          const twinkle = 0.68 + 0.32 * Math.sin(t * 1.9 + idx * 1.4);

          const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 18 * twinkle);
          glow.addColorStop(0, s.star_color || '#FDE68A');
          glow.addColorStop(0.35, 'rgba(253, 230, 138, 0.34)');
          glow.addColorStop(1, 'rgba(253, 230, 138, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sx, sy, 18 * twinkle, 0, Math.PI * 2);
          ctx.fill();

          // Four-point star sparkle
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = '#FFFBEB';
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 251, 235, 0.65)';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-7 * twinkle, 0);
          ctx.lineTo(7 * twinkle, 0);
          ctx.moveTo(0, -7 * twinkle);
          ctx.lineTo(0, 7 * twinkle);
          ctx.stroke();
          ctx.restore();
        });
      }

      // 2. Shooting Stars
      for (let i = shootingStarsRef.current.length - 1; i >= 0; i--) {
        const m = shootingStarsRef.current[i];
        m.x += m.vx;
        m.y += m.vy;
        m.life += 1;
        const progress = m.life / m.maxLife;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);

        const grad = ctx.createLinearGradient(
          m.x,
          m.y,
          m.x - m.vx * 9,
          m.y - m.vy * 9
        );
        grad.addColorStop(0, `rgba(255, 251, 235, ${alpha})`);
        grad.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 9, m.y - m.vy * 9);
        ctx.stroke();

        if (m.life >= m.maxLife) {
          shootingStarsRef.current.splice(i, 1);
        }
      }

      // 3. Singing Bowl Golden Light Ripples
      const now = Date.now();
      for (const r of ripplesRef.current) {
        const age = (now - r.createdAt) / 1000;
        if (age > 4.2) continue;
        const p = age / 4.2;
        const eased = 1 - Math.pow(1 - p, 3);
        const radius = 28 + eased * r.maxRadius;
        const alpha = Math.max(0, (1 - p) * 0.42);

        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.2 * (1 - p * 0.65);
        ctx.beginPath();
        ctx.arc(r.x * width, r.y * height, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (p > 0.08) {
          ctx.globalAlpha = alpha * 0.5;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(r.x * width, r.y * height, radius * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Interactive Warm-Gold Fireflies
      const ptr = pointerRef.current;
      const bFactor = breathRef.current;
      const centerX = width * 0.5;
      const centerY = height * 0.48;

      for (const f of fireflies) {
        f.vx += Math.sin(t * 0.7 + f.phase) * 0.008;
        f.vy += Math.cos(t * 0.6 + f.phase * 1.3) * 0.007;

        // Gentle cursor / touch attraction
        if (ptr.active) {
          const dx = ptr.x - f.x;
          const dy = ptr.y - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 220 && dist > 18) {
            f.vx += (dx / dist) * 0.032;
            f.vy += (dy / dist) * 0.032;
          }
        }

        // Subtle breathing cohesion when breathing guide is active
        if (bFactor > 0.01) {
          const dx = centerX - f.x;
          const dy = centerY - f.y;
          const dist = Math.hypot(dx, dy) || 1;
          const pull = (bFactor - 0.5) * 0.018;
          f.vx += (dx / dist) * pull;
          f.vy += (dy / dist) * pull;
        }

        f.vx *= 0.985;
        f.vy *= 0.985;
        f.x += f.vx;
        f.y += f.vy;

        if (f.x < -20) {
          f.x = width + 20;
          f.trail.length = 0;
        }
        if (f.x > width + 20) {
          f.x = -20;
          f.trail.length = 0;
        }
        if (f.y < height * 0.14) f.vy += 0.025;
        if (f.y > height - 20) f.vy -= 0.025;

        f.trail.push({ x: f.x, y: f.y });
        if (f.trail.length > 8) f.trail.shift();

        const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * f.speed + f.phase));

        // Silky soft-neon firefly tail
        if (f.trail.length > 2) {
          ctx.beginPath();
          f.trail.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = `hsla(${f.hue}, 96%, 76%, ${0.22 * pulse})`;
          ctx.lineWidth = f.radius * 0.85;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const glowR = f.radius * (5.6 + pulse * 4.8);

        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, glowR);
        grad.addColorStop(0, `hsla(${f.hue}, 100%, 90%, ${0.92 * pulse})`);
        grad.addColorStop(0.32, `hsla(${f.hue}, 96%, 68%, ${0.46 * pulse})`);
        grad.addColorStop(1, `hsla(${f.hue}, 95%, 58%, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${0.88 * pulse})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Worry-Release Rising Firefly Lanterns
      for (let i = releasedRef.current.length - 1; i >= 0; i--) {
        const p = releasedRef.current[i];
        p.swirlPhase += 0.045;
        p.x += p.vx + Math.sin(p.swirlPhase) * 0.55;
        p.y += p.vy;
        p.vy *= 0.997;
        p.alpha -= 0.0042;

        if (p.alpha <= 0 || p.y < -30) {
          releasedRef.current.splice(i, 1);
          continue;
        }

        const glowR = p.r * 5.8;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
        grad.addColorStop(0, `hsla(${p.hue}, 100%, 90%, ${p.alpha})`);
        grad.addColorStop(0.4, `hsla(${p.hue}, 95%, 64%, ${p.alpha * 0.45})`);
        grad.addColorStop(1, `hsla(${p.hue}, 95%, 55%, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        if (p.char && p.alpha > 0.48) {
          ctx.save();
          ctx.font = '14px "Gowun Batang", serif';
          ctx.fillStyle = `rgba(254, 243, 199, ${(p.alpha - 0.48) * 1.8})`;
          ctx.textAlign = 'center';
          ctx.fillText(p.char, p.x, p.y);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(meteorInterval);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [onSelectStar]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-10 h-full w-full"
      aria-label="밤하늘 반딧불이와 별자리 인터랙티브 캔버스"
    />
  );
};
