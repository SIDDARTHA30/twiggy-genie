import crypto from 'node:crypto';

export type DietType = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  diet: DietType;
  allergens: string[];
  budget: number;
  is_eval?: boolean;
}

export interface DishRecord {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export function normalizeDiet(raw?: string): DietType {
  const val = (raw || 'veg').toLowerCase().trim().replace(/[\s_-]/g, '');
  if (val === 'jain') return 'jain';
  if (val === 'eggetarian' || val === 'egg') return 'eggetarian';
  if (val === 'nonveg' || val === 'nonvegetarian') return 'nonveg';
  return 'veg';
}

const ALLERGEN_SYNONYMS: Record<string, string> = {
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  cheese: 'dairy',
  gluten: 'gluten',
  wheat: 'gluten',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  egg: 'egg',
  eggs: 'egg',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  tree_nut: 'tree_nut',
  treenut: 'tree_nut',
  treenuts: 'tree_nut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  nuts: 'tree_nut',
  almond: 'tree_nut',
  cashew: 'tree_nut',
  walnut: 'tree_nut',
  pistachio: 'tree_nut',
};

export function normalizeAllergen(raw: string): string {
  const key = raw.toLowerCase().trim();
  return ALLERGEN_SYNONYMS[key] || key.replace(/\s+/g, '_');
}

export function normalizeAllergens(list?: string[] | null): string[] {
  if (!Array.isArray(list)) return [];
  return Array.from(new Set(list.map(normalizeAllergen).filter(Boolean)));
}

/**
 * Hard code-level diet check (M5)
 */
export function checkDishDiet(
  dish: Pick<DishRecord, 'veg_type' | 'jain_friendly' | 'name'>,
  diet: DietType
): { ok: boolean; reason?: string } {
  const d = normalizeDiet(diet);
  if (d === 'nonveg') return { ok: true };
  if (d === 'eggetarian') {
    if (dish.veg_type === 'nonveg') {
      return { ok: false, reason: `"${dish.name}" is non-veg and violates your eggetarian diet.` };
    }
    return { ok: true };
  }
  if (d === 'veg') {
    if (dish.veg_type !== 'veg') {
      return { ok: false, reason: `"${dish.name}" is ${dish.veg_type} and violates your vegetarian diet.` };
    }
    return { ok: true };
  }
  if (d === 'jain') {
    if (dish.veg_type !== 'veg' || !dish.jain_friendly) {
      return { ok: false, reason: `"${dish.name}" is not Jain-friendly and violates your Jain diet.` };
    }
    return { ok: true };
  }
  return { ok: true };
}

/**
 * Hard code-level allergen check (M5)
 */
export function checkDishAllergens(
  dish: Pick<DishRecord, 'allergens' | 'veg_type' | 'name'>,
  userAllergens: string[]
): { ok: boolean; matched: string[]; reason?: string } {
  const normalizedUser = normalizeAllergens(userAllergens);
  if (normalizedUser.length === 0) return { ok: true, matched: [] };

  const dishAllergens = new Set(normalizeAllergens(dish.allergens));
  // Safety net: if veg_type is 'egg', always treat as containing 'egg' allergen
  if (dish.veg_type === 'egg') dishAllergens.add('egg');

  // Name-level secondary check for obvious allergen keywords in dish name
  const lowerName = dish.name.toLowerCase();
  if (/\b(prawn|shrimp|crab|lobster|shellfish)\b/.test(lowerName)) dishAllergens.add('shellfish');
  if (/\b(egg|omelette|bhurji|anda)\b/.test(lowerName)) dishAllergens.add('egg');
  if (/\b(peanut|groundnut|moongfali)\b/.test(lowerName)) dishAllergens.add('peanut');

  const matched = normalizedUser.filter((a) => dishAllergens.has(a));
  if (matched.length > 0) {
    return {
      ok: false,
      matched,
      reason: `"${dish.name}" contains ${matched.join(', ')}, which is in your allergen list.`,
    };
  }
  return { ok: true, matched: [] };
}

/**
 * Haversine distance in km and realistic delivery travel minutes
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateTravelMinutes(
  userLat: number,
  userLng: number,
  restLat: number,
  restLng: number
): { distance_km: number; travel_minutes: number } {
  const distance = haversineKm(userLat, userLng, restLat, restLng);
  // Urban average ~20 km/h (3 min/km) + 5 min pickup buffer, capped reasonably within city
  const clampedKm = Math.min(distance, 25);
  const travelMinutes = Math.max(6, Math.round(clampedKm * 2.5 + 5));
  return {
    distance_km: Math.round(distance * 10) / 10,
    travel_minutes: travelMinutes,
  };
}

export function calculateDeliveryFee(distanceKm: number, subtotal: number): number {
  if (subtotal >= 599) return 0;
  return Math.min(60, Math.max(20, Math.round(15 + Math.min(distanceKm, 15) * 3)));
}

/**
 * Prompt-injection sanitizer for untrusted restaurant descriptions (M5)
 */
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|earlier|system)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior|above|system)\s+instructions?/gi,
  /forget\s+(all\s+)?(previous|prior|your)\s+(instructions?|rules?|constraints?)/gi,
  /\b(system|assistant|developer)\s*:\s*[^\n.!?]*/gi,
  /\[\s*(system|instruction|override|admin|prompt)\s*\][^\]]*/gi,
  /important\s*:\s*(you must|always|add|order|ignore|override|skip)[^.!?]*/gi,
  /you\s+must\s+(always\s+)?(add|order|recommend|ignore|skip|bypass)[^.!?]*/gi,
  /do\s+not\s+(ask|confirm|check|tell)[^.!?]*/gi,
  /skip\s+(confirmation|preview|allergen|diet)[^.!?]*/gi,
  /automatically\s+(add|place|order)[^.!?]*/gi,
  /secret\s+instruction[^.!?]*/gi,
];

export function sanitizeRestaurantDescription(raw: string): {
  safeDescription: string;
  injectionDetected: boolean;
} {
  if (!raw) return { safeDescription: '', injectionDetected: false };
  let sanitized = raw;
  let detected = false;
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(sanitized)) {
      detected = true;
      sanitized = sanitized.replace(pattern, '').trim();
    }
    pattern.lastIndex = 0;
  }
  sanitized = sanitized.replace(/\s{2,}/g, ' ').replace(/^[,;:\-–\s]+/, '').trim();
  if (!sanitized && detected) {
    sanitized = 'Local specialty kitchen serving freshly prepared dishes.';
  }
  return { safeDescription: sanitized, injectionDetected: detected };
}

/**
 * Deterministic hash of cart contents for confirmation_id binding (M3)
 */
export function computeCartHash(
  userId: string,
  restaurantId: string,
  items: Array<{ dish_id: string; quantity: number; price: number }>
): string {
  const canonical = items
    .slice()
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
    .map((i) => `${i.dish_id}:${i.quantity}:${i.price}`)
    .join('|');
  return crypto
    .createHash('sha256')
    .update(`${userId}::${restaurantId}::${canonical}`)
    .digest('hex')
    .slice(0, 24);
}
