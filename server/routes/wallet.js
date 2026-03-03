/**
 * @file Wallet Routes
 *
 * POST /api/wallet/topup — Top up a user's wallet with fresh tokens.
 * GET  /api/wallet/balance/:userId — Get user balance.
 */

const express = require("express");
const { getDb } = require("../db/sqlite");
const { issueTokensForAmount } = require("../services/tokenIssuer");

const router = express.Router();

/**
 * POST /api/wallet/topup
 * Body: { user_id: string, amount: number }
 *
 * Issues fresh tokens to the user's wallet.
 */
router.post("/topup", (req, res) => {
  try {
    const { user_id, amount } = req.body;

    if (!user_id || !amount || amount <= 0) {
      return res
        .status(400)
        .json({ error: "user_id and positive amount are required" });
    }

    const db = getDb();
    const user = db
      .prepare("SELECT * FROM users WHERE user_id = ?")
      .get(user_id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Issue tokens
    const { tokens, totalIssued } = issueTokensForAmount(amount, user_id);

    // Update user balance
    db.prepare("UPDATE users SET balance = balance + ? WHERE user_id = ?").run(
      totalIssued,
      user_id,
    );

    res.json({
      success: true,
      tokens,
      total_issued: totalIssued,
      token_count: tokens.length,
    });
  } catch (err) {
    console.error("Topup error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/wallet/balance/:userId
 */
router.get("/balance/:userId", (req, res) => {
  try {
    const db = getDb();
    const user = db
      .prepare("SELECT user_id, username, balance FROM users WHERE user_id = ?")
      .get(req.params.userId);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (err) {
    console.error("Balance error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
