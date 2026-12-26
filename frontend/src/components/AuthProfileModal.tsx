import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, UserPlus, LogIn, Sparkles, Settings, Check } from 'lucide-react';
import { api, setStoredToken } from '../lib/api';
import { ALLERGENS, CITIES, HERO_FOOD_PLATES } from '../lib/foodVisuals';
import type { DietType, UserProfile } from '../types';

interface AuthProfileModalProps {
  initialMode: 'login' | 'signup' | 'profile';
  currentUser?: UserProfile | null;
  reason?: string;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

function getStoredPhone(userId?: string): string {
  if (!userId) return '';
  try {
    return localStorage.getItem(`twiggy_phone_${userId}`) || '';
  } catch {
    return '';
  }
}

function saveStoredPhone(userId: string, phone: string) {
  try {
    localStorage.setItem(`twiggy_phone_${userId}`, phone);
  } catch {
    // ignore storage errors
  }
}

export function AuthProfileModal({
  initialMode,
  currentUser,
  reason,
  onClose,
  onAuthenticated,
}: AuthProfileModalProps) {
  const isProfileEdit = initialMode === 'profile' && Boolean(currentUser);
  const [mode, setMode] = useState<'login' | 'signup' | 'profile'>(
    isProfileEdit ? 'profile' : initialMode === 'profile' ? 'signup' : initialMode
  );
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(() => getStoredPhone(currentUser?.id));
  const [password, setPassword] = useState('');
  const [city, setCity] = useState(currentUser?.city || 'Bengaluru');
  const [address, setAddress] = useState(currentUser?.address || '12th Main, Indiranagar, Bengaluru');
  const [diet, setDiet] = useState<DietType>(currentUser?.diet || 'veg');
  const [allergens, setAllergens] = useState<string[]>(currentUser?.allergens || []);
  const [budget, setBudget] = useState<number>(currentUser?.budget || 500);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergen = (id: string) => {
    setAllergens((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      if (mode === 'profile' && currentUser) {
        const res = await api.updateProfile({ name, city, address, diet, allergens, budget });
        if (phone.trim()) saveStoredPhone(currentUser.id, phone.trim());
        onAuthenticated(res.user);
        setSavedNotice(true);
        setTimeout(() => onClose(), 650);
      } else if (mode === 'login') {
        const res = await api.login(email, password);
        setStoredToken(res.token);
        onAuthenticated(res.user);
        onClose();
      } else {
        const res = await api.signup({ name, email, password, city, address, diet, allergens, budget });
        setStoredToken(res.token);
        if (phone.trim()) saveStoredPhone(res.user.id, phone.trim());
        onAuthenticated(res.user);
        onClose();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      style={{ perspective: 1000 }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotateX: 14, y: 24 }}
        animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, rotateX: -10 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        className="glass-panel relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-3xl md:grid-cols-12"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-20 rounded-full border border-white/15 bg-black/60 p-2 text-[#FAF3E8] hover:border-[#FF5A1F]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left 3D Animated Culinary Showcase Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#2B1208] via-[#170B06] to-[#090706] p-6 md:col-span-5 md:flex">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5A1F]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#F5C451]">
              <Sparkles className="h-3 w-3" /> Twiggy Genie
            </div>
            <h3 className="font-editorial mt-3 text-3xl font-bold leading-tight text-white">
              {mode === 'profile' ? 'Your Dining Preferences.' : 'Your Table Is Almost Ready.'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#D8C7B4]">
              {mode === 'profile'
                ? 'Update your diet, allergies, phone number, delivery address, and default budget anytime — Genie AI adapts instantly.'
                : 'Sign up or log in to unlock personalized Genie AI ordering, live delivery tracking, and your private cart.'}
            </p>
          </div>

          <div className="relative my-6 h-48">
            <motion.img
              src={HERO_FOOD_PLATES[0].image}
              alt="Biryani"
              animate={{ y: [0, -10, 0], rotate: [-2, 2, -2] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-2 top-2 h-32 w-32 rounded-full border-2 border-[#F5C451]/60 object-cover shadow-2xl"
            />
            <motion.img
              src={HERO_FOOD_PLATES[2].image}
              alt="Paneer"
              animate={{ y: [0, 10, 0], rotate: [2, -2, 2] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute bottom-0 right-2 h-28 w-28 rounded-2xl border border-white/20 object-cover shadow-2xl"
            />
          </div>

          <div className="text-[11px] text-[#A6927E]">
            120 Kitchens · 3,000 Dishes · 6 Indian Cities
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="max-h-[88vh] overflow-y-auto p-6 md:col-span-7">
          {reason && (
            <div className="mb-3 rounded-2xl border border-[#F5C451]/35 bg-[#2A1D0E]/70 px-3.5 py-2 text-xs text-[#F5C451]">
              {reason}
            </div>
          )}

          {/* Mode Header or Login/Signup Switcher */}
          {mode === 'profile' ? (
            <div className="flex items-center gap-2 text-sm font-bold text-[#FAF3E8]">
              <Settings className="h-4 w-4 text-[#F5C451]" />
              Profile &amp; Dietary Settings
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  mode === 'login' ? 'bg-[#FF5A1F] text-white' : 'border border-white/10 text-[#C9B6A2]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" /> Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  mode === 'signup' ? 'bg-[#FF5A1F] text-white' : 'border border-white/10 text-[#C9B6A2]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" /> Sign Up
              </button>
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/60 p-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="mt-3 inline-flex w-full items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-2.5 text-xs text-emerald-200">
              <Check className="h-4 w-4 text-emerald-400" />
              Profile preferences saved!
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
            {(mode === 'signup' || mode === 'profile') && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[#A6927E]">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#A6927E]">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                  />
                </div>
              </div>
            )}

            <div className={`grid grid-cols-1 gap-3 ${mode === 'profile' ? '' : 'sm:grid-cols-2'}`}>
              <div>
                <label className="mb-1 block text-[#A6927E]">Email</label>
                <input
                  type="email"
                  required
                  disabled={mode === 'profile'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F] disabled:opacity-60"
                />
              </div>
              {mode !== 'profile' && (
                <div>
                  <label className="mb-1 block text-[#A6927E]">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                  />
                </div>
              )}
            </div>

            {(mode === 'signup' || mode === 'profile') && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[#A6927E]">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#14100D] px-3 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[#A6927E]">Default Budget (₹)</label>
                    <input
                      type="number"
                      min={100}
                      max={10000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[#A6927E]">Delivery Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-sm text-[#FAF3E8] outline-none focus:border-[#FF5A1F]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[#A6927E]">Diet Preference</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['veg', 'jain', 'eggetarian', 'nonveg'] as DietType[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDiet(d)}
                        className={`rounded-xl border py-1.5 text-center font-semibold capitalize transition ${
                          diet === d
                            ? 'border-[#34D399] bg-[#34D399]/20 text-[#6EE7B7]'
                            : 'border-white/10 bg-black/30 text-[#C9B6A2]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[#A6927E]">Allergies (Optional)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGENS.map((a) => {
                      const active = allergens.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleAllergen(a.id)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                              : 'border-white/10 bg-black/30 text-[#A6927E] hover:text-white'
                          }`}
                        >
                          {active ? '✕ ' : '+ '}
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-2 w-full rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#E63E00] py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : mode === 'profile'
                ? 'Save Profile Settings'
                : mode === 'login'
                ? 'Log In & Start Ordering'
                : 'Create Account & Start Ordering'}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
