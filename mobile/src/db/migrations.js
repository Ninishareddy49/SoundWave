/**
 * @file Database Migrations
 *
 * Handles schema versioning for future upgrades.
 * Currently at version 1 (initial schema).
 */

const CURRENT_VERSION = 1;

/**
 * Runs any pending migrations to bring the DB to the current schema version.
 *
 * @param {import('expo-sqlite').SQLiteDatabase} db
 * @returns {Promise<void>}
 */
export async function runMigrations(db) {
  // Create version tracking table
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY
    );
  `);

  const row = await db.getFirstAsync(
    "SELECT MAX(version) as v FROM schema_version",
  );
  const currentVersion = row?.v || 0;

  if (currentVersion < 1) {
    // Version 1 is handled by schema.js initializeDatabase
    await db.runAsync(
      "INSERT OR REPLACE INTO schema_version (version) VALUES (?)",
      [1],
    );
  }

  // Future migrations go here:
  // if (currentVersion < 2) { ... }
}
