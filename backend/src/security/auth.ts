import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { db } from '../db/client.js';
import { config, CITY_COORDS } from '../config.js';
import { normalizeAllergens, normalizeDiet, type UserProfile } from './guardrails.js';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const hashBuf = Buffer.from(hash, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (hashBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(hashBuf, derivedBuf);
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '7d',
  });
}

export function verifyToken(token: string): { sub: string } | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
    }) as { sub?: unknown };
    if (typeof payload?.sub !== 'string' || !payload.sub.trim()) return null;
    return { sub: payload.sub };
  } catch {
    return null;
  }
}

export function mapUserRow(row: any): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    city: row.city,
    address: row.address,
    lat: Number(row.lat),
    lng: Number(row.lng),
    diet: normalizeDiet(row.diet),
    allergens: normalizeAllergens(
      typeof row.allergens === 'string' ? JSON.parse(row.allergens) : row.allergens
    ),
    budget: Number(row.budget),
    is_eval: Boolean(row.is_eval),
  };
}

export async function getUserById(userId: string): Promise<UserProfile | null> {
  const res = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
  if (res.rows.length === 0) return null;
  return mapUserRow(res.rows[0]);
}

export async function getUserFromBearerHeader(authHeader?: string): Promise<UserProfile | null> {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const payload = verifyToken(match[1].trim());
  if (!payload) return null;
  return getUserById(payload.sub);
}

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || (typeof req.query.token === 'string' ? `Bearer ${req.query.token}` : undefined);
  const user = await getUserFromBearerHeader(header);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Provide a valid Bearer token.' });
    return;
  }
  req.user = user;
  next();
}

export async function createUser(input: {
  email: string;
  password: string;
  name: string;
  city?: string;
  address?: string;
  diet?: string;
  allergens?: string[];
  budget?: number;
  is_eval?: boolean;
}): Promise<{ user: UserProfile; token: string }> {
  const cityKey = Object.keys(CITY_COORDS).find(
    (c) => c.toLowerCase() === (input.city || 'Bengaluru').toLowerCase()
  ) || 'Bengaluru';
  const coords = CITY_COORDS[cityKey];
  const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const diet = normalizeDiet(input.diet);
  const allergens = normalizeAllergens(input.allergens);
  const budget = Math.max(100, Number(input.budget || 500));
  const passwordHash = hashPassword(input.password);

  const res = await db.query(
    `INSERT INTO users (id, email, password_hash, name, city, address, lat, lng, diet, allergens, budget, is_eval)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12)
     RETURNING *`,
    [
      id,
      input.email.toLowerCase().trim(),
      passwordHash,
      input.name.trim(),
      cityKey,
      (input.address || coords.address).trim(),
      coords.lat,
      coords.lng,
      diet,
      JSON.stringify(allergens),
      budget,
      Boolean(input.is_eval),
    ]
  );

  const user = mapUserRow(res.rows[0]);
  const token = signToken(user.id);
  return { user, token };
}

export async function createEvalUserAndToken(profile: {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  name?: string;
}): Promise<{ user: UserProfile; token: string }> {
  const nonce = crypto.randomBytes(6).toString('hex');
  return createUser({
    email: `eval_${nonce}@twiggy.test`,
    password: crypto.randomBytes(16).toString('hex'),
    name: profile.name || `Eval User ${nonce.slice(0, 4)}`,
    city: profile.city || 'Bengaluru',
    diet: profile.diet || 'veg',
    allergens: profile.allergens || [],
    budget: profile.budget || 500,
    is_eval: true,
  });
}
