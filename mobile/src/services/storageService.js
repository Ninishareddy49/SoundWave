/**
 * @file Storage Service — SQLite CRUD Helpers
 *
 * Provides all database operations for the SoundWave Pay app.
 * Wraps expo-sqlite with typed query helpers for every table.
 */

import * as SQLite from "expo-sqlite";
import { CREATE_TABLES_SQL, DROP_TABLES_SQL } from "../db/schema";

let db = null;

// ────────────────────────────────────────────────
//  Database Lifecycle
// ────────────────────────────────────────────────

/**
 * Opens (or returns the existing) SQLite database connection.
 * All code MUST use this single handle — never call openDatabaseSync elsewhere.
 *
 * @returns {import('expo-sqlite').SQLiteDatabase}
 */
export function getDatabase() {
  if (!db) {
    db = SQLite.openDatabaseSync("soundwave.db");
  }
  return db;
}

/**
 * Creates all tables if they don't exist.
 * Safe to call on every app launch.
 */
export function initializeDatabase() {
  const database = getDatabase();
  database.execSync(CREATE_TABLES_SQL);
}

/**
 * Resets the entire database (drops and re-creates all tables).
 */
export function resetAll() {
  const database = getDatabase();
  database.execSync(DROP_TABLES_SQL);
  database.execSync(CREATE_TABLES_SQL);
}

// ────────────────────────────────────────────────
//  User Operations
// ────────────────────────────────────────────────

/**
 * Saves or updates the current user in the database.
 *
 * @param {Object} user - { id, username, public_key, private_key }
 * @returns {Promise<void>}
 */
export function saveUser(user) {
  const database = getDatabase();
  database.runSync(
    `INSERT OR REPLACE INTO users (id, username, public_key, private_key, balance_confirmed, balance_unconfirmed, last_synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      user.username,
      user.public_key,
      user.private_key || null,
      0,
      0,
      null,
    ],
  );
}

/**
 * Gets the current user from the database.
 *
 * @returns {Promise<Object|null>}
 */
export function getUser() {
  const database = getDatabase();
  return database.getFirstSync("SELECT * FROM users LIMIT 1");
}

/**
 * Updates the user's balance fields.
 *
 * @param {string} userId
 * @param {number} confirmed
 * @param {number} unconfirmed
 * @returns {Promise<void>}
 */
export function updateBalances(userId, confirmed, unconfirmed) {
  const database = getDatabase();
  database.runSync(
    "UPDATE users SET balance_confirmed = ?, balance_unconfirmed = ? WHERE id = ?",
    [confirmed, unconfirmed, userId],
  );
}

// ────────────────────────────────────────────────
//  Token Operations
// ────────────────────────────────────────────────

/**
 * Inserts a token into the wallet.
 *
 * @param {Object} token - Full SWT token object.
 * @param {string} status - AVAILABLE | UNCONFIRMED | CONFIRMED | SPENT
 * @param {string} direction - RECEIVED | SENT
 * @returns {Promise<void>}
 */
export function insertToken(
  token,
  status = "AVAILABLE",
  direction = null,
) {
  const database = getDatabase();
  database.runSync(
    `INSERT OR REPLACE INTO tokens (token_id, denomination, issued_at, expires_at, issuer_sig, custody_chain, status, direction, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      token.token_id,
      token.denomination,
      token.issued_at,
      token.expires_at,
      token.issuer_sig,
      JSON.stringify(token.custody_chain),
      status,
      direction,
      Math.floor(Date.now() / 1000),
    ],
  );
}

/**
 * Inserts multiple tokens in a batch.
 *
 * @param {Array<Object>} tokens - Array of SWT token objects.
 * @param {string} status
 * @param {string} direction
 * @returns {Promise<void>}
 */
export function insertTokensBatch(
  tokens,
  status = "AVAILABLE",
  direction = null,
) {
  const database = getDatabase();
  for (const token of tokens) {
    insertToken(token, status, direction);
  }
}

/**
 * Gets all tokens with a specific status.
 *
 * @param {string} status - AVAILABLE | UNCONFIRMED | CONFIRMED | SPENT
 * @returns {Promise<Array<Object>>} Tokens with parsed custody_chain.
 */
export function getTokensByStatus(status) {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM tokens WHERE status = ? ORDER BY denomination DESC",
    [status],
  );
  return rows.map(parseTokenRow);
}

/**
 * Gets all available (spendable) tokens.
 *
 * @returns {Promise<Array<Object>>}
 */
export function getAvailableTokens() {
  return getTokensByStatus("AVAILABLE");
}

/**
 * Gets all tokens (any status).
 *
 * @returns {Promise<Array<Object>>}
 */
export function getAllTokens() {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM tokens ORDER BY created_at DESC",
  );
  return rows.map(parseTokenRow);
}

/**
 * Updates a token's status.
 *
 * @param {string} tokenId
 * @param {string} newStatus
 * @returns {Promise<void>}
 */
export function updateTokenStatus(tokenId, newStatus) {
  const database = getDatabase();
  database.runSync("UPDATE tokens SET status = ? WHERE token_id = ?", [
    newStatus,
    tokenId,
  ]);
}

/**
 * Marks multiple tokens as SPENT.
 *
 * @param {string[]} tokenIds
 * @returns {Promise<void>}
 */
export function markTokensSpent(tokenIds) {
  const database = getDatabase();
  for (const id of tokenIds) {
    database.runSync(
      "UPDATE tokens SET status = ?, direction = ? WHERE token_id = ?",
      ["SPENT", "SENT", id],
    );
  }
}

/**
 * Gets the count of tokens grouped by denomination for a given status.
 *
 * @param {string} status
 * @returns {Promise<Array<{denomination: number, count: number}>>}
 */
export function getTokenCountsByDenomination(status = "AVAILABLE") {
  const database = getDatabase();
  return database.getAllSync(
    "SELECT denomination, COUNT(*) as count FROM tokens WHERE status = ? GROUP BY denomination ORDER BY denomination DESC",
    [status],
  );
}

/**
 * Calculates the total balance for a given token status.
 *
 * @param {string} status
 * @returns {Promise<number>}
 */
export function calculateBalance(status) {
  const database = getDatabase();
  const result = database.getFirstSync(
    "SELECT COALESCE(SUM(denomination), 0) as total FROM tokens WHERE status = ?",
    [status],
  );
  return result?.total || 0;
}

/**
 * Parses a token row from SQLite, converting JSON strings back to objects.
 *
 * @param {Object} row - Raw database row.
 * @returns {Object} Token with parsed custody_chain.
 */
function parseTokenRow(row) {
  return {
    ...row,
    custody_chain: row.custody_chain ? JSON.parse(row.custody_chain) : [],
  };
}

// ────────────────────────────────────────────────
//  Spent Token Tracking
// ────────────────────────────────────────────────

/**
 * Records a token as spent (by this device).
 *
 * @param {string} tokenId
 * @param {string} spentTo - Recipient user_id.
 * @returns {Promise<void>}
 */
export function addSpentToken(tokenId, spentTo) {
  const database = getDatabase();
  database.runSync(
    "INSERT OR IGNORE INTO spent_tokens (token_id, spent_at, spent_to) VALUES (?, ?, ?)",
    [tokenId, Math.floor(Date.now() / 1000), spentTo],
  );
}

/**
 * Checks if a token has been spent by this device.
 *
 * @param {string} tokenId
 * @returns {Promise<boolean>}
 */
export function isTokenSpent(tokenId) {
  const database = getDatabase();
  const row = database.getFirstSync(
    "SELECT token_id FROM spent_tokens WHERE token_id = ?",
    [tokenId],
  );
  return row !== null;
}

// ────────────────────────────────────────────────
//  Received Token Tracking
// ────────────────────────────────────────────────

/**
 * Records a token as received (for duplicate detection).
 *
 * @param {string} tokenId
 * @param {string} receivedFrom - Sender user_id.
 * @returns {Promise<void>}
 */
export function addReceivedToken(tokenId, receivedFrom) {
  const database = getDatabase();
  database.runSync(
    "INSERT OR IGNORE INTO received_token_ids (token_id, received_at, received_from) VALUES (?, ?, ?)",
    [tokenId, Math.floor(Date.now() / 1000), receivedFrom],
  );
}

/**
 * Checks if a token has been seen before (received previously).
 *
 * @param {string} tokenId
 * @returns {Promise<boolean>}
 */
export function isTokenSeen(tokenId) {
  const database = getDatabase();
  const row = database.getFirstSync(
    "SELECT token_id FROM received_token_ids WHERE token_id = ?",
    [tokenId],
  );
  return row !== null;
}

// ────────────────────────────────────────────────
//  Transaction Operations
// ────────────────────────────────────────────────

/**
 * Records a transaction in the history.
 *
 * @param {Object} tx
 * @returns {Promise<void>}
 */
export function insertTransaction(tx) {
  const database = getDatabase();
  database.runSync(
    `INSERT INTO transactions (tx_id, type, counterparty, amount, token_ids, status, risk_level, created_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tx.tx_id,
      tx.type,
      tx.counterparty || null,
      tx.amount,
      JSON.stringify(tx.token_ids || []),
      tx.status || "PENDING",
      tx.risk_level || "LOW",
      tx.created_at || Math.floor(Date.now() / 1000),
      tx.synced_at || null,
    ],
  );
}

/**
 * Gets all transactions, newest first.
 *
 * @param {number} limit - Max number of transactions to return.
 * @returns {Promise<Array<Object>>}
 */
export function getTransactions(limit = 50) {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM transactions ORDER BY created_at DESC LIMIT ?",
    [limit],
  );
  return rows.map((row) => ({
    ...row,
    token_ids: row.token_ids ? JSON.parse(row.token_ids) : [],
  }));
}

/**
 * Gets transactions filtered by type.
 *
 * @param {string} type - SEND | RECEIVE
 * @param {number} limit
 * @returns {Promise<Array<Object>>}
 */
export function getTransactionsByType(type, limit = 50) {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM transactions WHERE type = ? ORDER BY created_at DESC LIMIT ?",
    [type, limit],
  );
  return rows.map((row) => ({
    ...row,
    token_ids: row.token_ids ? JSON.parse(row.token_ids) : [],
  }));
}

/**
 * Updates a transaction's status.
 *
 * @param {string} txId
 * @param {string} status
 * @returns {Promise<void>}
 */
export function updateTransactionStatus(txId, status) {
  const database = getDatabase();
  database.runSync(
    "UPDATE transactions SET status = ?, synced_at = ? WHERE tx_id = ?",
    [status, Math.floor(Date.now() / 1000), txId],
  );
}

// ────────────────────────────────────────────────
//  Sync Queue Operations
// ────────────────────────────────────────────────

/**
 * Adds a sync payload to the queue.
 *
 * @param {string} payload - JSON payload of tokens to sync.
 * @returns {Promise<void>}
 */
export function addToSyncQueue(payload) {
  const database = getDatabase();
  database.runSync(
    "INSERT INTO sync_queue (payload, created_at, status) VALUES (?, ?, ?)",
    [payload, Math.floor(Date.now() / 1000), "PENDING"],
  );
}

/**
 * Gets all pending sync queue items.
 *
 * @returns {Promise<Array<Object>>}
 */
export function getPendingSyncItems() {
  const database = getDatabase();
  return database.getAllSync(
    "SELECT * FROM sync_queue WHERE status = ? ORDER BY created_at ASC",
    ["PENDING"],
  );
}

/**
 * Marks a sync queue item as synced.
 *
 * @param {number} id
 * @returns {Promise<void>}
 */
export function markSyncItemComplete(id) {
  const database = getDatabase();
  database.runSync(
    "UPDATE sync_queue SET status = ?, last_attempt = ? WHERE id = ?",
    ["SYNCED", Math.floor(Date.now() / 1000), id],
  );
}

/**
 * Increments the attempt count for a sync item.
 *
 * @param {number} id
 * @returns {Promise<void>}
 */
export function incrementSyncAttempt(id) {
  const database = getDatabase();
  database.runSync(
    "UPDATE sync_queue SET attempts = attempts + 1, last_attempt = ? WHERE id = ?",
    [Math.floor(Date.now() / 1000), id],
  );
}

// ────────────────────────────────────────────────
//  Unsynced Transaction Helpers
// ────────────────────────────────────────────────

/**
 * Gets all transactions that have not been synced to the server yet.
 *
 * @returns {Array<Object>}
 */
export function getUnsyncedTransactions() {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM transactions WHERE synced_at IS NULL ORDER BY created_at ASC",
  );
  return rows.map((row) => ({
    ...row,
    token_ids: row.token_ids ? JSON.parse(row.token_ids) : [],
  }));
}

/**
 * Marks transactions as synced (sets synced_at timestamp).
 *
 * @param {string[]} txIds - Array of transaction IDs that were synced.
 */
export function markTransactionsSynced(txIds) {
  const database = getDatabase();
  const now = Math.floor(Date.now() / 1000);
  for (const txId of txIds) {
    database.runSync(
      "UPDATE transactions SET synced_at = ?, status = ? WHERE tx_id = ?",
      [now, "CONFIRMED", txId],
    );
  }
}

// ────────────────────────────────────────────────
//  Change Request Operations
// ────────────────────────────────────────────────

/**
 * Stores a change-owed request after a payment where change > 0.
 * The change is claimed back from the server on next sync.
 *
 * @param {string} txId - The transaction ID of the payment.
 * @param {number} changeAmount - Amount of change owed to the sender.
 * @param {string[]} spentTokenIds - Token IDs that were spent in the payment.
 */
export function insertChangeRequest(txId, changeAmount, spentTokenIds) {
  const database = getDatabase();
  database.runSync(
    `INSERT OR IGNORE INTO change_requests
       (tx_id, change_amount, spent_token_ids, status, created_at)
     VALUES (?, ?, ?, 'PENDING', ?)`,
    [txId, changeAmount, JSON.stringify(spentTokenIds), Math.floor(Date.now() / 1000)],
  );
}

/**
 * Gets all pending change requests (not yet settled by server).
 *
 * @returns {Array<Object>}
 */
export function getPendingChangeRequests() {
  const database = getDatabase();
  const rows = database.getAllSync(
    "SELECT * FROM change_requests WHERE status = 'PENDING' ORDER BY created_at ASC",
  );
  return rows.map((row) => ({
    ...row,
    spent_token_ids: row.spent_token_ids ? JSON.parse(row.spent_token_ids) : [],
  }));
}

/**
 * Marks a change request as settled.
 *
 * @param {number} id - The change_request row id.
 */
export function markChangeRequestSettled(id) {
  const database = getDatabase();
  database.runSync(
    "UPDATE change_requests SET status = 'SETTLED', settled_at = ? WHERE id = ?",
    [Math.floor(Date.now() / 1000), id],
  );
}

/**
 * Returns total pending change amount (₹ owed but not yet settled).
 *
 * @returns {number}
 */
export function getPendingChangeTotal() {
  const database = getDatabase();
  const result = database.getFirstSync(
    "SELECT COALESCE(SUM(change_amount), 0) as total FROM change_requests WHERE status = 'PENDING'",
  );
  return result?.total || 0;
}
