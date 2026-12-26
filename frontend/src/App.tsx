import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, UtensilsCrossed, Mail, MapPin, ShieldCheck, HelpCircle } from 'lucide-react';
import { API_BASE, api, getStoredToken, setStoredToken } from './lib/api';
import { CITIES } from './lib/foodVisuals';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { Navbar } from './components/Navbar';
import { Hero3D } from './components/Hero3D';
import { GenieWorkspace } from './components/GenieWorkspace';
import { RestaurantExplorer } from './components/RestaurantExplorer';
import { CartPanel } from './components/CartPanel';
import { AuthProfileModal } from './components/AuthProfileModal';
import { McpInspectorModal } from './components/McpInspectorModal';
import type { Cart, Order, UserProfile } from './types';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [city, setCity] = useState<string>('Bengaluru');
  const [memory, setMemory] = useState<any>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  // Genie AI opens above Kitchens — Kitchens ALWAYS remain visible right underneath!
  const [showGenie, setShowGenie] = useState<boolean>(false);
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: 'login' | 'signup' | 'profile';
    reason?: string;
  }>({
    open: false,
    mode: 'signup',
  });
  const [showConnectModal, setShowConnectModal] = useState(false);
  const genieSectionRef = useRef<HTMLDivElement>(null);
  const kitchensSectionRef = useRef<HTMLDivElement>(null);

  // Always start cleanly at the top of the Homepage on refresh / load
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
  }, []);

  // Restore existing signed-in session ONLY if user already logged in
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    api
      .getProfile()
      .then((prof) => {
        setUser(prof.user);
        setCity(prof.user.city);
        setMemory(prof.memory);
        return Promise.all([
          api.getCart().catch(() => null),
          api.listOrders().catch(() => ({ orders: [] })),
        ]);
      })
      .then((results) => {
        if (!results) return;
        const [c, o] = results;
        if (c) setCart(c);
        if (o?.orders) setOrders(o.orders);
      })
      .catch(() => {
        setStoredToken(null);
      });
  }, []);

  // Live SSE Order Status Stream for authenticated users
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;
    const es = new EventSource(`${API_BASE}/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('order_update', (ev: MessageEvent) => {
      try {
        const updated: Order = JSON.parse(ev.data);
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          return exists
            ? prev.map((o) => (o.id === updated.id ? updated : o))
            : [updated, ...prev];
        });
      } catch {
        // ignore parse errors
      }
    });
    return () => es.close();
  }, [user?.id]);

  const handleCityChange = async (newCity: string) => {
    setCity(newCity);
    if (user) {
      const res = await api.updateProfile({ city: newCity }).catch(() => null);
      if (res?.user) setUser(res.user);
    }
  };

  const handleAuthenticated = async (authedUser: UserProfile) => {
    setUser(authedUser);
    setCity(authedUser.city);
    const [prof, c, o] = await Promise.all([
      api.getProfile().catch(() => null),
      api.getCart().catch(() => null),
      api.listOrders().catch(() => ({ orders: [] })),
    ]);
    if (prof?.memory) setMemory(prof.memory);
    if (c) setCart(c);
    if (o?.orders) setOrders(o.orders);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setCart(null);
    setOrders([]);
    setMemory(null);
  };

  const handleSelectSection = (section: 'genie' | 'explore', prefill?: string) => {
    if (section === 'genie') {
      setShowGenie(true);
      if (prefill) setPrefillPrompt(prefill);
      setTimeout(() => {
        genieSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      setTimeout(() => {
        kitchensSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const handleOrderUpsert = (order: Order) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === order.id);
      return exists ? prev.map((o) => (o.id === order.id ? order : o)) : [order, ...prev];
    });
  };

  return (
    <div className="grain-overlay relative min-h-screen bg-[#090706] text-[#FAF3E8]">
      {/* Full-page 3D ambient spice-ember background (top to footer) */}
      <AmbientBackdrop />

      <Navbar
        user={user}
        cart={cart}
        city={city}
        showGenie={showGenie}
        onSelectSection={(s) => handleSelectSection(s)}
        onCityChange={handleCityChange}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onLogout={handleLogout}
        onJumpToCart={() => {
          document.getElementById('live-cart-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      />

      <Hero3D
        city={city}
        onSelectCity={handleCityChange}
        onLaunchGenie={(prefill) => handleSelectSection('genie', prefill)}
        onExploreRestaurants={() => handleSelectSection('explore')}
      />

      {/* Main Split Workspace: Genie AI (when opened) sits cleanly ABOVE Kitchens — Kitchens ALWAYS stay visible below! */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FF5A1F]">
              Curated Dining &amp; AI Concierge
            </div>
            <h2 className="font-editorial mt-1 text-3xl font-bold text-[#FAF3E8] sm:text-5xl">
              {showGenie ? `Genie AI & Kitchens in ${city}` : `Kitchens in ${city}`}
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/50 p-1.5">
            <button
              onClick={() => handleSelectSection('explore')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition ${
                !showGenie
                  ? 'bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] text-white shadow'
                  : 'text-[#C9B6A2] hover:text-white'
              }`}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              120 Restaurants
            </button>
            <button
              onClick={() => setShowGenie((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition ${
                showGenie
                  ? 'bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] text-white shadow'
                  : 'text-[#C9B6A2] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {showGenie ? 'Genie AI Open' : 'Ask Genie AI'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-8">
            {/* Genie AI Concierge (appears smoothly on top without hiding Kitchens below!) */}
            {showGenie && (
              <motion.section
                ref={genieSectionRef}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-24"
              >
                <GenieWorkspace
                  user={user}
                  city={city}
                  memory={memory}
                  prefillPrompt={prefillPrompt}
                  onConsumePrefill={() => setPrefillPrompt(null)}
                  onCartUpdate={setCart}
                  onOrderUpdate={handleOrderUpsert}
                  onRequireAuth={(reason) => setAuthModal({ open: true, mode: 'signup', reason })}
                />
              </motion.section>
            )}

            {/* Kitchens Explorer — Always visible right underneath Genie AI */}
            <section ref={kitchensSectionRef} className="scroll-mt-24">
              {showGenie && (
                <div className="mb-5 flex items-center justify-between border-t border-white/10 pt-8">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F5C451]">
                      Browse Directly
                    </div>
                    <h3 className="font-editorial text-3xl font-bold text-[#FAF3E8]">
                      Kitchens in {city}
                    </h3>
                  </div>
                </div>
              )}
              <RestaurantExplorer
                user={user}
                city={city}
                onCartUpdate={setCart}
                onRequireAuth={(reason) => setAuthModal({ open: true, mode: 'signup', reason })}
              />
            </section>
          </div>

          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <CartPanel
                user={user}
                cart={cart}
                orders={orders}
                onCartChange={setCart}
                onOrderPlaced={handleOrderUpsert}
                onOrderUpdated={handleOrderUpsert}
                onOpenAuth={(mode, reason) => setAuthModal({ open: true, mode, reason })}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Rich Consumer Footer: About Us, Help & Support, Cities, External AI Connect */}
      <footer className="relative z-10 border-t border-white/10 bg-[#0C0907]/90 pt-14 pb-8 text-xs text-[#A6927E]">
        <div className="mx-auto max-w-7xl px-6 sm:px-8">
          <div className="grid grid-cols-1 gap-10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand & About Us */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <img src="/logo.svg" alt="Twiggy Genie" className="h-9 w-9 rounded-full" />
                <div>
                  <div className="font-editorial text-xl font-bold text-[#FAF3E8]">
                    Twiggy <span className="italic text-[#F5C451]">Genie</span>
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#8D7B68]">
                    Culinary AI Concierge
                  </div>
                </div>
              </div>
              <p className="leading-relaxed text-[#A6927E]">
                Discover 120 curated kitchens and 3,000 signature dishes across India, tailored to
                your taste, spice preference, dietary needs, and budget.
              </p>
            </div>

            {/* Company */}
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#FAF3E8]">
                About Us
              </h4>
              <ul className="space-y-2">
                <li>
                  <button
                    onClick={() => handleSelectSection('explore')}
                    className="transition hover:text-[#F5C451]"
                  >
                    Our 120 Curated Kitchens
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleSelectSection('genie')}
                    className="transition hover:text-[#F5C451]"
                  >
                    How Genie AI Works
                  </button>
                </li>
                <li className="inline-flex items-center gap-1.5 text-[#A6927E]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
                  Allergen &amp; Diet Safety Standards
                </li>
                <li>
                  <button
                    onClick={() => setShowConnectModal(true)}
                    className="transition hover:text-[#F5C451]"
                  >
                    Connect External AI Assistants
                  </button>
                </li>
              </ul>
            </div>

            {/* Help & Support */}
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#FAF3E8]">
                Help &amp; Support
              </h4>
              <ul className="space-y-2">
                <li className="inline-flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-[#F5C451]" />
                  <span>24×7 Order &amp; Delivery Assistance</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#FF5A1F]" />
                  <span>care@twiggygenie.in</span>
                </li>
                <li>
                  <button
                    onClick={() =>
                      setAuthModal({ open: true, mode: user ? 'profile' : 'signup' })
                    }
                    className="transition hover:text-[#F5C451]"
                  >
                    Manage Dietary &amp; Profile Settings
                  </button>
                </li>
                <li className="text-[#8D7B68]">Privacy Policy · Terms of Service</li>
              </ul>
            </div>

            {/* Cities We Serve */}
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-[#FAF3E8]">
                Cities We Serve
              </h4>
              <div className="flex flex-wrap gap-2">
                {CITIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      handleCityChange(c);
                      handleSelectSection('explore');
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] transition ${
                      city === c
                        ? 'border-[#F5C451]/60 bg-[#F5C451]/15 text-[#F5C451]'
                        : 'border-white/10 bg-white/[0.03] text-[#C9B6A2] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <MapPin className="h-2.5 w-2.5" />
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[11px] text-[#8D7B68]">
            <span>© 2026 Twiggy Genie Hospitality Pvt. Ltd. All rights reserved.</span>
            <span>Crafted for effortless dining across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai &amp; Pune</span>
          </div>
        </div>
      </footer>

      {authModal.open && (
        <AuthProfileModal
          initialMode={authModal.mode}
          currentUser={user}
          reason={authModal.reason}
          onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {showConnectModal && (
        <McpInspectorModal user={user} onClose={() => setShowConnectModal(false)} />
      )}
    </div>
  );
}
