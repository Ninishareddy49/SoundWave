/**
 * @file Transaction Routes
 *
 * POST /api/transactions       — Sync transactions from a device
 * GET  /api/transactions/:userId — Get transactions involving a user
 *
 * Devices record transactions locally (offline-first) and push them
 * to this endpoint when connectivity is restored. The receiver can
 * then query this endpoint to verify a payment was made.
 */

const express = require("express");
const { getDb } = require("../db/sqlite");

const router = express.Router();

/**
 * POST /api/transactions
 * Body: { user_id: string, transactions: Array<Object> }
 *
 * Each transaction object:
 *   { tx_id, type, counterparty, amount, token_ids, status, risk_level, created_at }
 *
 * Returns: { success: true, synced: number, duplicates: number }
 */
router.post("/", (req, res) => {
  try {
    const { user_id, transactions } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: "user_id is required" });
    }
    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: "transactions array is required" });
    }

    const db = getDb();

    // Verify user exists
    const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(user_id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO transactions
        (tx_id, type, sender_id, receiver_id, amount, token_ids, status, risk_level, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let synced = 0;
    let duplicates = 0;

    const insertMany = db.transaction((txs) => {
      for (const tx of txs) {
        // Determine sender/receiver based on transaction type
        const senderId = tx.type === "SEND" ? user_id : tx.counterparty;
        const receiverId = tx.type === "SEND" ? tx.counterparty : user_id;

        const result = insertStmt.run(
          tx.tx_id,
          tx.type,
          senderId,
          receiverId,
          tx.amount,
          JSON.stringify(tx.token_ids || []),
          tx.status || "PENDING",
          tx.risk_level || "LOW",
          tx.created_at || Math.floor(Date.now() / 1000),
        );

        if (result.changes > 0) {
          synced++;
        } else {
          duplicates++;
        }
      }
    });

    insertMany(transactions);

    res.json({
      success: true,
      synced,
      duplicates,
    });
  } catch (err) {
    console.error("Transaction sync error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/transactions/:userId
 * Query params: ?limit=50&type=SEND|RECEIVE
 *
 * Returns all transactions where the user is either sender or receiver.
 * This lets the receiver verify payments made by the sender.
 */
router.get("/:userId", (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, type } = req.query;

    const db = getDb();

    // Verify user exists
    const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    let query;
    let params;

    if (type) {
      query = `
        SELECT * FROM transactions
        WHERE (sender_id = ? OR receiver_id = ?) AND type = ?
        ORDER BY created_at DESC
        LIMIT ?
      `;
      params = [userId, userId, type, parseInt(limit)];
    } else {
      query = `
        SELECT * FROM transactions
        WHERE sender_id = ? OR receiver_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `;
      params = [userId, userId, parseInt(limit)];
    }

    const rows = db.prepare(query).all(...params);

    res.json({
      success: true,
      transactions: rows.map((row) => ({
        ...row,
        token_ids: row.token_ids ? JSON.parse(row.token_ids) : [],
      })),
      count: rows.length,
    });
  } catch (err) {
    console.error("Get transactions error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
