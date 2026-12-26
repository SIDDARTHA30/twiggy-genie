import fs from 'node:fs';
import path from 'node:path';
import { db } from './client.js';
import { config } from '../config.js';

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export async function seedDatabaseIfEmpty(): Promise<{ restaurants: number; dishes: number }> {
  const existing = await db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM restaurants');
  const existingDishes = await db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM dishes');
  const rCount = Number(existing.rows[0]?.count || 0);
  const dCount = Number(existingDishes.rows[0]?.count || 0);

  if (rCount >= 120 && dCount >= 3000) {
    return { restaurants: rCount, dishes: dCount };
  }

  const restaurantsPath = path.join(config.datasetDir, 'restaurants.json');
  const dishesPath = path.join(config.datasetDir, 'dishes.json');

  if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
    throw new Error(`Dataset files not found in ${config.datasetDir}`);
  }

  const restaurants: RawRestaurant[] = JSON.parse(fs.readFileSync(restaurantsPath, 'utf-8'));
  const dishes: RawDish[] = JSON.parse(fs.readFileSync(dishesPath, 'utf-8'));

  console.log(`[Seed] Seeding ${restaurants.length} restaurants and ${dishes.length} dishes...`);

  // Batch insert restaurants
  for (let i = 0; i < restaurants.length; i += 30) {
    const batch = restaurants.slice(i, i + 30);
    const values: any[] = [];
    const placeholders = batch
      .map((r, idx) => {
        const base = idx * 11;
        values.push(
          r.id,
          r.name,
          r.city,
          r.cuisine,
          r.description || '',
          r.lat,
          r.lng,
          r.rating,
          r.open_hours || '10:00-23:00',
          Boolean(r.is_open),
          r.price_band || 2
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11})`;
      })
      .join(', ');

    await db.query(
      `INSERT INTO restaurants (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band)
       VALUES ${placeholders}
       ON CONFLICT (id) DO NOTHING`,
      values
    );
  }

  // Batch insert dishes
  for (let i = 0; i < dishes.length; i += 100) {
    const batch = dishes.slice(i, i + 100);
    const values: any[] = [];
    const placeholders = batch
      .map((d, idx) => {
        const base = idx * 10;
        values.push(
          d.id,
          d.restaurant_id,
          d.name,
          d.veg_type,
          Boolean(d.jain_friendly),
          d.spice_level,
          JSON.stringify(d.allergens || []),
          d.price,
          d.prep_minutes,
          d.rating
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}::jsonb, $${base + 8}, $${base + 9}, $${base + 10})`;
      })
      .join(', ');

    await db.query(
      `INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating)
       VALUES ${placeholders}
       ON CONFLICT (id) DO NOTHING`,
      values
    );
  }

  console.log(`[Seed] Completed: ${restaurants.length} restaurants, ${dishes.length} dishes.`);
  return { restaurants: restaurants.length, dishes: dishes.length };
}
