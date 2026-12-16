import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Pool as PgPool, PoolClient as PgPoolClient } from 'pg';
import type { DatabaseSync as SqliteDatabaseSync } from 'node:sqlite';
import type { EstimateSubmission, ReviewEntry, WorkEntry } from '../src/types';
import { hashOwnerPin } from './auth';

export interface DatabaseConfig {
  databaseUrl?: string;
  sqlitePath?: string;
  initialOwnerPin?: string;
  sessionSecret?: string;
}

export interface BackupSnapshot {
  workEntries: WorkEntry[];
  reviewEntries: ReviewEntry[];
  estimateSubmissions: EstimateSubmission[];
}

export interface AppDatabase {
  readonly dialect: 'sqlite' | 'postgres';
  init(): Promise<void>;
  close(): Promise<void>;
  getSessionSecret(): Promise<string>;
  getOwnerPinHash(): Promise<string>;
  setOwnerPinHash(pinHash: string): Promise<void>;

  listWorkEntries(): Promise<WorkEntry[]>;
  addWorkEntry(entry: WorkEntry): Promise<WorkEntry>;
  deleteWorkEntry(id: string): Promise<boolean>;

  listReviewEntries(): Promise<ReviewEntry[]>;
  addReviewEntry(entry: ReviewEntry): Promise<ReviewEntry>;
  toggleReviewVerified(id: string, forceState?: boolean): Promise<ReviewEntry | null>;
  deleteReviewEntry(id: string): Promise<boolean>;

  listEstimateSubmissions(): Promise<EstimateSubmission[]>;
  addEstimateSubmission(entry: EstimateSubmission): Promise<EstimateSubmission>;
  toggleEstimateStatus(id: string): Promise<EstimateSubmission | null>;
  deleteEstimateSubmission(id: string): Promise<boolean>;

  importBackupData(snapshot: BackupSnapshot): Promise<void>;
}

const SETTING_OWNER_PIN_HASH = 'owner_pin_hash';
const SETTING_SESSION_SECRET = 'session_secret';

function resolveSslConfig(databaseUrl: string): false | { rejectUnauthorized: boolean } {
  if (process.env.DATABASE_SSL === 'false' || databaseUrl.includes('sslmode=disable')) {
    return false;
  }
  if (process.env.DATABASE_SSL === 'true' || databaseUrl.includes('sslmode=require')) {
    return { rejectUnauthorized: false };
  }
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return false;
    }
    return { rejectUnauthorized: false };
  } catch {
    return false;
  }
}

class SqliteAppDatabase implements AppDatabase {
  readonly dialect = 'sqlite' as const;
  private db: SqliteDatabaseSync | null = null;
  private readonly sqlitePath: string;
  private readonly initialOwnerPin: string;
  private readonly envSessionSecret?: string;

  constructor(config: DatabaseConfig) {
    this.sqlitePath =
      config.sqlitePath ||
      process.env.SQLITE_PATH ||
      path.resolve(process.cwd(), 'data', 'alloy-wheel-works.db');
    this.initialOwnerPin = config.initialOwnerPin || process.env.OWNER_INITIAL_PIN || '1234';
    this.envSessionSecret = config.sessionSecret || process.env.SESSION_SECRET;
  }

  private getConn(): SqliteDatabaseSync {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  async init(): Promise<void> {
    if (this.sqlitePath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.sqlitePath), { recursive: true });
    }
    const { DatabaseSync } = await import('node:sqlite');
    this.db = new DatabaseSync(this.sqlitePath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS work_entries (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        car_model_and_wheel_size TEXT NOT NULL,
        category TEXT NOT NULL,
        before_photo_data_url TEXT NOT NULL,
        after_photo_data_url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sort_ts INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS review_entries (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        car_or_alloy_model TEXT NOT NULL,
        rating INTEGER NOT NULL,
        review_text TEXT NOT NULL,
        wheel_photo_data_url TEXT,
        created_at TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 0,
        sort_ts INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS estimate_submissions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        car_model_wheel_size TEXT NOT NULL,
        service_needed TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        sort_ts INTEGER NOT NULL
      );
    `);

    const existingPin = this.getSettingSync(SETTING_OWNER_PIN_HASH);
    if (!existingPin) {
      this.setSettingSync(SETTING_OWNER_PIN_HASH, hashOwnerPin(this.initialOwnerPin));
    }

    if (!this.envSessionSecret) {
      const existingSecret = this.getSettingSync(SETTING_SESSION_SECRET);
      if (!existingSecret) {
        this.setSettingSync(SETTING_SESSION_SECRET, crypto.randomBytes(32).toString('hex'));
      }
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private getSettingSync(key: string): string | null {
    const row = this.getConn()
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  private setSettingSync(key: string, value: string): void {
    this.getConn()
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .run(key, value, new Date().toISOString());
  }

  async getSessionSecret(): Promise<string> {
    if (this.envSessionSecret) return this.envSessionSecret;
    const stored = this.getSettingSync(SETTING_SESSION_SECRET);
    if (stored) return stored;
    const generated = crypto.randomBytes(32).toString('hex');
    this.setSettingSync(SETTING_SESSION_SECRET, generated);
    return generated;
  }

  async getOwnerPinHash(): Promise<string> {
    const stored = this.getSettingSync(SETTING_OWNER_PIN_HASH);
    if (stored) return stored;
    const hashed = hashOwnerPin(this.initialOwnerPin);
    this.setSettingSync(SETTING_OWNER_PIN_HASH, hashed);
    return hashed;
  }

  async setOwnerPinHash(pinHash: string): Promise<void> {
    this.setSettingSync(SETTING_OWNER_PIN_HASH, pinHash);
  }

  async listWorkEntries(): Promise<WorkEntry[]> {
    const rows = this.getConn()
      .prepare(
        `SELECT id, customer_name, car_model_and_wheel_size, category,
                before_photo_data_url, after_photo_data_url, created_at
         FROM work_entries
         ORDER BY created_at DESC, sort_ts DESC`
      )
      .all() as Array<{
      id: string;
      customer_name: string;
      car_model_and_wheel_size: string;
      category: WorkEntry['category'];
      before_photo_data_url: string;
      after_photo_data_url: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      carModelAndWheelSize: r.car_model_and_wheel_size,
      category: r.category,
      beforePhotoDataUrl: r.before_photo_data_url,
      afterPhotoDataUrl: r.after_photo_data_url,
      createdAt: r.created_at,
    }));
  }

  async addWorkEntry(entry: WorkEntry): Promise<WorkEntry> {
    this.getConn()
      .prepare(
        `INSERT INTO work_entries (
          id, customer_name, car_model_and_wheel_size, category,
          before_photo_data_url, after_photo_data_url, created_at, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        entry.customerName,
        entry.carModelAndWheelSize,
        entry.category,
        entry.beforePhotoDataUrl,
        entry.afterPhotoDataUrl,
        entry.createdAt,
        Date.now()
      );
    return entry;
  }

  async deleteWorkEntry(id: string): Promise<boolean> {
    const info = this.getConn().prepare('DELETE FROM work_entries WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  async listReviewEntries(): Promise<ReviewEntry[]> {
    const rows = this.getConn()
      .prepare(
        `SELECT id, customer_name, car_or_alloy_model, rating, review_text,
                wheel_photo_data_url, created_at, verified
         FROM review_entries
         ORDER BY created_at DESC, sort_ts DESC`
      )
      .all() as Array<{
      id: string;
      customer_name: string;
      car_or_alloy_model: string;
      rating: number;
      review_text: string;
      wheel_photo_data_url: string | null;
      created_at: string;
      verified: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      carOrAlloyModel: r.car_or_alloy_model,
      rating: r.rating,
      reviewText: r.review_text,
      wheelPhotoDataUrl: r.wheel_photo_data_url || undefined,
      createdAt: r.created_at,
      verified: Boolean(r.verified),
    }));
  }

  async addReviewEntry(entry: ReviewEntry): Promise<ReviewEntry> {
    this.getConn()
      .prepare(
        `INSERT INTO review_entries (
          id, customer_name, car_or_alloy_model, rating, review_text,
          wheel_photo_data_url, created_at, verified, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        entry.customerName,
        entry.carOrAlloyModel,
        entry.rating,
        entry.reviewText,
        entry.wheelPhotoDataUrl || null,
        entry.createdAt,
        entry.verified ? 1 : 0,
        Date.now()
      );
    return entry;
  }

  async toggleReviewVerified(id: string, forceState?: boolean): Promise<ReviewEntry | null> {
    const row = this.getConn()
      .prepare(
        `SELECT id, customer_name, car_or_alloy_model, rating, review_text,
                wheel_photo_data_url, created_at, verified
         FROM review_entries WHERE id = ?`
      )
      .get(id) as
      | {
          id: string;
          customer_name: string;
          car_or_alloy_model: string;
          rating: number;
          review_text: string;
          wheel_photo_data_url: string | null;
          created_at: string;
          verified: number;
        }
      | undefined;

    if (!row) return null;
    const nextVerified = typeof forceState === 'boolean' ? forceState : !Boolean(row.verified);
    this.getConn()
      .prepare('UPDATE review_entries SET verified = ? WHERE id = ?')
      .run(nextVerified ? 1 : 0, id);

    return {
      id: row.id,
      customerName: row.customer_name,
      carOrAlloyModel: row.car_or_alloy_model,
      rating: row.rating,
      reviewText: row.review_text,
      wheelPhotoDataUrl: row.wheel_photo_data_url || undefined,
      createdAt: row.created_at,
      verified: nextVerified,
    };
  }

  async deleteReviewEntry(id: string): Promise<boolean> {
    const info = this.getConn().prepare('DELETE FROM review_entries WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  async listEstimateSubmissions(): Promise<EstimateSubmission[]> {
    const rows = this.getConn()
      .prepare(
        `SELECT id, name, phone, car_model_wheel_size, service_needed,
                notes, created_at, status
         FROM estimate_submissions
         ORDER BY created_at DESC, sort_ts DESC`
      )
      .all() as Array<{
      id: string;
      name: string;
      phone: string;
      car_model_wheel_size: string;
      service_needed: EstimateSubmission['serviceNeeded'];
      notes: string;
      created_at: string;
      status: 'new' | 'reviewed';
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      carModelWheelSize: r.car_model_wheel_size,
      serviceNeeded: r.service_needed,
      notes: r.notes,
      createdAt: r.created_at,
      status: r.status,
    }));
  }

  async addEstimateSubmission(entry: EstimateSubmission): Promise<EstimateSubmission> {
    this.getConn()
      .prepare(
        `INSERT INTO estimate_submissions (
          id, name, phone, car_model_wheel_size, service_needed,
          notes, created_at, status, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.id,
        entry.name,
        entry.phone,
        entry.carModelWheelSize,
        entry.serviceNeeded,
        entry.notes || '',
        entry.createdAt,
        entry.status || 'new',
        Date.now()
      );
    return entry;
  }

  async toggleEstimateStatus(id: string): Promise<EstimateSubmission | null> {
    const row = this.getConn()
      .prepare(
        `SELECT id, name, phone, car_model_wheel_size, service_needed,
                notes, created_at, status
         FROM estimate_submissions WHERE id = ?`
      )
      .get(id) as
      | {
          id: string;
          name: string;
          phone: string;
          car_model_wheel_size: string;
          service_needed: EstimateSubmission['serviceNeeded'];
          notes: string;
          created_at: string;
          status: 'new' | 'reviewed';
        }
      | undefined;

    if (!row) return null;
    const nextStatus: 'new' | 'reviewed' = row.status === 'reviewed' ? 'new' : 'reviewed';
    this.getConn()
      .prepare('UPDATE estimate_submissions SET status = ? WHERE id = ?')
      .run(nextStatus, id);

    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      carModelWheelSize: row.car_model_wheel_size,
      serviceNeeded: row.service_needed,
      notes: row.notes,
      createdAt: row.created_at,
      status: nextStatus,
    };
  }

  async deleteEstimateSubmission(id: string): Promise<boolean> {
    const info = this.getConn().prepare('DELETE FROM estimate_submissions WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  async importBackupData(snapshot: BackupSnapshot): Promise<void> {
    const conn = this.getConn();
    conn.exec('BEGIN IMMEDIATE');
    try {
      conn.exec('DELETE FROM work_entries');
      conn.exec('DELETE FROM review_entries');
      conn.exec('DELETE FROM estimate_submissions');

      const insertWork = conn.prepare(
        `INSERT INTO work_entries (
          id, customer_name, car_model_and_wheel_size, category,
          before_photo_data_url, after_photo_data_url, created_at, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const baseTs = Date.now();
      snapshot.workEntries.forEach((w, idx) => {
        insertWork.run(
          w.id,
          w.customerName,
          w.carModelAndWheelSize,
          w.category,
          w.beforePhotoDataUrl,
          w.afterPhotoDataUrl,
          w.createdAt,
          baseTs - idx
        );
      });

      const insertReview = conn.prepare(
        `INSERT INTO review_entries (
          id, customer_name, car_or_alloy_model, rating, review_text,
          wheel_photo_data_url, created_at, verified, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      snapshot.reviewEntries.forEach((r, idx) => {
        insertReview.run(
          r.id,
          r.customerName,
          r.carOrAlloyModel,
          r.rating,
          r.reviewText,
          r.wheelPhotoDataUrl || null,
          r.createdAt,
          r.verified ? 1 : 0,
          baseTs - idx
        );
      });

      const insertEst = conn.prepare(
        `INSERT INTO estimate_submissions (
          id, name, phone, car_model_wheel_size, service_needed,
          notes, created_at, status, sort_ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      snapshot.estimateSubmissions.forEach((e, idx) => {
        insertEst.run(
          e.id,
          e.name,
          e.phone,
          e.carModelWheelSize,
          e.serviceNeeded,
          e.notes || '',
          e.createdAt,
          e.status || 'new',
          baseTs - idx
        );
      });

      conn.exec('COMMIT');
    } catch (err) {
      conn.exec('ROLLBACK');
      throw err;
    }
  }
}

class PostgresAppDatabase implements AppDatabase {
  readonly dialect = 'postgres' as const;
  private pool: PgPool | null = null;
  private readonly databaseUrl: string;
  private readonly initialOwnerPin: string;
  private readonly envSessionSecret?: string;

  constructor(config: DatabaseConfig) {
    if (!config.databaseUrl) {
      throw new Error('PostgresAppDatabase requires databaseUrl');
    }
    this.databaseUrl = config.databaseUrl;
    this.initialOwnerPin = config.initialOwnerPin || process.env.OWNER_INITIAL_PIN || '1234';
    this.envSessionSecret = config.sessionSecret || process.env.SESSION_SECRET;
  }

  private getPool(): PgPool {
    if (!this.pool) {
      throw new Error('Postgres database not initialized. Call init() first.');
    }
    return this.pool;
  }

  async init(): Promise<void> {
    const { Pool } = await import('pg');
    this.pool = new Pool({
      connectionString: this.databaseUrl,
      ssl: resolveSslConfig(this.databaseUrl),
    });

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS work_entries (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        car_model_and_wheel_size TEXT NOT NULL,
        category TEXT NOT NULL,
        before_photo_data_url TEXT NOT NULL,
        after_photo_data_url TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sort_ts BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS review_entries (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        car_or_alloy_model TEXT NOT NULL,
        rating INTEGER NOT NULL,
        review_text TEXT NOT NULL,
        wheel_photo_data_url TEXT,
        created_at TEXT NOT NULL,
        verified BOOLEAN NOT NULL DEFAULT FALSE,
        sort_ts BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS estimate_submissions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        car_model_wheel_size TEXT NOT NULL,
        service_needed TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        sort_ts BIGINT NOT NULL
      );
    `);

    const existingPin = await this.getSetting(SETTING_OWNER_PIN_HASH);
    if (!existingPin) {
      await this.setSetting(SETTING_OWNER_PIN_HASH, hashOwnerPin(this.initialOwnerPin));
    }

    if (!this.envSessionSecret) {
      const existingSecret = await this.getSetting(SETTING_SESSION_SECRET);
      if (!existingSecret) {
        await this.setSetting(SETTING_SESSION_SECRET, crypto.randomBytes(32).toString('hex'));
      }
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  private async getSetting(key: string): Promise<string | null> {
    const res = await this.getPool().query<{ value: string }>(
      'SELECT value FROM app_settings WHERE key = $1',
      [key]
    );
    return res.rows[0]?.value ?? null;
  }

  private async setSetting(key: string, value: string): Promise<void> {
    await this.getPool().query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [key, value, new Date().toISOString()]
    );
  }

  async getSessionSecret(): Promise<string> {
    if (this.envSessionSecret) return this.envSessionSecret;
    const stored = await this.getSetting(SETTING_SESSION_SECRET);
    if (stored) return stored;
    const generated = crypto.randomBytes(32).toString('hex');
    await this.setSetting(SETTING_SESSION_SECRET, generated);
    return generated;
  }

  async getOwnerPinHash(): Promise<string> {
    const stored = await this.getSetting(SETTING_OWNER_PIN_HASH);
    if (stored) return stored;
    const hashed = hashOwnerPin(this.initialOwnerPin);
    await this.setSetting(SETTING_OWNER_PIN_HASH, hashed);
    return hashed;
  }

  async setOwnerPinHash(pinHash: string): Promise<void> {
    await this.setSetting(SETTING_OWNER_PIN_HASH, pinHash);
  }

  async listWorkEntries(): Promise<WorkEntry[]> {
    const res = await this.getPool().query<{
      id: string;
      customer_name: string;
      car_model_and_wheel_size: string;
      category: WorkEntry['category'];
      before_photo_data_url: string;
      after_photo_data_url: string;
      created_at: string;
    }>(
      `SELECT id, customer_name, car_model_and_wheel_size, category,
              before_photo_data_url, after_photo_data_url, created_at
       FROM work_entries
       ORDER BY created_at DESC, sort_ts DESC`
    );

    return res.rows.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      carModelAndWheelSize: r.car_model_and_wheel_size,
      category: r.category,
      beforePhotoDataUrl: r.before_photo_data_url,
      afterPhotoDataUrl: r.after_photo_data_url,
      createdAt: r.created_at,
    }));
  }

  async addWorkEntry(entry: WorkEntry): Promise<WorkEntry> {
    await this.getPool().query(
      `INSERT INTO work_entries (
        id, customer_name, car_model_and_wheel_size, category,
        before_photo_data_url, after_photo_data_url, created_at, sort_ts
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        entry.id,
        entry.customerName,
        entry.carModelAndWheelSize,
        entry.category,
        entry.beforePhotoDataUrl,
        entry.afterPhotoDataUrl,
        entry.createdAt,
        Date.now(),
      ]
    );
    return entry;
  }

  async deleteWorkEntry(id: string): Promise<boolean> {
    const res = await this.getPool().query('DELETE FROM work_entries WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async listReviewEntries(): Promise<ReviewEntry[]> {
    const res = await this.getPool().query<{
      id: string;
      customer_name: string;
      car_or_alloy_model: string;
      rating: number;
      review_text: string;
      wheel_photo_data_url: string | null;
      created_at: string;
      verified: boolean;
    }>(
      `SELECT id, customer_name, car_or_alloy_model, rating, review_text,
              wheel_photo_data_url, created_at, verified
       FROM review_entries
       ORDER BY created_at DESC, sort_ts DESC`
    );

    return res.rows.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      carOrAlloyModel: r.car_or_alloy_model,
      rating: r.rating,
      reviewText: r.review_text,
      wheelPhotoDataUrl: r.wheel_photo_data_url || undefined,
      createdAt: r.created_at,
      verified: Boolean(r.verified),
    }));
  }

  async addReviewEntry(entry: ReviewEntry): Promise<ReviewEntry> {
    await this.getPool().query(
      `INSERT INTO review_entries (
        id, customer_name, car_or_alloy_model, rating, review_text,
        wheel_photo_data_url, created_at, verified, sort_ts
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entry.id,
        entry.customerName,
        entry.carOrAlloyModel,
        entry.rating,
        entry.reviewText,
        entry.wheelPhotoDataUrl || null,
        entry.createdAt,
        Boolean(entry.verified),
        Date.now(),
      ]
    );
    return entry;
  }

  async toggleReviewVerified(id: string, forceState?: boolean): Promise<ReviewEntry | null> {
    const res = await this.getPool().query<{
      id: string;
      customer_name: string;
      car_or_alloy_model: string;
      rating: number;
      review_text: string;
      wheel_photo_data_url: string | null;
      created_at: string;
      verified: boolean;
    }>(
      `SELECT id, customer_name, car_or_alloy_model, rating, review_text,
              wheel_photo_data_url, created_at, verified
       FROM review_entries WHERE id = $1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) return null;

    const nextVerified = typeof forceState === 'boolean' ? forceState : !Boolean(row.verified);
    await this.getPool().query('UPDATE review_entries SET verified = $1 WHERE id = $2', [
      nextVerified,
      id,
    ]);

    return {
      id: row.id,
      customerName: row.customer_name,
      carOrAlloyModel: row.car_or_alloy_model,
      rating: row.rating,
      reviewText: row.review_text,
      wheelPhotoDataUrl: row.wheel_photo_data_url || undefined,
      createdAt: row.created_at,
      verified: nextVerified,
    };
  }

  async deleteReviewEntry(id: string): Promise<boolean> {
    const res = await this.getPool().query('DELETE FROM review_entries WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async listEstimateSubmissions(): Promise<EstimateSubmission[]> {
    const res = await this.getPool().query<{
      id: string;
      name: string;
      phone: string;
      car_model_wheel_size: string;
      service_needed: EstimateSubmission['serviceNeeded'];
      notes: string;
      created_at: string;
      status: 'new' | 'reviewed';
    }>(
      `SELECT id, name, phone, car_model_wheel_size, service_needed,
              notes, created_at, status
       FROM estimate_submissions
       ORDER BY created_at DESC, sort_ts DESC`
    );

    return res.rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      carModelWheelSize: r.car_model_wheel_size,
      serviceNeeded: r.service_needed,
      notes: r.notes,
      createdAt: r.created_at,
      status: r.status,
    }));
  }

  async addEstimateSubmission(entry: EstimateSubmission): Promise<EstimateSubmission> {
    await this.getPool().query(
      `INSERT INTO estimate_submissions (
        id, name, phone, car_model_wheel_size, service_needed,
        notes, created_at, status, sort_ts
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        entry.id,
        entry.name,
        entry.phone,
        entry.carModelWheelSize,
        entry.serviceNeeded,
        entry.notes || '',
        entry.createdAt,
        entry.status || 'new',
        Date.now(),
      ]
    );
    return entry;
  }

  async toggleEstimateStatus(id: string): Promise<EstimateSubmission | null> {
    const res = await this.getPool().query<{
      id: string;
      name: string;
      phone: string;
      car_model_wheel_size: string;
      service_needed: EstimateSubmission['serviceNeeded'];
      notes: string;
      created_at: string;
      status: 'new' | 'reviewed';
    }>(
      `SELECT id, name, phone, car_model_wheel_size, service_needed,
              notes, created_at, status
       FROM estimate_submissions WHERE id = $1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) return null;

    const nextStatus: 'new' | 'reviewed' = row.status === 'reviewed' ? 'new' : 'reviewed';
    await this.getPool().query('UPDATE estimate_submissions SET status = $1 WHERE id = $2', [
      nextStatus,
      id,
    ]);

    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      carModelWheelSize: row.car_model_wheel_size,
      serviceNeeded: row.service_needed,
      notes: row.notes,
      createdAt: row.created_at,
      status: nextStatus,
    };
  }

  async deleteEstimateSubmission(id: string): Promise<boolean> {
    const res = await this.getPool().query('DELETE FROM estimate_submissions WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async importBackupData(snapshot: BackupSnapshot): Promise<void> {
    let client: PgPoolClient | null = null;
    try {
      client = await this.getPool().connect();
      await client.query('BEGIN');
      await client.query('DELETE FROM work_entries');
      await client.query('DELETE FROM review_entries');
      await client.query('DELETE FROM estimate_submissions');

      const baseTs = Date.now();
      for (let idx = 0; idx < snapshot.workEntries.length; idx++) {
        const w = snapshot.workEntries[idx];
        await client.query(
          `INSERT INTO work_entries (
            id, customer_name, car_model_and_wheel_size, category,
            before_photo_data_url, after_photo_data_url, created_at, sort_ts
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            w.id,
            w.customerName,
            w.carModelAndWheelSize,
            w.category,
            w.beforePhotoDataUrl,
            w.afterPhotoDataUrl,
            w.createdAt,
            baseTs - idx,
          ]
        );
      }

      for (let idx = 0; idx < snapshot.reviewEntries.length; idx++) {
        const r = snapshot.reviewEntries[idx];
        await client.query(
          `INSERT INTO review_entries (
            id, customer_name, car_or_alloy_model, rating, review_text,
            wheel_photo_data_url, created_at, verified, sort_ts
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            r.id,
            r.customerName,
            r.carOrAlloyModel,
            r.rating,
            r.reviewText,
            r.wheelPhotoDataUrl || null,
            r.createdAt,
            Boolean(r.verified),
            baseTs - idx,
          ]
        );
      }

      for (let idx = 0; idx < snapshot.estimateSubmissions.length; idx++) {
        const e = snapshot.estimateSubmissions[idx];
        await client.query(
          `INSERT INTO estimate_submissions (
            id, name, phone, car_model_wheel_size, service_needed,
            notes, created_at, status, sort_ts
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            e.id,
            e.name,
            e.phone,
            e.carModelWheelSize,
            e.serviceNeeded,
            e.notes || '',
            e.createdAt,
            e.status || 'new',
            baseTs - idx,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      if (client) {
        await client.query('ROLLBACK');
      }
      throw err;
    } finally {
      client?.release();
    }
  }
}

export function createDatabase(config: DatabaseConfig = {}): AppDatabase {
  const databaseUrl = config.databaseUrl ?? process.env.DATABASE_URL;
  if (databaseUrl && databaseUrl.trim().length > 0) {
    return new PostgresAppDatabase({ ...config, databaseUrl: databaseUrl.trim() });
  }
  return new SqliteAppDatabase(config);
}
