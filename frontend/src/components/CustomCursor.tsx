import { useEffect, useRef } from 'react';

/**
 * Minimal, smooth circle cursor replacing the native OS pointer.
 * Features a subtle translucent ("visible / not visible") ripple aura behind the circle on click.
 */
export function CustomCursor() {
  const glowRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const pulseLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
    if (!isFinePointer) return;

    document.documentElement.classList.add('custom-cursor-active');

    let rafId = 0;
    let targetX = -200;
    let targetY = -200;
    let curX = -200;
    let curY = -200;
    let visible = false;
    let isHover = false;
    let isPressed = false;

    const spawnSubtleClickAura = (x: number, y: number) => {
      const container = pulseLayerRef.current;
      if (!container) return;

      // Soft translucent back-side halo that fades in and dissolves ("visible & not visible")
      const aura = document.createElement('div');
      aura.style.position = 'fixed';
      aura.style.left = '0';
      aura.style.top = '0';
      aura.style.width = '34px';
      aura.style.height = '34px';
      aura.style.borderRadius = '9999px';
      aura.style.border = '1.5px solid rgba(245, 196, 81, 0.55)';
      aura.style.background =
        'radial-gradient(circle, rgba(255, 90, 31, 0.22) 0%, rgba(245, 196, 81, 0.08) 55%, transparent 75%)';
      aura.style.pointerEvents = 'none';
      aura.style.willChange = 'transform, opacity';
      container.appendChild(aura);

      const anim = aura.animate(
        [
          { transform: `translate3d(${x - 17}px, ${y - 17}px, 0) scale(0.45)`, opacity: 0 },
          { transform: `translate3d(${x - 17}px, ${y - 17}px, 0) scale(1.15)`, opacity: 0.65, offset: 0.35 },
          { transform: `translate3d(${x - 17}px, ${y - 17}px, 0) scale(2.15)`, opacity: 0 },
        ],
        { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      anim.onfinish = () => aura.remove();
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        curX = targetX;
        curY = targetY;
        visible = true;
      }

      const target = e.target as HTMLElement | null;
      isHover = Boolean(target?.closest('button, a, input, select, textarea, [role="button"], [data-magnetic="true"]'));

      if (dotRef.current) {
        const scale = isPressed ? 0.72 : isHover ? 1.25 : 1;
        dotRef.current.style.transform = `translate3d(${targetX - 3.5}px, ${targetY - 3.5}px, 0) scale(${scale})`;
        dotRef.current.style.opacity = '0.95';
      }
    };

    const onDown = (e: PointerEvent) => {
      isPressed = true;
      spawnSubtleClickAura(e.clientX, e.clientY);
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${e.clientX - 3.5}px, ${e.clientY - 3.5}px, 0) scale(0.72)`;
      }
    };

    const onUp = () => {
      isPressed = false;
      if (dotRef.current && visible) {
        dotRef.current.style.transform = `translate3d(${targetX - 3.5}px, ${targetY - 3.5}px, 0) scale(${isHover ? 1.25 : 1})`;
      }
    };

    const onLeave = () => {
      visible = false;
      isPressed = false;
      if (dotRef.current) dotRef.current.style.opacity = '0';
      if (ringRef.current) ringRef.current.style.opacity = '0';
      if (glowRef.current) glowRef.current.style.opacity = '0';
    };

    const tick = () => {
      if (visible) {
        curX += (targetX - curX) * 0.17;
        curY += (targetY - curY) * 0.17;

        if (ringRef.current) {
          const size = isPressed ? 20 : isHover ? 40 : 28;
          ringRef.current.style.width = `${size}px`;
          ringRef.current.style.height = `${size}px`;
          ringRef.current.style.transform = `translate3d(${curX - size / 2}px, ${curY - size / 2}px, 0)`;
          ringRef.current.style.borderColor = isPressed
            ? 'rgba(255, 90, 31, 0.65)'
            : isHover
              ? 'rgba(245, 196, 81, 0.7)'
              : 'rgba(250, 243, 232, 0.35)';
          ringRef.current.style.backgroundColor = isPressed
            ? 'rgba(255, 90, 31, 0.12)'
            : isHover
              ? 'rgba(245, 196, 81, 0.06)'
              : 'transparent';
          ringRef.current.style.opacity = isPressed ? '0.85' : isHover ? '0.9' : '0.65';
        }

        if (glowRef.current) {
          glowRef.current.style.transform = `translate3d(${curX - 160}px, ${curY - 160}px, 0)`;
          glowRef.current.style.opacity = isHover ? '0.2' : '0.11';
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove('custom-cursor-active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]">
      {/* Back-side subtle click pulse layer */}
      <div ref={pulseLayerRef} className="pointer-events-none fixed inset-0" />

      {/* Subtle ambient warmth following cursor */}
      <div
        ref={glowRef}
        className="fixed left-0 top-0 h-[320px] w-[320px] rounded-full opacity-0 blur-3xl will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(255,90,31,0.34) 0%, rgba(245,196,81,0.1) 50%, transparent 72%)',
        }}
      />

      {/* Normal clean trailing circle */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 rounded-full border opacity-0 transition-[width,height,border-color,background-color,opacity] duration-150 will-change-transform"
      />

      {/* Crisp center dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-[7px] w-[7px] rounded-full bg-[#FAF3E8] opacity-0 shadow-[0_0_8px_rgba(255,90,31,0.75)] transition-transform duration-100 will-change-transform"
      />
    </div>
  );
}
