/**
 * @file SQLite Database Schema
 *
 * Creates all tables required by SoundWave Pay:
 *   - users: device owner identity and keypair
 *   - tokens: bearer token wallet
 *   - spent_tokens: prevent reuse of sent tokens
 *   - received_token_ids: detect duplicate incoming tokens
 *   - transactions: payment history
 *   - sync_queue: pending server synchronization
 *
 * IMPORTANT: All database access goes through storageService.getDatabase()
 * to avoid multiple native handles on New Architecture.
 */

/** SQL to create all tables (safe to run on every launch). */
export const CREATE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT UNIQUE,
    public_key    TEXT NOT NULL,
    private_key   TEXT,
    balance_confirmed   REAL DEFAULT 0,
    balance_unconfirmed REAL DEFAULT 0,
    last_synced_at      INTEGER
  );

  CREATE TABLE IF NOT EXISTS tokens (
    token_id      TEXT PRIMARY KEY,
    denomination  REAL NOT NULL,
    issued_at     INTEGER NOT NULL,
    expires_at    INTEGER NOT NULL,
    issuer_sig    TEXT NOT NULL,
    custody_chain TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'AVAILABLE',
    direction     TEXT,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS spent_tokens (
    token_id      TEXT PRIMARY KEY,
    spent_at      INTEGER NOT NULL,
    spent_to      TEXT
  );

  CREATE TABLE IF NOT EXISTS received_token_ids (
    token_id      TEXT PRIMARY KEY,
    received_at   INTEGER NOT NULL,
    received_from TEXT
  );

  CREATE TABLE IF NOT EXISTS transactions (
    tx_id         TEXT PRIMARY KEY,
    type          TEXT NOT NULL,
    counterparty  TEXT,
    amount        REAL NOT NULL,
    token_ids     TEXT,
    status        TEXT NOT NULL DEFAULT 'PENDING',
    risk_level    TEXT DEFAULT 'LOW',
    created_at    INTEGER NOT NULL,
    synced_at     INTEGER
  );

  CREATE TABLE IF NOT EXISTS sync_queue (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    payload       TEXT NOT NULL,
    created_at    INTEGER NOT NULL,
    attempts      INTEGER DEFAULT 0,
    last_attempt  INTEGER,
    status        TEXT NOT NULL DEFAULT 'PENDING'
  );

  CREATE TABLE IF NOT EXISTS change_requests (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_id            TEXT NOT NULL,
    change_amount    REAL NOT NULL,
    spent_token_ids  TEXT NOT NULL,
    status           TEXT NOT NULL DEFAULT 'PENDING',
    created_at       INTEGER NOT NULL,
    settled_at       INTEGER
  );
`;

/** SQL to drop all tables (used for wallet reset). */
export const DROP_TABLES_SQL = `
  DROP TABLE IF EXISTS change_requests;
  DROP TABLE IF EXISTS sync_queue;
  DROP TABLE IF EXISTS transactions;
  DROP TABLE IF EXISTS received_token_ids;
  DROP TABLE IF EXISTS spent_tokens;
  DROP TABLE IF EXISTS tokens;
  DROP TABLE IF EXISTS users;
`;
