import { useEffect, useMemo, useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { Sparkles, ArrowDownRight, MapPin } from 'lucide-react';
import {
  CITIES,
  HERO_FOOD_PLATES,
  getFreshSuggestions,
  getHeroFloatingRound,
  getTimeOfDayGreeting,
  handleFoodImageError,
} from '../lib/foodVisuals';

interface Hero3DProps {
  city: string;
  onSelectCity: (city: string) => void;
  onLaunchGenie: (prefill?: string) => void;
  onExploreRestaurants: () => void;
}

export function Hero3D({
  city,
  onSelectCity,
  onLaunchGenie,
  onExploreRestaurants,
}: Hero3DProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stage3DRef = useRef<HTMLDivElement>(null);
  const satLayerRef = useRef<HTMLDivElement>(null);

  const greeting = getTimeOfDayGreeting(city);
  const heroSuggestions = useMemo(() => getFreshSuggestions(3, 'twiggy_hero_suggestions'), []);
  const floatingPlates = useMemo(() => getHeroFloatingRound(), []);

  // Smooth GPU scroll choreography for the 5 floating plates
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.35 });

  const mainPlateY = useTransform(smoothScroll, [0, 1], [0, -85]);
  const mainPlateScale = useTransform(smoothScroll, [0, 1], [1, 1.08]);
  const mainPlateRotate = useTransform(smoothScroll, [0, 1], [0, -9]);

  const sat1X = useTransform(smoothScroll, [0, 1], [0, -70]);
  const sat1Y = useTransform(smoothScroll, [0, 1], [0, -50]);
  const sat2X = useTransform(smoothScroll, [0, 1], [0, 75]);
  const sat2Y = useTransform(smoothScroll, [0, 1], [0, -40]);
  const sat3Y = useTransform(smoothScroll, [0, 1], [0, 65]);

  // Silky 60fps cursor-reactive 3D stage tilt & multi-layer depth parallax (zero React re-renders)
  useEffect(() => {
    let targetMx = 0;
    let targetMy = 0;
    let smoothMx = 0;
    let smoothMy = 0;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetMx = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMy = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onLeave = () => {
      targetMx = 0;
      targetMy = 0;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      smoothMx += (targetMx - smoothMx) * 0.07;
      smoothMy += (targetMy - smoothMy) * 0.07;

      if (stage3DRef.current) {
        const rx = (-smoothMy * 10).toFixed(2);
        const ry = (smoothMx * 12).toFixed(2);
        stage3DRef.current.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      }
      if (satLayerRef.current) {
        const px = (smoothMx * 16).toFixed(2);
        const py = (smoothMy * 11).toFixed(2);
        satLayerRef.current.style.transform = `translate3d(${px}px, ${py}px, 42px)`;
      }
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative z-10 w-full overflow-hidden pt-24 pb-10"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-5 pt-4 sm:px-8 lg:grid-cols-12 lg:pt-8">
        {/* Left Editorial Column */}
        <div className="lg:col-span-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#F5C451]/30 bg-[#1B120D]/80 px-4 py-1.5 text-xs font-medium tracking-wide text-[#F5C451]"
          >
            <span className="h-2 w-2 rounded-full bg-[#FF5A1F] animate-pulse" />
            120 Curated Kitchens · 3,000 Signature Dishes · 6 Cities
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05 }}
            className="font-editorial text-5xl font-semibold leading-[1.02] tracking-tight text-[#FAF3E8] sm:text-7xl"
          >
            Craving Something{' '}
            <span className="bg-gradient-to-r from-[#FF5A1F] via-[#F5C451] to-[#FF8A4C] bg-clip-text italic text-transparent">
              Extraordinary?
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="mt-5 max-w-xl text-base leading-relaxed text-[#D8C7B4] sm:text-lg"
          >
            {greeting.title} — {greeting.subtitle} Tell Genie your craving, spice level, diet, or
            budget in English or Hinglish and watch your feast come together effortlessly.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18 }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <button
              onClick={() => onLaunchGenie()}
              className="ember-pulse group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] px-7 py-3.5 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.03] active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              Order with Genie AI
              <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </button>

            <button
              onClick={onExploreRestaurants}
              className="inline-flex items-center gap-2 rounded-full border border-[#FAF3E8]/20 bg-[#1A1410]/80 px-6 py-3.5 text-sm font-medium text-[#FAF3E8] transition hover:border-[#F5C451]/60 hover:bg-[#241B15]"
            >
              Explore All 120 Kitchens
            </button>
          </motion.div>

          {/* Fresh Randomized Craving Chips on Every Page Refresh */}
          <div className="mt-7 flex flex-wrap gap-2">
            {heroSuggestions.map((prompt) => (
              <button
                key={prompt}
                onClick={() => onLaunchGenie(prompt)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#E8D8C6] transition hover:border-[#FF5A1F]/60 hover:bg-[#FF5A1F]/15 hover:text-white"
              >
                &ldquo;{prompt}&rdquo;
              </button>
            ))}
          </div>

          {/* 6-City Selector */}
          <div className="mt-7 flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1 text-xs text-[#A6927E]">
              <MapPin className="h-3.5 w-3.5 text-[#FF5A1F]" /> City:
            </span>
            {CITIES.map((c) => (
              <button
                key={c}
                onClick={() => onSelectCity(c)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  city === c
                    ? 'bg-[#F5C451] text-[#140E0A] shadow'
                    : 'border border-white/10 bg-black/30 text-[#C9B6A2] hover:border-white/30 hover:text-white'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Right 3D Floating Real Food Photography Stage — Shifted slightly right & up to clear headline and fill top-right space */}
        <div
          className="relative flex min-h-[480px] items-center justify-center lg:col-span-7 lg:min-h-[520px] lg:justify-end lg:pl-12 lg:-mt-10 lg:translate-x-5"
          style={{ perspective: 1200 }}
        >
          <div
            ref={stage3DRef}
            className="relative h-[470px] w-full max-w-[600px] will-change-transform sm:h-[510px]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* Center Hero Floating Dish Image */}
            <motion.div
              style={{ y: mainPlateY, scale: mainPlateScale, rotate: mainPlateRotate }}
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
              className="group absolute left-1/2 top-1/2 z-20 h-72 w-72 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border border-[#F5C451]/45 shadow-2xl sm:h-80 sm:w-80 lg:h-[340px] lg:w-[340px]"
            >
              <img
                src={floatingPlates[0].image}
                alt={floatingPlates[0].title}
                decoding="async"
                onError={(e) => handleFoodImageError(e, floatingPlates[0].cuisine, floatingPlates[0].title)}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
              />
            </motion.div>

            {/* Foreground Parallax Depth Layer for 4 Larger Satellite Dish Images — All zoom in smoothly on hover */}
            <div
              ref={satLayerRef}
              className="pointer-events-none absolute inset-0 z-30 will-change-transform"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Top-Left Dish */}
              <motion.div
                style={{ x: sat1X, y: sat1Y }}
                animate={{ y: [0, 12, 0] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                className="group pointer-events-auto absolute left-0 top-2 h-36 w-36 overflow-hidden rounded-3xl border border-white/15 shadow-xl sm:h-44 sm:w-44"
              >
                <img
                  src={floatingPlates[1].image}
                  alt={floatingPlates[1].title}
                  decoding="async"
                  onError={(e) => handleFoodImageError(e, floatingPlates[1].cuisine, floatingPlates[1].title)}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </motion.div>

              {/* Top-Right Dish */}
              <motion.div
                style={{ x: sat2X, y: sat2Y }}
                animate={{ y: [0, -12, 0] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
                className="group pointer-events-auto absolute right-0 top-2 h-36 w-36 overflow-hidden rounded-3xl border border-white/15 shadow-xl sm:h-44 sm:w-44"
              >
                <img
                  src={floatingPlates[2].image}
                  alt={floatingPlates[2].title}
                  decoding="async"
                  onError={(e) => handleFoodImageError(e, floatingPlates[2].cuisine, floatingPlates[2].title)}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </motion.div>

              {/* Bottom-Left Dish */}
              <motion.div
                style={{ x: sat1X, y: sat3Y }}
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
                className="group pointer-events-auto absolute bottom-2 left-2 h-32 w-32 overflow-hidden rounded-2xl border border-white/15 shadow-xl sm:h-40 sm:w-40"
              >
                <img
                  src={floatingPlates[3].image}
                  alt={floatingPlates[3].title}
                  decoding="async"
                  onError={(e) => handleFoodImageError(e, floatingPlates[3].cuisine, floatingPlates[3].title)}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </motion.div>

              {/* Bottom-Right Dish */}
              <motion.div
                style={{ x: sat2X, y: sat3Y }}
                animate={{ y: [0, 10, 0] }}
                transition={{ duration: 5.0, repeat: Infinity, ease: 'easeInOut' }}
                className="group pointer-events-auto absolute bottom-2 right-2 h-32 w-32 overflow-hidden rounded-2xl border border-white/15 shadow-xl sm:h-40 sm:w-40"
              >
                <img
                  src={floatingPlates[4].image}
                  alt={floatingPlates[4].title}
                  decoding="async"
                  onError={(e) => handleFoodImageError(e, floatingPlates[4].cuisine, floatingPlates[4].title)}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Continuous Smooth Looping Signature Dish Strip — Pauses on Hover, Resumes on Leave */}
      <div className="relative z-10 mt-14 overflow-hidden border-y border-white/10 bg-black/40 py-5">
        <div className="mb-3 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A6927E]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F5C451]" />
          Signature Dishes · Hover Any Dish to Pause
        </div>
        <div className="signature-loop-track gap-5 px-4">
          {[...HERO_FOOD_PLATES, ...HERO_FOOD_PLATES].map((plate, idx) => (
            <button
              key={`${plate.title}-${idx}`}
              onClick={onExploreRestaurants}
              className="group relative h-28 w-64 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#14100D] text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#F5C451]/70 hover:shadow-[0_12px_32px_rgba(255,90,31,0.28)]"
            >
              <img
                src={plate.image}
                alt={plate.title}
                loading="lazy"
                decoding="async"
                onError={(e) => handleFoodImageError(e, plate.cuisine, plate.title)}
                className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-r from-black/85 via-black/40 to-transparent p-4">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5C451]">
                  {plate.cuisine}
                </span>
                <span className="font-editorial text-lg font-bold leading-tight text-white">
                  {plate.title}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
