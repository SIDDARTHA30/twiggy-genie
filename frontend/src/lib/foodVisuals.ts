import type { SyntheticEvent } from 'react';

const pexels = (id: number, width = 900) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

export interface CuisineVisual {
  image: string;
  gallery: string[];
  gradient: string;
  accent: string;
  badge: string;
  tagline: string;
  glow: string;
}

export const CUISINE_VISUALS: Record<string, CuisineVisual> = {
  Biryani: {
    image: pexels(33430560),
    gallery: [
      pexels(33430560), // Chicken biryani with cashews and fried onions
      pexels(35539325), // Indian biryani with crispy papadum
      pexels(37883423), // Chicken biryani with whole cardamom & spices
      pexels(34159111), // Traditional biryani in clay pot with sides
      pexels(35287413), // Aromatic biryani in ceramic bowl with coriander
      pexels(33947401), // Dum-cooked biryani in handi clay pot
      pexels(35071812), // Egg & chicken biryani platter with sides
    ],
    gradient: 'from-[#3a1608] via-[#7c2d12] to-[#1a0b05]',
    accent: '#FF7A2F',
    badge: 'Dum Pukht · Royal',
    tagline: 'Saffron-kissed basmati & slow-cooked aromatic spice',
    glow: 'rgba(255, 122, 47, 0.35)',
  },
  'North Indian': {
    image: pexels(40262819),
    gallery: [
      pexels(40262819), // Butter chicken with naan bread
      pexels(36460902), // Paneer curry in clay bowl
      pexels(28674559), // Assorted paneer tikka in rich gravy
      pexels(37182517), // Dal makhani with butter naan
      pexels(30203309), // Rogan josh surrounded by mixed spices
      pexels(11818239), // Chole bhature meal
      pexels(31150262), // Paratha with curry and mint chutney
    ],
    gradient: 'from-[#421509] via-[#9a3412] to-[#1c0c07]',
    accent: '#F59E0B',
    badge: 'Tandoor · Mughlai',
    tagline: 'Charcoal-grilled classics & velvety butter gravies',
    glow: 'rgba(245, 158, 11, 0.35)',
  },
  'South Indian': {
    image: pexels(20422129),
    gallery: [
      pexels(20422129), // Crispy masala dosa with coconut chutney & sambar
      pexels(35351659), // Bengaluru masala dosa on banana leaf
      pexels(35514447), // Idli sambar meal on silver plate
      pexels(37421009), // Medu vada with chutneys on dark plate
      pexels(34636253), // Spicy South Indian chicken fry with curry leaves
      pexels(36715858), // Tempered South Indian rice with lemon wedge
      pexels(31199041), // Steamed idli on banana leaf with sambar
    ],
    gradient: 'from-[#102a1d] via-[#1b4332] to-[#0a1711]',
    accent: '#34D399',
    badge: 'Filter Kaapi · Crisp',
    tagline: 'Golden ghee roasts, curry leaf tadka & coastal heat',
    glow: 'rgba(52, 211, 153, 0.32)',
  },
  Chinese: {
    image: pexels(28445828),
    gallery: [
      pexels(28445828), // Indo-Chinese noodles and spicy manchurian combo
      pexels(36604452), // Chow mein / hakka noodles with chopsticks
      pexels(40915802), // Asian fried rice with egg and vegetables
      pexels(32845321), // Schezwan style fried rice with herbs
      pexels(30708204), // Kung Pao chicken on white plate
      pexels(34599519), // Wok stir-fry noodles with vegetables
      pexels(28445826), // Vibrant Indo-Chinese noodles & manchurian bowls
    ],
    gradient: 'from-[#3b0a14] via-[#881337] to-[#18070b]',
    accent: '#FB7185',
    badge: 'Wok-Tossed · Szechuan',
    tagline: 'Smoky high-flame woks, chilli oil & crisp dim sum',
    glow: 'rgba(251, 113, 133, 0.35)',
  },
  'Street Food': {
    image: pexels(34356403),
    gallery: [
      pexels(34356403), // Crispy pani puri platter with tamarind chutney
      pexels(5410400),  // Pav bhaji garnished with onions & lime
      pexels(15017417), // Mumbai vada pav with green chili
      pexels(35213277), // Crispy bhel puri snack bowl
      pexels(33430554), // Spicy tandoori chicken kathi rolls
      pexels(166654),   // Toasted pav rolls with spiced bhaji
      pexels(40000254), // Pani puri topped with coriander & chutney
    ],
    gradient: 'from-[#3d2305] via-[#a16207] to-[#1a1004]',
    accent: '#FACC15',
    badge: 'Chaat · Mumbai-Delhi',
    tagline: 'Tangy tamarind, crunchy sev & fiery roadside icons',
    glow: 'rgba(250, 204, 21, 0.35)',
  },
  Seafood: {
    image: pexels(15059057),
    gallery: [
      pexels(15059057), // Spicy coastal prawn curry with herbed rice
      pexels(37316378), // Traditional Indian fish fry in iron kadhai
      pexels(34723303), // Spiced crab masala curry
      pexels(10810652), // Coastal banana-leaf seafood thali
      pexels(29617469), // Grilled fish and shrimp garnished with herbs
      pexels(37642157), // Coastal grilled fish feast with sides
      pexels(11161345), // Plated gourmet crab dish with greens
    ],
    gradient: 'from-[#08263a] via-[#0e7490] to-[#06131d]',
    accent: '#38BDF8',
    badge: 'Coastal · Fresh Catch',
    tagline: 'Malabar coconut curries & Konkan masala grills',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  Desserts: {
    image: pexels(11887844),
    gallery: [
      pexels(11887844), // Warm gulab jamun in syrup
      pexels(39851728), // Creamy saffron rabri & Indian mithai with pistachios
      pexels(41103751), // Decadent chocolate brownie with ice cream
      pexels(40288986), // Creamy fruit custard with fresh pomegranate
      pexels(39524786), // Assorted traditional Indian sweets & brittle tray
      pexels(29177180), // Chocolate brownie with ice cream and berries
      pexels(37382231), // Layered fruit custard desserts
    ],
    gradient: 'from-[#2e1036] via-[#701a75] to-[#16071a]',
    accent: '#E879F9',
    badge: 'Artisanal · Mithai',
    tagline: 'Warm saffron rabri, molten chocolate & pistachio kulfi',
    glow: 'rgba(232, 121, 249, 0.35)',
  },
  Healthy: {
    image: pexels(34227756),
    gallery: [
      pexels(34227756), // Vibrant quinoa salad with grilled vegetables
      pexels(31097756), // Grilled chicken protein bowl with greens
      pexels(33430556), // Grilled paneer tikka with herbs & salad
      pexels(25390068), // Fresh sprouts and sesame vegetable bowl
      pexels(34227757), // Colorful grain & quinoa bowl
      pexels(17714364), // Avocado, tomato and sprouts salad bowl
      pexels(27969809), // High-protein chicken salad bowl
    ],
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
    title: 'Butter Chicken & Naan',
    subtitle: 'Velvety Makhani · Tandoor',
    cuisine: 'North Indian',
    image: CUISINE_VISUALS['North Indian'].image,
  },
  {
    title: 'Schezwan Wok Noodles',
    subtitle: 'Smoky Manchurian · Sesame',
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
    title: 'Tangy Pani Puri Chaat',
    subtitle: 'Crisp Puris · Tamarind Crunch',
    cuisine: 'Street Food',
    image: CUISINE_VISUALS['Street Food'].image,
  },
  {
    title: 'Quinoa Power Bowl',
    subtitle: 'High-Protein · Fresh Herbs',
    cuisine: 'Healthy',
    image: CUISINE_VISUALS.Healthy.image,
  },
];

export interface HeroFloatingPlate {
  title: string;
  cuisine: string;
  image: string;
}

/**
 * 10 curated rounds × 5 unique food photographs (50 unique verified Pexels URLs total).
 * Index 0 = center hero circular plate; indices 1–4 = the 4 floating satellite plates.
 */
export const HERO_FLOATING_ROUNDS: readonly [
  HeroFloatingPlate,
  HeroFloatingPlate,
  HeroFloatingPlate,
  HeroFloatingPlate,
  HeroFloatingPlate,
][] = [
  // Round 1 — Royal Indian Classics
  [
    { title: 'Hyderabadi Dum Biryani', cuisine: 'Biryani', image: pexels(33430560) },
    { title: 'Crispy Masala Dosa', cuisine: 'South Indian', image: pexels(20422129) },
    { title: 'Butter Chicken & Naan', cuisine: 'North Indian', image: pexels(40262819) },
    { title: 'Schezwan Wok Noodles', cuisine: 'Chinese', image: pexels(28445828) },
    { title: 'Warm Gulab Jamun', cuisine: 'Desserts', image: pexels(11887844) },
  ],
  // Round 2 — Global Cravings & Coastal Spice
  [
    { title: 'Wood-Fired Margherita Pizza', cuisine: 'North Indian', image: pexels(30504704) },
    { title: 'Juicy Gourmet Burger & Fries', cuisine: 'Street Food', image: pexels(36869502) },
    { title: 'Assorted Salmon Sushi Platter', cuisine: 'Seafood', image: pexels(28992215) },
    { title: 'Malabar Prawn Curry', cuisine: 'Seafood', image: pexels(15059057) },
    { title: 'Chocolate Brownie Sundae', cuisine: 'Desserts', image: pexels(41103751) },
  ],
  // Round 3 — Street Icons & Tandoor Fire
  [
    { title: 'Charred Tandoori Chicken', cuisine: 'North Indian', image: pexels(38400478) },
    { title: 'Crispy Pani Puri Chaat', cuisine: 'Street Food', image: pexels(34356403) },
    { title: 'Mumbai Butter Pav Bhaji', cuisine: 'Street Food', image: pexels(5410400) },
    { title: 'Bengaluru Ghee Masala Dosa', cuisine: 'South Indian', image: pexels(35351659) },
    { title: 'Creamy Saffron Rasmalai', cuisine: 'Desserts', image: pexels(39851728) },
  ],
  // Round 4 — Clay Pot Biryani, Momos & Ramen
  [
    { title: 'Handi Clay Pot Dum Biryani', cuisine: 'Biryani', image: pexels(33947401) },
    { title: 'Crispy Cheese Corn Momos', cuisine: 'Chinese', image: pexels(28445591) },
    { title: 'Asian Egg Fried Rice', cuisine: 'Chinese', image: pexels(40915802) },
    { title: 'Spicy Chicken Ramen Bowl', cuisine: 'Chinese', image: pexels(27126849) },
    { title: 'Tiramisu & Vanilla Gelato', cuisine: 'Desserts', image: pexels(28573151) },
  ],
  // Round 5 — Mughlai Feast & Power Bowls
  [
    { title: 'Paneer Butter Masala', cuisine: 'North Indian', image: pexels(36460902) },
    { title: 'Slow-Simmered Dal Makhani', cuisine: 'North Indian', image: pexels(37182517) },
    { title: 'Amritsari Chole Bhature', cuisine: 'North Indian', image: pexels(11818239) },
    { title: 'Classic Mumbai Vada Pav', cuisine: 'Street Food', image: pexels(15017417) },
    { title: 'Quinoa Veggie Power Bowl', cuisine: 'Healthy', image: pexels(34227756) },
  ],
  // Round 6 — Coastal Catch & Wood-Fired Pizza
  [
    { title: 'Wood-Fired Pepperoni Pizza', cuisine: 'North Indian', image: pexels(38671997) },
    { title: 'Crispy Coastal Fish Fry', cuisine: 'Seafood', image: pexels(37316378) },
    { title: 'Spiced Crab Masala Curry', cuisine: 'Seafood', image: pexels(34723303) },
    { title: 'Steamed Idli & Sambar', cuisine: 'South Indian', image: pexels(35514447) },
    { title: 'Belgian Waffles & Ice Cream', cuisine: 'Desserts', image: pexels(17229218) },
  ],
  // Round 7 — Biryanis, Sushi & Tandoori Rolls
  [
    { title: 'Aromatic Spiced Chicken Biryani', cuisine: 'Biryani', image: pexels(37883423) },
    { title: 'Colorful Avocado Sushi Rolls', cuisine: 'Seafood', image: pexels(37548348) },
    { title: 'Tandoori Chicken Kathi Roll', cuisine: 'Street Food', image: pexels(33430554) },
    { title: 'Crisp Medu Vada & Chutney', cuisine: 'South Indian', image: pexels(37421009) },
    { title: 'Grilled Chicken Protein Bowl', cuisine: 'Healthy', image: pexels(31097756) },
  ],
  // Round 8 — Gourmet Burgers, Curries & Wok
  [
    { title: 'Smash Burger & Crispy Fries', cuisine: 'Street Food', image: pexels(32402083) },
    { title: 'Kashmiri Rogan Josh', cuisine: 'North Indian', image: pexels(30203309) },
    { title: 'Chow Mein Hakka Noodles', cuisine: 'Chinese', image: pexels(36604452) },
    { title: 'Szechuan Kung Pao Chicken', cuisine: 'Chinese', image: pexels(30708204) },
    { title: 'Plated Cheesecake & Gelato', cuisine: 'Desserts', image: pexels(38431252) },
  ],
  // Round 9 — Festive Indian & Fresh Salads
  [
    { title: 'Royal Mutton Biryani & Papadum', cuisine: 'Biryani', image: pexels(35539325) },
    { title: 'Spicy Chettinad Chicken Fry', cuisine: 'South Indian', image: pexels(34636253) },
    { title: 'Crispy Samosa & Chutney', cuisine: 'Street Food', image: pexels(21078315) },
    { title: 'Grilled Paneer Tikka Salad', cuisine: 'Healthy', image: pexels(33430556) },
    { title: 'Creamy Fruit Custard Bowl', cuisine: 'Desserts', image: pexels(40288986) },
  ],
  // Round 10 — Artisan Pizza, Coastal Thali & Pasta
  [
    { title: 'Artisan Oven-Baked Pizza', cuisine: 'North Indian', image: pexels(35819055) },
    { title: 'Coastal Banana-Leaf Seafood Thali', cuisine: 'Seafood', image: pexels(10810652) },
    { title: 'Creamy Italian Pasta Bowl', cuisine: 'North Indian', image: pexels(11995613) },
    { title: 'Smoky Schezwan Fried Rice', cuisine: 'Chinese', image: pexels(32845321) },
    { title: 'Warm Brownie & Berry Sundae', cuisine: 'Desserts', image: pexels(29177180) },
  ],
];

export const HERO_FLOATING_ROUND_STORAGE_KEY = 'twiggy_hero_floating_round';
let activeHeroRoundIndex: number | null = null;

/**
 * Advances to the next round (0..9, cycling back to 0 after round 10) once per fresh page reload,
 * while staying 100% deterministic & stable across React re-renders and in-page navigation.
 */
export function getHeroFloatingRound(): readonly HeroFloatingPlate[] {
  if (activeHeroRoundIndex === null) {
    let nextIndex = 0;
    try {
      const stored = window.localStorage.getItem(HERO_FLOATING_ROUND_STORAGE_KEY);
      if (stored !== null) {
        const parsed = parseInt(stored, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          nextIndex = (parsed + 1) % HERO_FLOATING_ROUNDS.length;
        }
      }
      window.localStorage.setItem(HERO_FLOATING_ROUND_STORAGE_KEY, String(nextIndex));
    } catch {
      nextIndex = 0;
    }
    activeHeroRoundIndex = nextIndex;
  }
  return HERO_FLOATING_ROUNDS[activeHeroRoundIndex];
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic, collision-free image selector for each restaurant within its cuisine.
 * Restaurant IDs in the same city & cuisine are spaced by multiples of 6/24; dividing by 6
 * before indexing into a prime-sized (7) gallery ensures every restaurant card in any
 * city + category view gets a distinct, consistent photo across filters, searches & modals.
 */
export function getRestaurantImage(restaurantId: string, cuisine: string): string {
  const theme = getCuisineTheme(cuisine);
  const pool = theme.gallery;
  if (!pool || pool.length === 0) return theme.image;

  const numMatch = restaurantId.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    const base = Math.max(0, num - 1);
    const slot = Math.floor(base / 6) + Math.floor(base / 48) * 4;
    return pool[slot % pool.length];
  }

  return pool[hashString(`${restaurantId}:${cuisine}`) % pool.length];
}

interface DishPhotoRule {
  pattern: RegExp;
  images: string[];
}

/**
 * Ordered dish-specific photo rules so every dish matches its exact food name
 * (never cross-matching Lemon Rice / Jeera Rice to Biryani or Sprouts Chaat to Street Food).
 */
const DISH_PHOTO_RULES: DishPhotoRule[] = [
  // Biryani dishes
  { pattern: /hyderabadi|chicken biryani/, images: [pexels(33430560, 480), pexels(37883423, 480), pexels(33947401, 480)] },
  { pattern: /mutton biryani/, images: [pexels(35539325, 480), pexels(33947401, 480), pexels(34382327, 480)] },
  { pattern: /egg biryani/, images: [pexels(35071812, 480), pexels(35287418, 480), pexels(34382327, 480)] },
  { pattern: /paneer biryani/, images: [pexels(35287413, 480), pexels(34159111, 480)] },
  { pattern: /veg.*biryani|dum biryani|pulao/, images: [pexels(35041655, 480), pexels(35041645, 480), pexels(34159111, 480)] },

  // Healthy dishes (placed before generic chaat/paneer/chicken rules to avoid mismatching)
  { pattern: /sprouts/, images: [pexels(25390068, 480), pexels(25390066, 480), pexels(8980401, 480)] },
  { pattern: /paneer tikka salad/, images: [pexels(33430556, 480), pexels(29173105, 480), pexels(41839101, 480)] },
  { pattern: /quinoa/, images: [pexels(34227756, 480), pexels(34227757, 480), pexels(17714364, 480)] },
  { pattern: /grilled chicken bowl/, images: [pexels(31097756, 480), pexels(27969809, 480)] },
  { pattern: /khichdi|millet/, images: [pexels(34227757, 480), pexels(17714364, 480)] },

  // South Indian dishes (placed before generic rice/chicken rules)
  { pattern: /mysore.*dosa/, images: [pexels(38201890, 480), pexels(41377325, 480)] },
  { pattern: /masala dosa|dosa/, images: [pexels(20422129, 480), pexels(35351659, 480)] },
  { pattern: /idli/, images: [pexels(35514447, 480), pexels(31199041, 480), pexels(37867687, 480)] },
  { pattern: /medu vada|\bvada\b(?!\s*pav)/, images: [pexels(37421009, 480), pexels(37420984, 480)] },
  { pattern: /chettinad/, images: [pexels(34636253, 480), pexels(35071813, 480)] },
  { pattern: /lemon rice/, images: [pexels(36715858, 480)] },
  { pattern: /upma/, images: [pexels(35175194, 480), pexels(36715858, 480)] },

  // North Indian dishes
  { pattern: /butter chicken/, images: [pexels(40262819, 480)] },
  { pattern: /paneer butter masala/, images: [pexels(36460902, 480)] },
  { pattern: /kadai paneer/, images: [pexels(28674559, 480)] },
  { pattern: /dal makhani|\bdal\b/, images: [pexels(37182517, 480)] },
  { pattern: /rogan josh/, images: [pexels(30203309, 480), pexels(28674566, 480), pexels(38324444, 480)] },
  { pattern: /chole bhature/, images: [pexels(11818239, 480)] },
  { pattern: /paratha/, images: [pexels(31150262, 480), pexels(40262786, 480)] },
  { pattern: /jeera rice/, images: [pexels(7593253, 480), pexels(28674713, 480)] },

  // Chinese dishes
  { pattern: /hakka noodles|noodle/, images: [pexels(36604452, 480), pexels(34599519, 480), pexels(36771456, 480), pexels(13020723, 480)] },
  { pattern: /egg fried rice/, images: [pexels(40915802, 480), pexels(32845321, 480)] },
  { pattern: /schezwan.*rice|fried rice/, images: [pexels(32845321, 480), pexels(40915802, 480)] },
  { pattern: /manchurian/, images: [pexels(28445828, 480), pexels(28445827, 480)] },
  { pattern: /chilli paneer/, images: [pexels(28445826, 480), pexels(28445827, 480)] },
  { pattern: /kung pao/, images: [pexels(30708204, 480)] },

  // Street Food dishes
  { pattern: /pav bhaji/, images: [pexels(5410400, 480), pexels(166654, 480)] },
  { pattern: /vada pav/, images: [pexels(15017417, 480)] },
  { pattern: /pani puri/, images: [pexels(34356403, 480), pexels(40000254, 480)] },
  { pattern: /bhel puri/, images: [pexels(35213277, 480)] },
  { pattern: /dabeli/, images: [pexels(166654, 480), pexels(15017417, 480)] },
  { pattern: /kathi roll|roll/, images: [pexels(33430554, 480), pexels(5713744, 480), pexels(12737663, 480)] },

  // Seafood dishes
  { pattern: /prawn/, images: [pexels(15059057, 480), pexels(29617469, 480)] },
  { pattern: /fish fry|fish/, images: [pexels(37316378, 480), pexels(29617469, 480), pexels(37642157, 480)] },
  { pattern: /crab/, images: [pexels(34723303, 480), pexels(11161345, 480)] },
  { pattern: /coastal|thali/, images: [pexels(10810652, 480), pexels(37642157, 480)] },

  // Desserts
  { pattern: /gulab jamun/, images: [pexels(11887844, 480)] },
  { pattern: /rasmalai/, images: [pexels(39851728, 480), pexels(39851983, 480), pexels(39851955, 480)] },
  { pattern: /brownie|chocolate/, images: [pexels(41103751, 480), pexels(29177180, 480)] },
  { pattern: /custard/, images: [pexels(40288986, 480), pexels(37382231, 480)] },
  { pattern: /chikki|mithai|sweet/, images: [pexels(39524786, 480), pexels(39851955, 480)] },
];

export function getCuisineTheme(cuisine: string): CuisineVisual {
  return CUISINE_VISUALS[cuisine] || CUISINE_VISUALS['North Indian'];
}

export function getDishImage(
  dishName: string,
  fallbackCuisine = 'North Indian',
  dishId?: string
): string {
  const lower = dishName.toLowerCase();
  const seed = hashString(`${dishId || dishName}:${dishName}`);

  for (const rule of DISH_PHOTO_RULES) {
    if (rule.pattern.test(lower)) {
      return rule.images[seed % rule.images.length];
    }
  }

  const theme = getCuisineTheme(fallbackCuisine);
  return theme.gallery[seed % theme.gallery.length] || theme.image;
}

/**
 * Crisp dark-luxury inline SVG fallback so no broken image icon ever appears
 * even if an external CDN request fails or the user is offline.
 */
export function getFallbackFoodImage(cuisine: string, label?: string): string {
  const theme = getCuisineTheme(cuisine);
  const title = (label || cuisine || 'Twiggy Kitchen')
    .replace(/[&<>"']/g, '')
    .slice(0, 26);
  const badge = (cuisine || 'Signature').replace(/[&<>"']/g, '').slice(0, 20);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1c1410"/>
        <stop offset="100%" stop-color="#0d0907"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="40%" r="55%">
        <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="480" height="320" fill="url(#bg)"/>
    <rect width="480" height="320" fill="url(#glow)"/>
    <circle cx="240" cy="128" r="46" fill="none" stroke="${theme.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <circle cx="240" cy="128" r="32" fill="${theme.accent}" fill-opacity="0.14"/>
    <text x="240" y="136" text-anchor="middle" fill="${theme.accent}" font-family="Georgia, serif" font-size="26" font-weight="bold">${badge.charAt(0).toUpperCase()}</text>
    <text x="240" y="210" text-anchor="middle" fill="#FAF3E8" font-family="system-ui, sans-serif" font-size="16" font-weight="600">${title}</text>
    <text x="240" y="234" text-anchor="middle" fill="#A6927E" font-family="system-ui, sans-serif" font-size="11" letter-spacing="2">${badge.toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Two-stage resilient onError handler:
 * Stage 1 -> tries the cuisine's primary image (if different from the failed src)
 * Stage 2 -> renders a clean dark-luxury inline SVG fallback (never loops infinitely).
 */
export function handleFoodImageError(
  event: SyntheticEvent<HTMLImageElement>,
  cuisine: string,
  label?: string
): void {
  const img = event.currentTarget;
  const step = Number(img.dataset.fallbackStep || '0');
  const primary = getCuisineTheme(cuisine).image;

  if (step === 0 && img.src !== primary) {
    img.dataset.fallbackStep = '1';
    img.src = primary;
    return;
  }

  if (step < 2) {
    img.dataset.fallbackStep = '2';
    img.src = getFallbackFoodImage(cuisine, label);
  }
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
