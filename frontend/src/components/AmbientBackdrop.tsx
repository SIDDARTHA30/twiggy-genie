import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
}

/**
 * Ultra-smooth, fixed full-page 3D perspective spice-ember backdrop (top to footer).
 * Uses lightweight 2D Canvas projection so scrolling stays locked at 60fps with zero GPU blur stalls.
 */
export function AmbientBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const palette = ['#FF5A1F', '#F5C451', '#FFD7A8', '#E63E00'];
    const count = 95;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * 1800,
      y: (Math.random() - 0.5) * 1400,
      z: 0.35 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.14 - Math.random() * 0.28,
      size: 1.1 + Math.random() * 2.1,
      color: palette[i % palette.length],
      alpha: 0.22 + Math.random() * 0.48,
    }));

    let targetMx = 0;
    let targetMy = 0;
    let smoothMx = 0;
    let smoothMy = 0;
    let scrollOffset = window.scrollY;
    let rafId = 0;
    let hidden = false;

    const onMove = (e: PointerEvent) => {
      targetMx = (e.clientX / width - 0.5) * 2;
      targetMy = (e.clientY / height - 0.5) * 2;
    };
    const onScroll = () => {
      scrollOffset = window.scrollY;
    };
    const onVisibility = () => {
      hidden = document.hidden;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    const render = () => {
      rafId = requestAnimationFrame(render);
      if (hidden) return;

      smoothMx += (targetMx - smoothMx) * 0.05;
      smoothMy += (targetMy - smoothMy) * 0.05;

      ctx.clearRect(0, 0, width, height);

      // Subtle top-to-bottom atmospheric warmth without heavy blur filters
      const bgGrad = ctx.createRadialGradient(
        width * (0.5 + smoothMx * 0.14),
        height * (0.35 + smoothMy * 0.1),
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      bgGrad.addColorStop(0, 'rgba(255, 90, 31, 0.075)');
      bgGrad.addColorStop(0.45, 'rgba(245, 196, 81, 0.03)');
      bgGrad.addColorStop(1, 'rgba(9, 7, 6, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.y < -750) {
          p.y = 750;
          p.x = (Math.random() - 0.5) * 1800;
        }
        if (p.x < -950) p.x = 950;
        if (p.x > 950) p.x = -950;

        // 3D depth parallax from mouse & scroll
        const depth = 1 / p.z;
        const parallaxY = ((p.y - scrollOffset * 0.18 * depth) % 1400 + 2100) % 1400 - 700;
        const sx = cx + p.x * depth + smoothMx * 38 * depth;
        const sy = cy + parallaxY * depth + smoothMy * 26 * depth;

        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

        const r = Math.max(0.7, p.size * depth);
        ctx.globalAlpha = Math.min(0.85, p.alpha * depth * 0.75);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
