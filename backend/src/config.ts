import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from repo root or backend directory
const rootEnv = path.resolve(__dirname, '../../.env');
const backendEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv });
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv });

function resolveDatasetDir(): string {
  const candidates = [
    process.env.DATASET_DIR,
    path.resolve(__dirname, '../../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1'),
    path.resolve(process.cwd(), 'dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1'),
    path.resolve(process.cwd(), '../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1'),
    path.resolve(__dirname, '../../../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1'),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'restaurants.json')) && fs.existsSync(path.join(dir, 'dishes.json'))) {
      return dir;
    }
  }
  return candidates[0] || path.resolve(__dirname, '../../dataset/1797832421911-twiggy_genie_v1/twiggy_genie_v1');
}

export const CITY_COORDS: Record<string, { lat: number; lng: number; address: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, address: '12th Main, Indiranagar, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, address: 'Linking Road, Bandra West, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, address: 'Connaught Place, New Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, address: 'Jubilee Hills, Hyderabad' },
  Chennai: { lat: 13.0827, lng: 80.2707, address: 'Adyar Main Road, Chennai' },
  Pune: { lat: 18.5204, lng: 73.8567, address: 'Koregaon Park, Pune' },
};

const INSECURE_JWT_SECRETS = new Set([
  '',
  'twiggy-genie-local-dev-secret-2026',
  'twiggy-genie-super-secret-change-in-prod',
  'replace-with-a-long-random-secret',
  'change-this-in-production',
  'secret',
  'jwt-secret',
]);

export function isInsecureJwtSecret(secret?: string): boolean {
  const trimmed = (secret || '').trim();
  return trimmed.length < 16 || INSECURE_JWT_SECRETS.has(trimmed.toLowerCase());
}

function resolveJwtSecret(nodeEnv: string): string {
  const raw = (process.env.JWT_SECRET || '').trim();
  if (nodeEnv === 'production' && isInsecureJwtSecret(raw)) {
    throw new Error(
      'FATAL: Insecure or missing JWT_SECRET in production. Set a strong random JWT_SECRET (at least 16 characters) in your environment variables.'
    );
  }
  return raw || 'twiggy-genie-local-dev-secret-2026';
}

const resolvedNodeEnv = process.env.NODE_ENV || 'development';

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: resolvedNodeEnv,
  jwtSecret: resolveJwtSecret(resolvedNodeEnv),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  datasetDir: resolveDatasetDir(),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  pgliteDir: path.resolve(__dirname, '../data/pglite'),
  highValueThreshold: 2000,
  confirmationTtlMs: 5 * 60 * 1000, // 5 minutes
};
