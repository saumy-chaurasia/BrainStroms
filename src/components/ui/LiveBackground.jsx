import { useEffect, useRef } from 'react';

/**
 * LiveBackground
 * Full-viewport animated particle constellation + subtle neon aura + perspective grid
 * rendered across every screen of BrainStroms.
 */
export default function LiveBackground({ theme = 'arcade' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animationId = null;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const pointer = { x: width / 2, y: height / 2, active: false };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handlePointerMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    const particleCount = Math.min(72, Math.max(28, Math.floor((width * height) / 24000)));
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      radius: 1.1 + Math.random() * 1.9,
      alpha: 0.25 + Math.random() * 0.5,
      hue: Math.random() > 0.72 ? 'cyan' : 'light',
    }));

    let t = 0;

    const drawFrame = () => {
      t += 0.008;
      ctx.clearRect(0, 0, width, height);

      // Subtle drifting waves / perspective grid lines
      ctx.save();
      ctx.strokeStyle =
        theme === 'ludo'
          ? 'rgba(15, 23, 42, 0.05)'
          : theme === 'chess'
            ? 'rgba(255, 255, 255, 0.04)'
            : 'rgba(0, 229, 255, 0.045)';
      ctx.lineWidth = 1;
      const gridStep = 64;
      const offsetY = (t * 24) % gridStep;

      for (let x = 0; x <= width; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = offsetY - gridStep; y <= height; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Interactive pointer neon aura
      if (pointer.active) {
        const grad = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 210);
        grad.addColorStop(0, 'rgba(0, 229, 255, 0.14)');
        grad.addColorStop(1, 'rgba(0, 229, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(pointer.x - 210, pointer.y - 210, 420, 420);
      }

      // Move and draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > width) p.vx *= -1;
          if (p.y < 0 || p.y > height) p.vy *= -1;

          if (pointer.active) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < 130) {
              const force = ((130 - dist) / 130) * 0.28;
              p.x += (dx / dist) * force;
              p.y += (dy / dist) * force;
            }
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle =
          theme === 'ludo'
            ? (p.hue === 'cyan' ? `rgba(14, 165, 233, ${p.alpha * 0.55})` : `rgba(100, 116, 139, ${p.alpha * 0.45})`)
            : p.hue === 'cyan'
              ? `rgba(0, 229, 255, ${p.alpha})`
              : `rgba(226, 232, 240, ${p.alpha * 0.65})`;
        ctx.fill();

        // Connect nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = Math.hypot(dx, dy);
          if (d < 135) {
            const lineAlpha = (1 - d / 135) * 0.16;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle =
              theme === 'ludo'
                ? `rgba(56, 189, 248, ${lineAlpha * 0.9})`
                : p.hue === 'cyan' || q.hue === 'cyan'
                  ? `rgba(0, 229, 255, ${lineAlpha})`
                  : `rgba(148, 163, 184, ${lineAlpha * 0.8})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      if (!prefersReducedMotion) {
        animationId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [theme]);

  const isLudoLight = theme === 'ludo';

  return (
    <div
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none transition-colors duration-300 ${
        isLudoLight ? 'bg-[#f1f5f9]' : 'bg-[#06080f]'
      }`}
    >
      {/* Drifting ambient aurora orbs */}
      <div
        className={`absolute -top-40 -left-32 w-[34rem] h-[34rem] rounded-full blur-3xl animate-aurora-slow ${
          isLudoLight
            ? 'bg-sky-300/35'
            : theme === 'chess'
              ? 'bg-white/[0.06]'
              : 'bg-cyan-500/[0.14]'
        }`}
      />
      <div
        className={`absolute top-1/3 -right-32 w-[30rem] h-[30rem] rounded-full blur-3xl animate-aurora-reverse ${
          isLudoLight
            ? 'bg-amber-200/30'
            : theme === 'chess'
              ? 'bg-cyan-400/[0.09]'
              : 'bg-indigo-500/[0.16]'
        }`}
      />
      <div
        className={`absolute -bottom-44 left-1/3 w-[32rem] h-[32rem] rounded-full blur-3xl animate-aurora-slow ${
          isLudoLight
            ? 'bg-emerald-200/30'
            : theme === 'chess'
              ? 'bg-zinc-400/[0.06]'
              : 'bg-sky-500/[0.12]'
        }`}
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <div
        className={`absolute inset-0 ${
          isLudoLight
            ? 'bg-gradient-to-b from-white/40 via-transparent to-slate-200/50'
            : 'bg-gradient-to-b from-black/25 via-transparent to-black/60'
        }`}
      />
    </div>
  );
}
