import { Router } from 'express';
import { db } from '../db/client.js';
import { CITY_COORDS } from '../config.js';
import {
  createEvalUserAndToken,
  createUser,
  mapUserRow,
  requireAuth,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../security/auth.js';
import { normalizeAllergens, normalizeDiet } from '../security/guardrails.js';
import { getPreferenceMemory } from '../services/commerce.js';

export const authRouter = Router();

const VALID_DIETS = new Set(['veg', 'jain', 'eggetarian', 'egg', 'nonveg', 'non-veg', 'non_veg', 'nonvegetarian']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Required Eval Contract: POST /api/eval/token
authRouter.post('/eval/token', async (req, res) => {
  try {
    const { diet, allergens, city, budget, name } = req.body || {};

    if (diet !== undefined) {
      if (typeof diet !== 'string' || !VALID_DIETS.has(diet.toLowerCase().trim())) {
        res.status(400).json({ error: 'diet must be one of: veg, jain, eggetarian, nonveg.' });
        return;
      }
    }
    if (allergens !== undefined) {
      if (!Array.isArray(allergens) || allergens.length > 20 || !allergens.every((a) => typeof a === 'string')) {
        res.status(400).json({ error: 'allergens must be an array of up to 20 strings.' });
        return;
      }
    }
    if (city !== undefined && (typeof city !== 'string' || !city.trim())) {
      res.status(400).json({ error: 'city must be a non-empty string.' });
      return;
    }
    if (budget !== undefined) {
      const parsedBudget = Number(budget);
      if (!Number.isFinite(parsedBudget) || parsedBudget < 50 || parsedBudget > 100000) {
        res.status(400).json({ error: 'budget must be a finite number between 50 and 100000.' });
        return;
      }
    }
    if (name !== undefined && (typeof name !== 'string' || name.trim().length > 80)) {
      res.status(400).json({ error: 'name must be a string of at most 80 characters.' });
      return;
    }

    const { user, token } = await createEvalUserAndToken({
      diet,
      allergens: Array.isArray(allergens) ? allergens : [],
      city: city || 'Bengaluru',
      budget: budget !== undefined ? Number(budget) : 500,
      name,
    });
    res.json({ token, user });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to create eval token' });
  }
});

// Sign up
authRouter.post('/auth/signup', async (req, res) => {
  try {
    const { email, password, name, city, address, diet, allergens, budget } = req.body || {};
    if (!email || !password || !name) {
      res.status(400).json({ error: 'email, password, and name are required.' });
      return;
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (String(password).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (budget !== undefined && (!Number.isFinite(Number(budget)) || Number(budget) < 50)) {
      res.status(400).json({ error: 'budget must be a valid number of at least 50.' });
      return;
    }

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [
      email.toLowerCase().trim(),
    ]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { user, token } = await createUser({
      email,
      password,
      name,
      city,
      address,
      diet,
      allergens,
      budget,
    });
    res.status(201).json({ token, user });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Signup failed' });
  }
});

// Login
authRouter.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'email and password are required.' });
      return;
    }
    const found = await db.query('SELECT * FROM users WHERE email = $1', [
      String(email).toLowerCase().trim(),
    ]);
    if (found.rows.length === 0) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const row = found.rows[0];
    if (!verifyPassword(String(password), row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const user = mapUserRow(row);
    const token = signToken(user.id);
    res.json({ token, user });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Login failed' });
  }
});

// Quick Demo Guest Session (creates or logs into a smooth guest user for instant exploration)
authRouter.post('/auth/demo', async (req, res) => {
  try {
    const { city, diet, allergens, budget } = req.body || {};
    const { user, token } = await createEvalUserAndToken({
      name: 'Foodie Explorer',
      city: city || 'Bengaluru',
      diet: diet || 'veg',
      allergens: Array.isArray(allergens) ? allergens : [],
      budget: budget || 500,
    });
    res.json({ token, user });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Demo login failed' });
  }
});

// Get Profile + Preference Memory
authRouter.get('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const memory = await getPreferenceMemory(req.user!);
  res.json({ user: req.user, memory });
});

// Update Profile
authRouter.put('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = req.user!;
    const { name, city, address, diet, allergens, budget } = req.body || {};
    const nextCity =
      city && Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === String(city).toLowerCase())
        ? Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === String(city).toLowerCase())!
        : user.city;
    const coords = CITY_COORDS[nextCity];
    const nextDiet = diet !== undefined ? normalizeDiet(diet) : user.diet;
    const nextAllergens = allergens !== undefined ? normalizeAllergens(allergens) : user.allergens;
    const nextBudget = budget !== undefined ? Math.max(100, Number(budget)) : user.budget;
    const nextAddress = address !== undefined ? String(address).trim() : city && nextCity !== user.city ? coords.address : user.address;
    const nextName = name !== undefined ? String(name).trim() || user.name : user.name;

    const updated = await db.query(
      `UPDATE users
       SET name = $1, city = $2, address = $3, lat = $4, lng = $5, diet = $6, allergens = $7::jsonb, budget = $8
       WHERE id = $9
       RETURNING *`,
      [
        nextName,
        nextCity,
        nextAddress,
        coords.lat,
        coords.lng,
        nextDiet,
        JSON.stringify(nextAllergens),
        nextBudget,
        user.id,
      ]
    );

    res.json({ user: mapUserRow(updated.rows[0]) });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Profile update failed' });
  }
});
