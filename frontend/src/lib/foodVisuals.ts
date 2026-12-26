export interface CuisineVisual {
  image: string;
  gradient: string;
  accent: string;
  badge: string;
  tagline: string;
  glow: string;
}

export const CUISINE_VISUALS: Record<string, CuisineVisual> = {
  Biryani: {
    image: 'https://static.vecteezy.com/system/resources/thumbnails/079/653/984/small_2x/chicken-biryani-served-in-traditional-copper-bowl-with-garnish-warm-lighting-macro-detail-culinary-presentation-photo.jpg',
    gradient: 'from-[#3a1608] via-[#7c2d12] to-[#1a0b05]',
    accent: '#FF7A2F',
    badge: 'Dum Pukht · Royal',
    tagline: 'Saffron-kissed basmati & slow-cooked aromatic spice',
    glow: 'rgba(255, 122, 47, 0.35)',
  },
  'North Indian': {
    image: 'https://www.cookwithmanali.com/wp-content/uploads/2019/05/Paneer-Butter-Masala.jpg',
    gradient: 'from-[#421509] via-[#9a3412] to-[#1c0c07]',
    accent: '#F59E0B',
    badge: 'Tandoor · Mughlai',
    tagline: 'Charcoal-grilled classics & velvety butter gravies',
    glow: 'rgba(245, 158, 11, 0.35)',
  },
  'South Indian': {
    image: 'https://static.vecteezy.com/system/resources/previews/080/959/031/large_2x/masala-dosa-with-sambar-and-coconut-chutney-on-plate-photo.jpg',
    gradient: 'from-[#102a1d] via-[#1b4332] to-[#0a1711]',
    accent: '#34D399',
    badge: 'Filter Kaapi · Crisp',
    tagline: 'Golden ghee roasts, curry leaf tadka & coastal heat',
    glow: 'rgba(52, 211, 153, 0.32)',
  },
  Chinese: {
    image: 'https://tikkastotapas.com/wp-content/uploads/2021/06/IMG_8296-2-1.jpg',
    gradient: 'from-[#3b0a14] via-[#881337] to-[#18070b]',
    accent: '#FB7185',
    badge: 'Wok-Tossed · Szechuan',
    tagline: 'Smoky high-flame woks, chilli oil & crisp dim sum',
    glow: 'rgba(251, 113, 133, 0.35)',
  },
  'Street Food': {
    image: 'https://img.magnific.com/free-psd/delicious-indian-chaat-platter-with-dahi-puri-pomegranate_84443-71369.jpg?semt=ais_hybrid&w=740&q=80',
    gradient: 'from-[#3d2305] via-[#a16207] to-[#1a1004]',
    accent: '#FACC15',
    badge: 'Chaat · Mumbai-Delhi',
    tagline: 'Tangy tamarind, crunchy sev & fiery roadside icons',
    glow: 'rgba(250, 204, 21, 0.35)',
  },
  Seafood: {
    image: 'https://maunikagowardhan.co.uk/wp-content/uploads/2016/01/Keralan-Prawn-Curry-scaled.jpg',
    gradient: 'from-[#08263a] via-[#0e7490] to-[#06131d]',
    accent: '#38BDF8',
    badge: 'Coastal · Fresh Catch',
    tagline: 'Malabar coconut curries & Konkan masala grills',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  Desserts: {
    image: 'https://thali.blog/wp-content/uploads/2020/11/IMG_5671_jpg-scaled.jpg',
    gradient: 'from-[#2e1036] via-[#701a75] to-[#16071a]',
    accent: '#E879F9',
    badge: 'Artisanal · Mithai',
    tagline: 'Warm saffron rabri, molten chocolate & pistachio kulfi',
    glow: 'rgba(232, 121, 249, 0.35)',
  },
  Healthy: {
    image: 'https://indischwindisch.com/wp-content/uploads/2022/02/Paneer-and-quinoa-salad.jpg',
    gradient: 'from-[#0f291e] via-[#15803d] to-[#08150f]',
    accent: '#4ADE80',
    badge: 'Macro-Balanced · Fresh',
    tagline: 'Cold-pressed bowls, superfood salads & clean protein',
    glow: 'rgba(74, 222, 128, 0.32)',
  },
};

export const HERO_FOOD_PLATES = [
  {
    title: 'Hyderabadi Dum Biryani',
    subtitle: 'Saffron Basmati · Slow-Cooked',
    cuisine: 'Biryani',
    image: CUISINE_VISUALS.Biryani.image,
  },
  {
    title: 'Mysore Masala Dosa',
    subtitle: 'Golden Ghee Roast · Sambar',
    cuisine: 'South Indian',
    image: CUISINE_VISUALS['South Indian'].image,
  },
  {
    title: 'Paneer Butter Masala',
    subtitle: 'Velvety Makhani · Garlic Naan',
    cuisine: 'North Indian',
    image: CUISINE_VISUALS['North Indian'].image,
  },
  {
    title: 'Schezwan Wok Noodles',
    subtitle: 'Smoky Chilli Paneer · Sesame',
    cuisine: 'Chinese',
    image: CUISINE_VISUALS.Chinese.image,
  },
  {
    title: 'Malabar Prawn Curry',
    subtitle: 'Coastal Spice · Curry Leaves',
    cuisine: 'Seafood',
    image: CUISINE_VISUALS.Seafood.image,
  },
  {
    title: 'Gulab Jamun & Brownie',
    subtitle: 'Warm Saffron · Molten Cocoa',
    cuisine: 'Desserts',
    image: CUISINE_VISUALS.Desserts.image,
  },
  {
    title: 'Tangy Chaat Platter',
    subtitle: 'Dahi Puri · Tamarind Crunch',
    cuisine: 'Street Food',
    image: CUISINE_VISUALS['Street Food'].image,
  },
  {
    title: 'Paneer Quinoa Bowl',
    subtitle: 'High-Protein · Fresh Herbs',
    cuisine: 'Healthy',
    image: CUISINE_VISUALS.Healthy.image,
  },
];

export function getCuisineTheme(cuisine: string): CuisineVisual {
  return CUISINE_VISUALS[cuisine] || CUISINE_VISUALS['North Indian'];
}

export function getDishImage(dishName: string, fallbackCuisine = 'North Indian'): string {
  const lower = dishName.toLowerCase();
  if (/biryani|pulao|rice/.test(lower) && !/fried rice/.test(lower)) return CUISINE_VISUALS.Biryani.image;
  if (/dosa|idli|vada|upma|uttapam|chettinad|sambar/.test(lower)) return CUISINE_VISUALS['South Indian'].image;
  if (/noodle|fried rice|manchurian|chilli|kung pao|schezwan/.test(lower)) return CUISINE_VISUALS.Chinese.image;
  if (/prawn|fish|crab|seafood|lobster/.test(lower)) return CUISINE_VISUALS.Seafood.image;
  if (/puri|chaat|pav bhaji|dabeli|bhel|samosa|roll/.test(lower)) return CUISINE_VISUALS['Street Food'].image;
  if (/jamun|brownie|rasmalai|custard|chikki|kulfi|dessert|cake|halwa/.test(lower)) return CUISINE_VISUALS.Desserts.image;
  if (/salad|quinoa|millet|bowl|khichdi/.test(lower)) return CUISINE_VISUALS.Healthy.image;
  if (/paneer|butter chicken|dal|paratha|bhature|rogan|kadai|naan/.test(lower)) return CUISINE_VISUALS['North Indian'].image;
  return getCuisineTheme(fallbackCuisine).image;
}

export const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'] as const;

export const ALLERGENS = [
  { id: 'peanut', label: 'Peanuts' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'gluten', label: 'Gluten' },
  { id: 'soy', label: 'Soy' },
  { id: 'egg', label: 'Egg' },
  { id: 'shellfish', label: 'Shellfish' },
  { id: 'tree_nut', label: 'Tree Nuts' },
] as const;

const DYNAMIC_CRAVING_POOL = [
  'Order something spicy under ₹300 in 30 minutes',
  'Crispy Mysore masala dosa with hot sambar under ₹250',
  'Get me a light Jain lunch without onion or garlic',
  'Kuch chatpata veg mangwa do under ₹300',
  'Hyderabadi biryani for two under ₹600',
  'High-protein healthy quinoa bowl with no peanuts',
  'Smoky Schezwan noodles and chilli paneer combo',
  'Velvety paneer butter masala with garlic naan',
  'Warm gulab jamun or chocolate brownie under ₹180',
  'Kuch teekha North Indian dinner suggest karo',
  'Coastal prawn curry with rice under ₹450',
  'Quick evening chaat like pav bhaji or pani puri',
  'Comforting dal makhani and jeera rice in 35 mins',
  'Best-rated 4.5+ star South Indian breakfast nearby',
  'Dairy-free vegetarian meal under ₹350',
  'Mild, kid-friendly Chinese fried rice under ₹300',
  'Order 6 paneer biryanis for a team lunch',
  'Low-spice healthy khichdi or salad bowl',
  'Crispy chole bhature and sweet lassi craving',
  'Late-night spicy street food under ₹220',
  'Surprise me with something royal and aromatic',
  'Light idli sambar combo that arrives super fast',
  'Gluten-free spicy curry from a top-rated kitchen',
  'Sweet rasmalai and warm mithai box for guests',
];

/**
 * Picks a fresh, non-repeating random batch of suggestions on every page load / refresh.
 */
export function getFreshSuggestions(count: number, storageKey: string): string[] {
  let previous: string[] = [];
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (raw) previous = JSON.parse(raw);
  } catch {
    // ignore storage errors
  }

  const freshPool = DYNAMIC_CRAVING_POOL.filter((item) => !previous.includes(item));
  const source = freshPool.length >= count ? [...freshPool] : [...DYNAMIC_CRAVING_POOL];

  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }

  const picked = source.slice(0, count);
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(picked));
  } catch {
    // ignore storage errors
  }
  return picked;
}

export function getTimeOfDayGreeting(city: string): { title: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 11) {
    return {
      title: `Good Morning, ${city}`,
      subtitle: 'Crisp masala dosas, hot filter coffee, and fresh bowls delivered to your door.',
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      title: `Lunchtime Cravings in ${city}`,
      subtitle: 'Royal dum biryani, tandoori platters, and express bowls from top kitchens.',
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      title: `Evening Bites in ${city}`,
      subtitle: 'Tangy chaat, smoky wok noodles, and warm desserts delivered fast.',
    };
  }
  return {
    title: `Tonight's Feast in ${city}`,
    subtitle: 'Slow-cooked curries, royal biryanis, and artisanal desserts from 120 curated kitchens.',
  };
}
