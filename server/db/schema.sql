-- SoundWave Pay Server Database Schema
-- SQLite — run via better-sqlite3

-- Users table
CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    public_key TEXT NOT NULL,
    balance REAL DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Issued tokens (master ledger)
CREATE TABLE IF NOT EXISTS tokens (
    token_id TEXT PRIMARY KEY,
    denomination REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    issuer TEXT NOT NULL,
    issued_to TEXT NOT NULL,
    issued_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    issuer_signature TEXT NOT NULL,
    custody_chain TEXT DEFAULT '[]',
    status TEXT DEFAULT 'ACTIVE',  -- ACTIVE | REDEEMED | REVOKED | EXPIRED
    redeemed_by TEXT,
    redeemed_at INTEGER,
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Double-spend detection: every token_id that's been redeemed
CREATE TABLE IF NOT EXISTS redeemed_tokens (
    token_id TEXT PRIMARY KEY,
    redeemed_by TEXT NOT NULL,
    redeemed_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Transaction history (synced from devices)
CREATE TABLE IF NOT EXISTS transactions (
    tx_id TEXT PRIMARY KEY,
    type TEXT NOT NULL,               -- SEND | RECEIVE
    sender_id TEXT NOT NULL,          -- user who sent the payment
    receiver_id TEXT,                 -- user who received the payment
    amount REAL NOT NULL,
    token_ids TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'PENDING',
    risk_level TEXT DEFAULT 'LOW',
    created_at INTEGER NOT NULL,
    synced_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Sync log
CREATE TABLE IF NOT EXISTS sync_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    tokens_submitted INTEGER DEFAULT 0,
    tokens_confirmed INTEGER DEFAULT 0,
    tokens_rejected INTEGER DEFAULT 0,
    tokens_issued INTEGER DEFAULT 0,
    notes TEXT,
    synced_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_tokens_issued_to ON tokens(issued_to);
CREATE INDEX IF NOT EXISTS idx_tokens_status ON tokens(status);
CREATE INDEX IF NOT EXISTS idx_sync_user ON sync_log(user_id);
