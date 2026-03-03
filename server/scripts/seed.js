/**
 * @file Database Seed Script
 *
 * Run with: node scripts/seed.js
 *
 * Seeds the server database with a demo user and some tokenized balance.
 */

const { initDatabase, getDb } = require("../db/sqlite");
const { issueTokensForAmount } = require("../services/tokenIssuer");
const { v4: uuidv4 } = require("uuid");

function seed() {
  initDatabase();
  const db = getDb();

  console.log("Seeding database...");

  // Create demo user
  const userId = uuidv4();
  const username = "demo_user";
  const publicKey = "demo_public_key_placeholder";

  db.prepare(
    `
    INSERT OR REPLACE INTO users (user_id, username, public_key, balance)
    VALUES (?, ?, ?, 0)
  `,
  ).run(userId, username, publicKey);

  console.log(`Created demo user: ${username} (${userId})`);

  // Issue demo tokens (₹1000 worth)
  const { tokens, totalIssued } = issueTokensForAmount(1000, userId);

  // Update user balance
  db.prepare("UPDATE users SET balance = ? WHERE user_id = ?").run(
    totalIssued,
    userId,
  );

  console.log(`Issued ${tokens.length} tokens totaling ₹${totalIssued}`);
  console.log("Demo tokens by denomination:");

  const denomCounts = {};
  tokens.forEach((t) => {
    denomCounts[t.denomination] = (denomCounts[t.denomination] || 0) + 1;
  });
  Object.entries(denomCounts)
    .sort(([a], [b]) => Number(b) - Number(a))
    .forEach(([d, c]) => console.log(`  ₹${d} × ${c}`));

  console.log("\nSeed complete!");
}

seed();
