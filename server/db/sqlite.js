/**
 * @file SQLite Database Wrapper for Server
 *
 * Uses better-sqlite3 for synchronous, high-performance SQLite.
 */

const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "..", "soundwave.db");
const SCHEMA_PATH = path.join(__dirname, "schema.sql");

let db;

/**
 * Initializes the database with schema.
 * @returns {Database} The database instance.
 */
function initDatabase() {
  db = new Database(DB_PATH);

  // Enable WAL mode for better concurrency
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Run schema
  const schema = fs.readFileSync(SCHEMA_PATH, "utf-8");
  db.exec(schema);

  // Migrations: add columns that may not exist in older DBs
  try { db.exec("ALTER TABLE sync_log ADD COLUMN notes TEXT"); } catch (e) { /* already exists */ }

  console.log("Database initialized at:", DB_PATH);
  return db;
}

/**
 * Gets the database instance.
 * @returns {Database}
 */
function getDb() {
  if (!db) {
    return initDatabase();
  }
  return db;
}

module.exports = { initDatabase, getDb };
