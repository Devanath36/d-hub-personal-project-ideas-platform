import React, { useEffect, useRef } from 'react';

interface FuturisticBackdropProps {
  variant?: 'cinematic' | 'adaptive';
  convergeCenter?: boolean;
  className?: string;
}

type ParticleTone = 'red' | 'blue' | 'brown' | 'purple' | 'gold';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  tone: ParticleTone;
  alpha: number;
  pulsePhase: number;
}

const PARTICLE_TONES: ParticleTone[] = ['red', 'blue', 'brown', 'purple', 'gold'];

function getParticleRgba(
  tone: ParticleTone,
  alpha: number,
  dark: boolean
): string {
  switch (tone) {
    case 'red':
      return dark
        ? `rgba(248, 113, 113, ${alpha})`
        : `rgba(220, 38, 38, ${alpha * 0.7})`;
    case 'blue':
      return dark
        ? `rgba(96, 165, 250, ${alpha})`
        : `rgba(37, 99, 235, ${alpha * 0.68})`;
    case 'brown':
      return dark
        ? `rgba(194, 120, 72, ${alpha})`
        : `rgba(146, 64, 14, ${alpha * 0.66})`;
    case 'purple':
      return dark
        ? `rgba(192, 132, 252, ${alpha})`
        : `rgba(147, 51, 234, ${alpha * 0.66})`;
    case 'gold':
      return dark
        ? `rgba(245, 196, 81, ${alpha})`
        : `rgba(202, 138, 4, ${alpha * 0.72})`;
  }
}

function getLineRgba(
  tone: ParticleTone,
  alpha: number,
  dark: boolean
): string {
  switch (tone) {
    case 'red':
      return dark
        ? `rgba(239, 68, 68, ${alpha})`
        : `rgba(220, 38, 38, ${alpha * 0.68})`;
    case 'purple':
      return dark
        ? `rgba(168, 85, 247, ${alpha})`
        : `rgba(147, 51, 234, ${alpha * 0.68})`;
    case 'brown':
      return dark
        ? `rgba(180, 105, 58, ${alpha})`
        : `rgba(146, 64, 14, ${alpha * 0.62})`;
    case 'gold':
      return dark
        ? `rgba(212, 175, 55, ${alpha})`
        : `rgba(202, 138, 4, ${alpha * 0.7})`;
    case 'blue':
    default:
      return dark
        ? `rgba(59, 130, 246, ${alpha})`
        : `rgba(37, 99, 235, ${alpha * 0.65})`;
  }
}

export const FuturisticBackdrop: React.FC<FuturisticBackdropProps> = ({
  variant = 'adaptive',
  convergeCenter = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridLayerRef = useRef<HTMLDivElement | null>(null);
  const convergeRef = useRef(convergeCenter);
  convergeRef.current = convergeCenter;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let pointerX = 0;
    let pointerY = 0;
    let currentParallaxX = 0;
    let currentParallaxY = 0;
    let disposed = false;
    let tickCount = 0;

    const isDarkActive = () => variant === 'cinematic';

    const initParticles = () => {
      const isCompact = width < 768;
      // Lightweight counts optimized for mobile GPUs
      const count = prefersReducedMotion ? 10 : isCompact ? 14 : 28;
      particles = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (isCompact ? 0.26 : 0.34),
        vy: (Math.random() - 0.5) * (isCompact ? 0.26 : 0.34),
        radius: idx % 4 === 0 ? 2.2 : 1.45,
        tone: PARTICLE_TONES[idx % PARTICLE_TONES.length],
        alpha: 0.34 + Math.random() * 0.42,
        pulsePhase: idx * 0.7,
      }));
    };

    const resize = () => {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const isCompact = width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.5 : 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const drawFrame = () => {
      if (disposed) return;

      tickCount += 0.02;
      const dark = isDarkActive();
      ctx.clearRect(0, 0, width, height);

      if (!prefersReducedMotion && gridLayerRef.current && width >= 1024) {
        currentParallaxX += (pointerX - currentParallaxX) * 0.05;
        currentParallaxY += (pointerY - currentParallaxY) * 0.05;
        gridLayerRef.current.style.transform = `translate3d(${currentParallaxX.toFixed(2)}px, ${currentParallaxY.toFixed(2)}px, 0)`;
      }

      const cx = width * 0.5;
      const cy = height * 0.44;
      const maxConnectDist = width < 768 ? 96 : 138;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          if (convergeRef.current) {
            const dx = cx - p.x;
            const dy = cy - p.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist > 72) {
              p.x += (dx / dist) * 0.55 + p.vx * 0.5;
              p.y += (dy / dist) * 0.55 + p.vy * 0.5;
            } else {
              p.x += p.vx;
              p.y += p.vy;
            }
          } else {
            p.x += p.vx;
            p.y += p.vy;
          }

          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        const pulseAlpha = prefersReducedMotion
          ? p.alpha
          : p.alpha * (0.85 + 0.15 * Math.sin(tickCount + p.pulsePhase));

        // Subtle outer glow ring on larger nodes
        if (p.radius > 1.8) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = getParticleRgba(p.tone, pulseAlpha * 0.16, dark);
          ctx.fill();
        }

        // Core particle dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = getParticleRgba(p.tone, pulseAlpha, dark);
        ctx.fill();

        // Network constellation lines
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxConnectDist) {
            const lineAlpha = (1 - dist / maxConnectDist) * (dark ? 0.18 : 0.14);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = getLineRgba(
              p.tone === 'gold' || q.tone === 'gold' ? 'gold' : p.tone,
              lineAlpha,
              dark
            );
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }
      }

      if (!prefersReducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || width < 1024) return;
      const nx = e.clientX / width - 0.5;
      const ny = e.clientY / height - 0.5;
      pointerX = -nx * 14;
      pointerY = -ny * 10;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else if (!prefersReducedMotion && !disposed) {
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    resize();
    drawFrame();

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [variant]);

  const isCinematic = variant === 'cinematic';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none ${
        isCinematic ? 'bg-[#070812]' : 'bg-slate-50'
      } ${className}`}
    >
      {/* Multi-Spectrum Animated Gradient Layer: Red, Blue, Warm Brown, Purple & Gold */}
      <div
        className={`absolute inset-[-8%] will-change-transform dhub-motion-loop motion-safe:animate-[dhubGradientDrift_16s_ease-in-out_infinite] ${
          isCinematic ? 'opacity-100' : 'opacity-90'
        }`}
        style={{
          backgroundImage: isCinematic
            ? [
                'radial-gradient(ellipse 62% 48% at 22% 24%, rgba(220, 38, 38, 0.20), transparent 64%)',
                'radial-gradient(ellipse 65% 52% at 54% 36%, rgba(37, 99, 235, 0.24), transparent 68%)',
                'radial-gradient(ellipse 48% 38% at 82% 20%, rgba(147, 51, 234, 0.22), transparent 62%)',
                'radial-gradient(ellipse 50% 40% at 78% 82%, rgba(180, 83, 9, 0.20), transparent 64%)',
                'radial-gradient(ellipse 46% 34% at 18% 82%, rgba(212, 175, 55, 0.16), transparent 62%)',
              ].join(', ')
            : [
                'radial-gradient(ellipse 60% 46% at 18% 22%, rgba(220, 38, 38, 0.15), transparent 64%)',
                'radial-gradient(ellipse 64% 50% at 52% 30%, rgba(37, 99, 235, 0.18), transparent 68%)',
                'radial-gradient(ellipse 48% 38% at 84% 18%, rgba(147, 51, 234, 0.16), transparent 62%)',
                'radial-gradient(ellipse 48% 38% at 80% 84%, rgba(146, 64, 14, 0.14), transparent 64%)',
                'radial-gradient(ellipse 44% 34% at 18% 82%, rgba(217, 155, 38, 0.14), transparent 62%)',
              ].join(', '),
        }}
      />

      {/* Lightweight GPU-Composited Glowing Orbs */}
      <div
        className={`absolute -top-20 -left-16 w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl dhub-motion-loop motion-safe:animate-[dhubGlowFloatA_14s_ease-in-out_infinite] ${
          isCinematic ? 'bg-rose-600/20' : 'bg-rose-500/16'
        }`}
      />
      <div
        className={`absolute top-1/4 -right-20 w-72 h-72 sm:w-[26rem] sm:h-[26rem] rounded-full blur-3xl dhub-motion-loop motion-safe:animate-[dhubGlowFloatB_17s_ease-in-out_infinite] ${
          isCinematic ? 'bg-purple-600/20' : 'bg-purple-500/16'
        }`}
      />
      <div
        className={`absolute -bottom-24 left-1/4 w-80 h-80 rounded-full blur-3xl dhub-motion-loop motion-safe:animate-[dhubGlowFloatA_19s_ease-in-out_infinite] ${
          isCinematic ? 'bg-amber-700/20' : 'bg-amber-700/14'
        }`}
      />
      <div
        className={`hidden sm:block absolute bottom-12 right-1/4 w-64 h-64 rounded-full blur-3xl dhub-motion-loop motion-safe:animate-[dhubGlowFloatB_15s_ease-in-out_infinite] ${
          isCinematic ? 'bg-blue-600/20' : 'bg-blue-500/16'
        }`}
      />

      {/* Architectural Grid + Moving Geometric Elements & Circuit Traces */}
      <div
        ref={gridLayerRef}
        className="absolute inset-[-24px] will-change-transform"
      >
        <div
          className={`absolute inset-0 ${
            isCinematic ? 'opacity-[0.13]' : 'opacity-[0.07]'
          }`}
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(99, 102, 241, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(212, 175, 55, 0.25) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage:
              'radial-gradient(ellipse 75% 70% at 50% 45%, black 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 70% at 50% 45%, black 35%, transparent 100%)',
          }}
        />

        {/* Rotating Orbital Geometric Rings */}
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className={`w-full h-full ${
            isCinematic ? 'opacity-50' : 'opacity-40'
          }`}
        >
          {/* Left Circuit Trace (Red -> Blue) */}
          <path
            d="M-40 240H210L270 300H430"
            stroke="#EF4444"
            strokeOpacity="0.34"
            strokeWidth="1.25"
          />
          <circle cx="270" cy="300" r="3" fill="#F87171" fillOpacity="0.72" />
          <circle cx="430" cy="300" r="2.5" fill="#D4AF37" fillOpacity="0.82" />

          {/* Right Circuit Trace (Purple -> Gold) */}
          <path
            d="M1480 210H1210L1150 270H980"
            stroke="#A855F7"
            strokeOpacity="0.34"
            strokeWidth="1.25"
          />
          <circle cx="1150" cy="270" r="3" fill="#F5C451" fillOpacity="0.75" />
          <circle cx="980" cy="270" r="2.5" fill="#60A5FA" fillOpacity="0.78" />

          {/* Lower Diagonal Traces (Blue & Warm Bronze-Brown) */}
          <path
            d="M140 760H340L400 700H560"
            stroke="#3B82F6"
            strokeOpacity="0.32"
            strokeWidth="1.15"
          />
          <path
            d="M1320 710H1120L1060 650H900"
            stroke="#B45309"
            strokeOpacity="0.34"
            strokeWidth="1.15"
          />

          {/* Moving Geometric Wireframe Polygons */}
          <g
            style={{ transformOrigin: '240px 520px' }}
            className="dhub-motion-loop motion-safe:animate-[dhubGeoDrift_18s_ease-in-out_infinite]"
          >
            <polygon
              points="240,480 275,500 275,540 240,560 205,540 205,500"
              stroke="#A855F7"
              strokeOpacity="0.26"
              strokeWidth="1.2"
            />
          </g>

          <g
            style={{ transformOrigin: '1190px 480px' }}
            className="dhub-motion-loop motion-safe:animate-[dhubGeoDrift_22s_ease-in-out_infinite]"
          >
            <rect
              x="1162"
              y="452"
              width="56"
              height="56"
              rx="10"
              transform="rotate(45 1190 480)"
              stroke="#D4AF37"
              strokeOpacity="0.26"
              strokeWidth="1.2"
            />
          </g>

          {/* Concentric Orbital Geometric Rings */}
          <g
            style={{ transformOrigin: '720px 410px' }}
            className="dhub-motion-loop motion-safe:animate-[dhubOrbitSpin_60s_linear_infinite]"
          >
            <circle
              cx="720"
              cy="410"
              r="260"
              stroke="#3B82F6"
              strokeOpacity="0.16"
              strokeWidth="1.1"
              strokeDasharray="6 10"
            />
            <circle cx="980" cy="410" r="3" fill="#EF4444" fillOpacity="0.55" />
          </g>

          <g
            style={{ transformOrigin: '720px 410px' }}
            className="dhub-motion-loop motion-safe:animate-[dhubOrbitSpinReverse_80s_linear_infinite]"
          >
            <circle
              cx="720"
              cy="410"
              r="360"
              stroke="#D4AF37"
              strokeOpacity="0.13"
              strokeWidth="1.1"
              strokeDasharray="4 14"
            />
            <circle cx="720" cy="50" r="3" fill="#C084FC" fillOpacity="0.55" />
          </g>
        </svg>
      </div>

      {/* Multi-Color Particle & Network Constellation Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
};
