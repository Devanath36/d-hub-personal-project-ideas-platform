import React, { useEffect, useRef } from 'react';

interface MilestoneConfettiOverlayProps {
  burstKey: number;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  flutterPhase: number;
  flutterSpeed: number;
  shape: 'rect' | 'ribbon' | 'circle';
  alpha: number;
  ageMs: number;
  lifeMs: number;
}

const CONFETTI_COLORS = [
  '#10b981', // emerald-500
  '#059669', // emerald-600
  '#4f46e5', // indigo-600
  '#6366f1', // indigo-500
  '#f59e0b', // amber-500
  '#0ea5e9', // sky-500
  '#8b5cf6', // violet-500
  '#f43f5e', // rose-500
];

function createBurstParticles(width: number, height: number): ConfettiParticle[] {
  const particles: ConfettiParticle[] = [];
  const isCompactViewport = width < 640;
  const centerCount = isCompactViewport ? 38 : 56;
  const sideCount = isCompactViewport ? 14 : 22;

  const pickShape = (idx: number): ConfettiParticle['shape'] => {
    if (idx % 5 === 0) return 'circle';
    if (idx % 3 === 0) return 'ribbon';
    return 'rect';
  };

  // Primary upper-center fan burst
  for (let i = 0; i < centerCount; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
    const speed = 340 + Math.random() * 440;
    particles.push({
      x: width * (0.5 + (Math.random() - 0.5) * 0.22),
      y: height * (0.28 + Math.random() * 0.08),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      size: 6 + Math.random() * 5,
      aspect: 0.48 + Math.random() * 0.42,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 10,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterSpeed: 5 + Math.random() * 6,
      shape: pickShape(i),
      alpha: 1,
      ageMs: 0,
      lifeMs: 2200 + Math.random() * 750,
    });
  }

  // Left & right angled celebratory cannons
  for (let side = 0; side < 2; side++) {
    const fromLeft = side === 0;
    const baseX = fromLeft ? width * 0.14 : width * 0.86;
    const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;

    for (let i = 0; i < sideCount; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * 0.52;
      const speed = 420 + Math.random() * 420;
      particles.push({
        x: baseX + (Math.random() - 0.5) * 24,
        y: height * 0.68 + (Math.random() - 0.5) * 32,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 4.5,
        aspect: 0.5 + Math.random() * 0.35,
        color: CONFETTI_COLORS[(i + side * 3) % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 11,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterSpeed: 5 + Math.random() * 6,
        shape: pickShape(i + side),
        alpha: 1,
        ageMs: -80 - Math.random() * 140,
        lifeMs: 2150 + Math.random() * 700,
      });
    }
  }

  return particles;
}

export const MilestoneConfettiOverlay: React.FC<
  MilestoneConfettiOverlayProps
> = ({ burstKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ConfettiParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (burstKey <= 0 || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let viewport = syncCanvasSize();
    const handleResize = () => {
      viewport = syncCanvasSize();
    };
    window.addEventListener('resize', handleResize);

    // Append new burst particles so rapid 100% completions stack cleanly
    const freshParticles = createBurstParticles(viewport.w, viewport.h);
    particlesRef.current = [...particlesRef.current, ...freshParticles].slice(-220);

    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(now - lastTime, 48);
      lastTime = now;
      const dtSec = dtMs / 1000;

      ctx.clearRect(0, 0, viewport.w, viewport.h);

      const remaining: ConfettiParticle[] = [];
      const gravity = 820;
      const dragX = Math.pow(0.28, dtSec);
      const dragY = Math.pow(0.55, dtSec);

      for (const p of particlesRef.current) {
        p.ageMs += dtMs;
        if (p.ageMs < 0) {
          remaining.push(p);
          continue;
        }
        if (p.ageMs >= p.lifeMs) {
          continue;
        }

        p.vx *= dragX;
        p.vy = p.vy * dragY + gravity * dtSec;
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.rotation += p.rotationSpeed * dtSec;
        p.flutterPhase += p.flutterSpeed * dtSec;

        if (p.y > viewport.h + 40) {
          continue;
        }

        const lifeProgress = p.ageMs / p.lifeMs;
        const fadeStart = 0.68;
        p.alpha =
          lifeProgress <= fadeStart
            ? 1
            : Math.max(0, 1 - (lifeProgress - fadeStart) / (1 - fadeStart));

        const flutterScale = 0.35 + 0.65 * Math.abs(Math.cos(p.flutterPhase));

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'ribbon') {
          const w = p.size * 1.35;
          const h = p.size * 0.42 * flutterScale;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        } else {
          const w = p.size;
          const h = p.size * p.aspect * flutterScale;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }

        ctx.restore();
        remaining.push(p);
      }

      particlesRef.current = remaining;

      if (remaining.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, viewport.w, viewport.h);
        rafRef.current = null;
      }
    };

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [burstKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[120] pointer-events-none"
    />
  );
};
