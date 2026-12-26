import { Sparkles, ShoppingBag, UtensilsCrossed, LogIn, UserPlus, LogOut, Settings } from 'lucide-react';
import type { Cart, UserProfile } from '../types';
import { CITIES } from '../lib/foodVisuals';

interface NavbarProps {
  user: UserProfile | null;
  cart: Cart | null;
  city: string;
  showGenie: boolean;
  onSelectSection: (section: 'genie' | 'explore') => void;
  onCityChange: (city: string) => void;
  onOpenAuth: (mode: 'login' | 'signup' | 'profile') => void;
  onLogout: () => void;
  onJumpToCart: () => void;
}

export function Navbar({
  user,
  cart,
  city,
  showGenie,
  onSelectSection,
  onCityChange,
  onOpenAuth,
  onLogout,
  onJumpToCart,
}: NavbarProps) {
  const itemCount = cart?.items?.reduce((s, i) => s + i.quantity, 0) || 0;

  // Always return to the very top of the Homepage and refresh cleanly
  const handleGoHomeAndRefresh = () => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);
    window.location.href = `${window.location.origin}/`;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 py-3.5 sm:px-8">
      <div className="glass-panel navbar-moonlight-ring mx-auto flex max-w-7xl items-center justify-between rounded-full px-4 py-2.5 sm:px-6">
        {/* Brand — Bespoke logo matching tab favicon; clicking always returns to Homepage top & refreshes */}
        <button
          onClick={handleGoHomeAndRefresh}
          title="Back to Home & Refresh"
          className="group flex items-center gap-2.5 text-left transition-transform active:scale-95"
        >
          <img
            src="/logo.svg"
            alt="Twiggy Genie Logo"
            className="h-10 w-10 rounded-full shadow-[0_0_16px_rgba(255,90,31,0.3)] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-6"
          />
          <div>
            <div className="font-editorial text-xl font-bold leading-none tracking-tight text-[#FAF3E8]">
              Twiggy <span className="italic text-[#F5C451]">Genie</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#A6927E]">
              Culinary AI Concierge
            </div>
          </div>
        </button>

        {/* Center Navigation */}
        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1 md:flex">
          <button
            onClick={() => onSelectSection('genie')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              showGenie
                ? 'bg-[#FF5A1F] text-white shadow'
                : 'text-[#C9B6A2] hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask Genie
          </button>
          <button
            onClick={() => onSelectSection('explore')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              !showGenie
                ? 'bg-[#FF5A1F] text-white shadow'
                : 'text-[#C9B6A2] hover:text-white'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            120 Restaurants
          </button>
        </nav>

        {/* Right Controls: City + Login/Sign Up OR Profile Settings + Cart */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <select
            aria-label="Select City"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            className="hidden rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-medium text-[#FAF3E8] outline-none transition hover:border-[#F5C451]/60 sm:block"
          >
            {CITIES.map((c) => (
              <option key={c} value={c} className="bg-[#14100D] text-[#FAF3E8]">
                {c}
              </option>
            ))}
          </select>

          {!user ? (
            <>
              <button
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[#FAF3E8] transition hover:border-[#F5C451]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Log In
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] px-4 py-1.5 text-xs font-bold text-white shadow transition hover:brightness-110"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign Up
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onOpenAuth('profile')}
                title="Profile & Dietary Settings"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C451]/35 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F5C451] transition hover:border-[#F5C451] hover:bg-[#F5C451]/15"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
              </button>
              <button
                onClick={onLogout}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#C9B6A2] transition hover:border-rose-400 hover:text-rose-300"
                title="Log Out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={onJumpToCart}
                className="relative inline-flex items-center gap-1.5 rounded-full bg-[#FAF3E8] px-3.5 py-1.5 text-xs font-bold text-[#090706] transition hover:bg-[#F5C451]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{itemCount > 0 ? `₹${cart?.total || 0}` : 'Cart'}</span>
                {itemCount > 0 && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5A1F] text-[10px] font-bold text-white">
                    {itemCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
