import fs from 'node:fs';
import { Pool } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { config } from '../config.js';

export interface DbQueryResult<T = any> {
  rows: T[];
  rowCount: number;
}

class DatabaseClient {
  private pgPool: Pool | null = null;
  private pglite: PGlite | null = null;
  public mode: 'supabase-postgres' | 'local-pglite' = 'local-pglite';

  async init(): Promise<void> {
    if (this.pgPool || this.pglite) return;

    if (config.databaseUrl && /^postgres(ql)?:\/\//i.test(config.databaseUrl)) {
      this.mode = 'supabase-postgres';
      this.pgPool = new Pool({
        connectionString: config.databaseUrl,
        ssl: config.databaseUrl.includes('localhost') || config.databaseUrl.includes('127.0.0.1')
          ? undefined
          : { rejectUnauthorized: false },
      });
      await this.pgPool.query('SELECT 1');
      console.log('[DB] Connected to PostgreSQL (Supabase / Remote)');
    } else {
      this.mode = 'local-pglite';
      const useMemory = process.env.PGLITE_MEMORY === '1';
      if (!useMemory) {
        fs.mkdirSync(config.pgliteDir, { recursive: true });
      }
      this.pglite = useMemory ? new PGlite() : new PGlite(config.pgliteDir);
      await this.pglite.waitReady;
      console.log(`[DB] Connected to local PostgreSQL (PGlite ${useMemory ? 'in-memory' : config.pgliteDir})`);
    }
  }

  async query<T = any>(sql: string, params: any[] = []): Promise<DbQueryResult<T>> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
    }
    const res = await this.pglite!.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  async exec(sql: string): Promise<void> {
    await this.init();
    if (this.pgPool) {
      await this.pgPool.query(sql);
      return;
    }
    await this.pglite!.exec(sql);
  }

  async close(): Promise<void> {
    if (this.pgPool) {
      await this.pgPool.end();
      this.pgPool = null;
    }
    if (this.pglite) {
      await this.pglite.close();
      this.pglite = null;
    }
  }
}

export const db = new DatabaseClient();
