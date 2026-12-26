import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Star,
  Clock,
  Flame,
  Lock,
  Plus,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Check,
  RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { CUISINE_VISUALS, getCuisineTheme, getDishImage, getRestaurantImage, handleFoodImageError } from '../lib/foodVisuals';
import type { Cart, Dish, Restaurant, UserProfile } from '../types';

interface RestaurantExplorerProps {
  user: UserProfile | null;
  city: string;
  onCartUpdate: (cart: Cart) => void;
  onRequireAuth: (reason: string) => void;
}

interface SavedFilters {
  diet: 'all' | 'veg' | 'nonveg' | 'jain' | 'egg';
  minRating: number;
  maxPrice: string;
  maxEta: string;
  openOnly: boolean;
}

const DEFAULT_FILTERS: SavedFilters = {
  diet: 'all',
  minRating: 0,
  maxPrice: '',
  maxEta: '',
  openOnly: false,
};

const FILTER_STORAGE_KEY = 'twiggy_saved_kitchen_filters_v1';
const CUISINES = ['All', ...Object.keys(CUISINE_VISUALS)];
const INITIAL_KITCHEN_COUNT = 6;
const INITIAL_DISH_COUNT = 6;

function loadSavedFilters(): SavedFilters {
  try {
    const raw = localStorage.getItem(FILTER_STORAGE_KEY);
    if (raw) return { ...DEFAULT_FILTERS, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FILTERS;
}

export function RestaurantExplorer({
  user,
  city,
  onCartUpdate,
  onRequireAuth,
}: RestaurantExplorerProps) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('All');

  // Saved & applied filters + Filter panel open state
  const [filters, setFilters] = useState<SavedFilters>(() => loadSavedFilters());
  const [draftFilters, setDraftFilters] = useState<SavedFilters>(() => loadSavedFilters());
  const [filterOpen, setFilterOpen] = useState(false);

  // Compact display toggles ("View All" / "Show Less")
  const [showAllKitchens, setShowAllKitchens] = useState(false);
  const [showAllDishes, setShowAllDishes] = useState(false);

  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menuDishes, setMenuDishes] = useState<Dish[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  // Reset pagination when city/cuisine/filters change
  useEffect(() => {
    setShowAllKitchens(false);
  }, [city, cuisine, query, filters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .searchRestaurants({
        city,
        cuisine: cuisine === 'All' ? undefined : cuisine,
        query: query || undefined,
        open_only: filters.openOnly,
        veg: filters.diet === 'veg',
        jain: filters.diet === 'jain',
        min_rating: filters.minRating > 0 ? filters.minRating : undefined,
        max_price: filters.maxPrice ? Number(filters.maxPrice) : undefined,
        max_eta: filters.maxEta ? Number(filters.maxEta) : undefined,
        limit: 120,
      })
      .then((res) => {
        if (active) setRestaurants(res.restaurants || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, cuisine, query, filters, user?.diet, user?.allergens?.join(',')]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.diet !== 'all') count++;
    if (filters.minRating > 0) count++;
    if (filters.maxPrice) count++;
    if (filters.maxEta) count++;
    if (filters.openOnly) count++;
    return count;
  }, [filters]);

  const handleSaveFilters = () => {
    setFilters(draftFilters);
    try {
      localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(draftFilters));
    } catch {
      // ignore storage errors
    }
    setFilterOpen(false);
  };

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setFilters(DEFAULT_FILTERS);
    try {
      localStorage.removeItem(FILTER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setFilterOpen(false);
  };

  const openMenu = async (rest: Restaurant) => {
    setSelectedRest(rest);
    setShowAllDishes(false);
    setMenuLoading(true);
    setToast(null);
    try {
      const res = await api.getMenu(rest.id, false);
      setMenuDishes(res.dishes || []);
    } finally {
      setMenuLoading(false);
    }
  };

  const filteredMenuDishes = useMemo(() => {
    return menuDishes.filter((d) => {
      if (filters.diet === 'veg' && d.veg_type !== 'veg') return false;
      if (filters.diet === 'nonveg' && d.veg_type !== 'nonveg') return false;
      if (filters.diet === 'egg' && d.veg_type !== 'egg') return false;
      if (filters.diet === 'jain' && !d.jain_friendly) return false;
      if (filters.maxPrice && d.price > Number(filters.maxPrice)) return false;
      if (filters.minRating > 0 && d.rating < filters.minRating) return false;
      return true;
    });
  }, [menuDishes, filters]);

  const visibleRestaurants = showAllKitchens
    ? restaurants
    : restaurants.slice(0, INITIAL_KITCHEN_COUNT);

  const visibleDishes = showAllDishes
    ? filteredMenuDishes
    : filteredMenuDishes.slice(0, INITIAL_DISH_COUNT);

  const handleAddDish = async (dish: Dish) => {
    if (!user) {
      onRequireAuth('Sign up or log in to add dishes to your cart and place orders.');
      return;
    }
    setToast(null);
    try {
      const res = await api.addToCart(dish.id, 1);
      onCartUpdate(res.cart);
      setToast({ type: 'ok', text: `Added ${dish.name} (₹${dish.price}) to your cart!` });
    } catch (e: any) {
      setToast({ type: 'err', text: e.message });
    }
  };

  const handleWheelStrip = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!stripRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      stripRef.current.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="space-y-5">
      {/* Horizontal Food Photo Cuisine Strip */}
      <div
        ref={stripRef}
        onWheel={handleWheelStrip}
        className="flex gap-3 overflow-x-auto pb-2"
      >
        {CUISINES.map((c) => {
          const theme = c === 'All' ? null : getCuisineTheme(c);
          const active = cuisine === c;
          return (
            <button
              key={c}
              onClick={() => setCuisine(c)}
              className={`group flex shrink-0 items-center gap-3 rounded-2xl border p-2 pr-4 text-left transition-all ${
                active
                  ? 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-white shadow-lg'
                  : 'border-white/10 bg-[#14100D]/80 text-[#C9B6A2] hover:border-white/25 hover:text-white'
              }`}
            >
              {theme ? (
                <img
                  key={c}
                  src={theme.image}
                  alt={c}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => handleFoodImageError(e, c, c)}
                  className="h-10 w-10 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5A1F] to-[#F5C451] text-xs font-bold text-black">
                  ALL
                </div>
              )}
              <div>
                <div className="text-xs font-bold">{c}</div>
                {theme && <div className="text-[10px] text-[#A6927E]">{theme.badge}</div>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Search Bar + Interactive Filter Button & Expandable Saved Filter Panel */}
      <div className="glass-panel rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6927E]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search kitchens or dishes in ${city}...`}
              className="w-full rounded-full border border-white/10 bg-black/40 py-2.5 pl-10 pr-4 text-xs text-[#FAF3E8] placeholder-[#8D7B68] outline-none focus:border-[#FF5A1F]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setDraftFilters(filters);
              setFilterOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              filterOpen || activeFilterCount > 0
                ? 'border-[#F5C451] bg-[#F5C451]/15 text-[#F5C451]'
                : 'border-white/15 bg-black/40 text-[#FAF3E8] hover:border-[#F5C451]/60'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF5A1F] px-1 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
            {filterOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Active Saved Filter Chips */}
        {activeFilterCount > 0 && !filterOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-[11px]">
            <span className="text-[#A6927E]">Saved Filters:</span>
            {filters.diet !== 'all' && (
              <span className="rounded-full bg-[#FF5A1F]/20 px-2.5 py-0.5 font-medium text-[#FFD4B8] capitalize">
                Diet: {filters.diet}
              </span>
            )}
            {filters.minRating > 0 && (
              <span className="rounded-full bg-[#F5C451]/20 px-2.5 py-0.5 font-medium text-[#F5C451]">
                ★ {filters.minRating}+
              </span>
            )}
            {filters.maxPrice && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-[#FAF3E8]">
                Under ₹{filters.maxPrice}
              </span>
            )}
            {filters.maxEta && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-[#FAF3E8]">
                ≤ {filters.maxEta}m ETA
              </span>
            )}
            {filters.openOnly && (
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-medium text-emerald-300">
                Open Now
              </span>
            )}
            <button
              onClick={handleResetFilters}
              className="ml-auto text-[11px] text-[#A6927E] underline-offset-2 hover:text-white hover:underline"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Expandable Filter Panel */}
        <AnimatePresence>
          {filterOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-4 border-t border-white/10 pt-4 text-xs">
                {/* Diet */}
                <div>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                    Dietary Preference
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'all', label: 'All Diets' },
                      { id: 'veg', label: 'Pure Veg' },
                      { id: 'nonveg', label: 'Non-Veg' },
                      { id: 'jain', label: 'Jain Friendly' },
                      { id: 'egg', label: 'Eggetarian' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            diet: opt.id as SavedFilters['diet'],
                          }))
                        }
                        className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                          draftFilters.diet === opt.id
                            ? 'bg-[#FF5A1F] text-white shadow'
                            : 'border border-white/10 bg-black/40 text-[#C9B6A2] hover:border-white/30'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Rating & Price Row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                      Minimum Rating
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[0, 4.0, 4.3, 4.5].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setDraftFilters((prev) => ({ ...prev, minRating: r }))}
                          className={`rounded-full px-3 py-1.5 font-medium transition ${
                            draftFilters.minRating === r
                              ? 'bg-[#F5C451] text-[#140E0A] font-bold'
                              : 'border border-white/10 bg-black/40 text-[#C9B6A2] hover:border-white/30'
                          }`}
                        >
                          {r === 0 ? 'Any' : `★ ${r.toFixed(1)}+`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                      Max Dish Price
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { val: '', label: 'Any' },
                        { val: '200', label: '≤ ₹200' },
                        { val: '300', label: '≤ ₹300' },
                        { val: '500', label: '≤ ₹500' },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setDraftFilters((prev) => ({ ...prev, maxPrice: p.val }))}
                          className={`rounded-full px-3 py-1.5 font-medium transition ${
                            draftFilters.maxPrice === p.val
                              ? 'bg-[#F5C451] text-[#140E0A] font-bold'
                              : 'border border-white/10 bg-black/40 text-[#C9B6A2] hover:border-white/30'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Delivery ETA & Open Only */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A6927E]">
                      Delivery Time
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { val: '', label: 'Any ETA' },
                        { val: '25', label: '≤ 25 min' },
                        { val: '35', label: '≤ 35 min' },
                        { val: '45', label: '≤ 45 min' },
                      ].map((eta) => (
                        <button
                          key={eta.label}
                          type="button"
                          onClick={() => setDraftFilters((prev) => ({ ...prev, maxEta: eta.val }))}
                          className={`rounded-full px-3 py-1.5 font-medium transition ${
                            draftFilters.maxEta === eta.val
                              ? 'bg-[#F5C451] text-[#140E0A] font-bold'
                              : 'border border-white/10 bg-black/40 text-[#C9B6A2] hover:border-white/30'
                          }`}
                        >
                          {eta.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3.5 py-2 text-xs text-[#FAF3E8]">
                    <input
                      type="checkbox"
                      checked={draftFilters.openOnly}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({ ...prev, openOnly: e.target.checked }))
                      }
                      className="accent-[#34D399]"
                    />
                    Open Kitchens Only
                  </label>
                </div>

                {/* Save / Reset Actions */}
                <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#C9B6A2] transition hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveFilters}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] px-5 py-2 text-xs font-bold text-white shadow transition hover:brightness-110"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save &amp; Apply Filters
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#A6927E]">
        <span>
          Showing <strong className="text-[#FAF3E8]">{visibleRestaurants.length}</strong> of{' '}
          <strong className="text-[#FAF3E8]">{restaurants.length}</strong> kitchens in{' '}
          <strong className="text-[#F5C451]">{city}</strong>
        </span>
        <span>Click any kitchen to explore its menu</span>
      </div>

      {/* 3D Tilt Photo Restaurant Grid (Shows 6 initially, expandable to All!) */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl bg-white/5" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center">
          <div className="font-editorial text-2xl font-bold text-[#FAF3E8]">
            No kitchens match those filters
          </div>
          <p className="mt-2 text-xs text-[#A6927E]">
            Try broadening your price, rating, or dietary filter.
          </p>
          <button
            onClick={handleResetFilters}
            className="mt-4 rounded-full bg-[#FF5A1F] px-5 py-2 text-xs font-bold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {visibleRestaurants.map((r, idx) => (
              <TiltRestaurantCard
                key={r.id}
                restaurant={r}
                index={idx}
                onSelect={() => openMenu(r)}
              />
            ))}
          </div>

          {restaurants.length > INITIAL_KITCHEN_COUNT && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setShowAllKitchens((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full border border-[#F5C451]/45 bg-[#1A130F]/90 px-6 py-2.5 text-xs font-bold text-[#F5C451] shadow-lg transition hover:border-[#FF5A1F] hover:bg-[#FF5A1F]/15 hover:text-white"
              >
                {showAllKitchens ? (
                  <>
                    Show Less <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    View All {restaurants.length} Kitchens in {city} <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}

      {/* Interactive Menu Modal with Real Food Photo per Dish + View All Toggle */}
      {selectedRest && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, rotateX: 8 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="glass-panel relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Hero Cover Photo */}
            <div className="relative h-40 w-full shrink-0 overflow-hidden">
              <img
                key={selectedRest.id}
                src={getRestaurantImage(selectedRest.id, selectedRest.cuisine)}
                alt={selectedRest.name}
                decoding="async"
                onError={(e) => handleFoodImageError(e, selectedRest.cuisine, selectedRest.name)}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120E0B] via-black/55 to-black/20" />
              <button
                onClick={() => setSelectedRest(null)}
                className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/60 p-2 text-white hover:border-[#FF5A1F]"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-4 left-5 right-5">
                <div className="flex items-center gap-2">
                  <h3 className="font-editorial text-3xl font-bold text-white">
                    {selectedRest.name}
                  </h3>
                  {!selectedRest.is_open && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      <Lock className="h-3 w-3" /> CLOSED
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#E8D8C6]">
                  <span className="font-bold text-[#F5C451]">★ {selectedRest.rating}</span>
                  <span>{selectedRest.cuisine}</span>
                  <span>{selectedRest.open_hours}</span>
                  <span>~{selectedRest.estimated_eta_minutes} mins delivery</span>
                </div>
              </div>
            </div>

            {toast && (
              <div
                className={`mx-5 mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  toast.type === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-950/60 text-rose-200'
                }`}
              >
                {toast.text}
              </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {menuLoading ? (
                <div className="py-12 text-center text-sm text-[#A6927E]">Loading signature dishes...</div>
              ) : filteredMenuDishes.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#A6927E]">
                  No dishes in this kitchen match your saved filters.
                </div>
              ) : (
                <>
                  {visibleDishes.map((dish) => (
                    <div
                      key={dish.id}
                      className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-[#FF5A1F]/40"
                    >
                      <img
                        key={dish.id}
                        src={getDishImage(dish.name, selectedRest.cuisine, dish.id)}
                        alt={dish.name}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => handleFoodImageError(e, selectedRest.cuisine, dish.name)}
                        className="h-16 w-16 shrink-0 rounded-xl border border-white/10 object-cover"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-sm border ${
                              dish.veg_type === 'veg'
                                ? 'border-emerald-400 bg-emerald-400'
                                : dish.veg_type === 'egg'
                                ? 'border-amber-400 bg-amber-400'
                                : 'border-rose-500 bg-rose-500'
                            }`}
                            title={dish.veg_type}
                          />
                          <span className="text-sm font-semibold text-[#FAF3E8]">{dish.name}</span>
                          {dish.jain_friendly && (
                            <span className="rounded-full bg-[#F5C451]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F5C451]">
                              Jain
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#A6927E]">
                          <span className="font-bold text-[#FAF3E8]">₹{dish.price}</span>
                          <span>★ {dish.rating}</span>
                          <span className="inline-flex items-center gap-0.5 text-[#FF8A4C]">
                            <Flame className="h-3 w-3" /> {dish.spice_level}/5
                          </span>
                          <span>~{dish.eta_minutes}m</span>
                          {dish.allergens.length > 0 && (
                            <span className="text-rose-300">
                              Contains: {dish.allergens.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleAddDish(dish)}
                        disabled={!selectedRest.is_open}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF5A1F] px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8D7B68]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {selectedRest.is_open ? 'Add' : 'Closed'}
                      </button>
                    </div>
                  ))}

                  {filteredMenuDishes.length > INITIAL_DISH_COUNT && (
                    <div className="flex justify-center pt-3">
                      <button
                        onClick={() => setShowAllDishes((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C451]/45 bg-black/50 px-5 py-2 text-xs font-bold text-[#F5C451] transition hover:border-[#FF5A1F] hover:text-white"
                      >
                        {showAllDishes ? (
                          <>
                            Show Fewer Dishes <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            View All {filteredMenuDishes.length} Dishes <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function TiltRestaurantCard({
  restaurant,
  index,
  onSelect,
}: {
  restaurant: Restaurant;
  index: number;
  onSelect: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const theme = getCuisineTheme(restaurant.cuisine);
  const bannerImage = getRestaurantImage(restaurant.id, restaurant.cuisine);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.transform = `perspective(900px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-5px)`;
  };

  const onLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, rotateX: 6 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.25) }}
    >
      <div
        ref={cardRef}
        onClick={onSelect}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        style={{ transition: 'transform 180ms ease-out' }}
        className="group overflow-hidden rounded-3xl border border-white/10 bg-[#14100D]/90 shadow-xl hover:border-[#FF5A1F]/55 will-change-transform"
      >
        {/* Real Ultra-HD Food Photography Banner */}
        <div className="relative h-44 w-full overflow-hidden">
          <img
            key={restaurant.id}
            src={bannerImage}
            alt={restaurant.name}
            loading="lazy"
            decoding="async"
            onError={(e) => handleFoodImageError(e, restaurant.cuisine, restaurant.name)}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14100D] via-black/35 to-black/15" />

          <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between">
            <span className="rounded-full bg-black/65 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#FAF3E8] backdrop-blur-sm">
              {restaurant.cuisine}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-sm ${
                restaurant.is_open
                  ? 'bg-emerald-500/80 text-[#051b11]'
                  : 'bg-rose-500/85 text-white'
              }`}
            >
              {restaurant.is_open ? 'OPEN' : 'CLOSED'}
            </span>
          </div>

          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
            <h4 className="font-editorial text-2xl font-bold leading-tight text-white drop-shadow">
              {restaurant.name}
            </h4>
            <div className="flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-[#F5C451] backdrop-blur-sm">
              <Star className="h-3 w-3 fill-[#F5C451]" /> {restaurant.rating}
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="p-4">
          <p className="line-clamp-2 text-xs leading-relaxed text-[#C9B6A2]">
            {restaurant.description || theme.tagline}
          </p>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-[#A6927E]">
            <span className="inline-flex items-center gap-1 text-[#FAF3E8]">
              <Clock className="h-3.5 w-3.5 text-[#FF5A1F]" /> ~{restaurant.estimated_eta_minutes} mins
            </span>
            <span>Avg ₹{restaurant.avg_dish_price}</span>
            <span className="font-medium text-[#F5C451]">View Menu →</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
