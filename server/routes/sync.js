/**
 * @file Sync Routes
 *
 * POST /api/sync — Process token sync from mobile client.
 *
 * Flow:
 *   1. Client submits unconfirmed tokens
 *   2. Server validates each token (double-spend check, signature verify)
 *   3. Confirmed tokens are redeemed; rejected tokens are flagged
 *   4. Server issues fresh tokens for confirmed amounts
 *   5. Returns results + fresh tokens to client
 */

const express = require("express");
const { getDb } = require("../db/sqlite");
const { processTokenBatch } = require("../services/doubleSpendChecker");
const { issueTokensForAmount } = require("../services/tokenIssuer");

const router = express.Router();

/**
 * POST /api/sync        (base route)
 * POST /api/sync/tokens  (explicit alias — both are identical)
 * Body: { user_id: string, tokens: Array<Object> }
 *
 * Returns: {
 *   confirmed: string[],         // confirmed token_ids
 *   rejected: Array<{token_id, error}>,
 *   fresh_tokens: Array<Object>,  // newly issued replacement tokens
 *   total_confirmed: number,
 *   total_rejected: number,
 *   fresh_amount: number,
 * }
 */
function handleTokenSync(req, res) {
  try {
    const { user_id, tokens } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: "user_id is required" });
    }

    if (!tokens || !Array.isArray(tokens) || tokens.length === 0) {
      return res.status(400).json({ error: "tokens array is required" });
    }

    const db = getDb();

    // Verify user exists
    const user = db
      .prepare("SELECT * FROM users WHERE user_id = ?")
      .get(user_id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Process tokens (validate + redeem)
    const { confirmed, rejected } = processTokenBatch(tokens, user_id);

    // Calculate confirmed amount
    const confirmedAmount = tokens
      .filter((t) => confirmed.includes(t.token_id))
      .reduce((sum, t) => sum + t.denomination, 0);

    // Issue fresh tokens for the confirmed amount
    let freshTokens = [];
    if (confirmedAmount > 0) {
      const result = issueTokensForAmount(confirmedAmount, user_id);
      freshTokens = result.tokens;
    }

    // Log the sync
    db.prepare(
      `
      INSERT INTO sync_log (user_id, tokens_submitted, tokens_confirmed, tokens_rejected, tokens_issued)
      VALUES (?, ?, ?, ?, ?)
    `,
    ).run(
      user_id,
      tokens.length,
      confirmed.length,
      rejected.length,
      freshTokens.length,
    );

    res.json({
      success: true,
      confirmed,
      rejected,
      fresh_tokens: freshTokens,
      total_confirmed: confirmed.length,
      total_rejected: rejected.length,
      fresh_amount: confirmedAmount,
    });
  } catch (err) {
    console.error("Sync error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
}

// Both routes handle token sync
router.post("/", handleTokenSync);
router.post("/tokens", handleTokenSync);

/**
 * POST /api/sync/change
 * Body: { user_id: string, requests: Array<{id, tx_id, change_amount, spent_token_ids}> }
 *
 * Change settlement flow:
 *   1. Sender paid ₹94 but spent a ₹100 token → change = ₹6
 *   2. Receiver got the ₹100 token and submitted it in their normal sync
 *   3. On sender's sync, they submit change claims here
 *   4. Server checks: is the spent token in redeemed_tokens?
 *   5. Yes → issue change tokens back to sender
 *   6. No  → token not yet confirmed, try again next sync
 *
 * Returns: { settled: [{id, tokens}], still_pending: number }
 */
router.post("/change", (req, res) => {
  try {
    const { user_id, requests } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: "user_id is required" });
    }
    if (!requests || !Array.isArray(requests) || requests.length === 0) {
      return res.status(400).json({ error: "requests array is required" });
    }

    const db = getDb();

    // Verify sender user exists
    const user = db.prepare("SELECT * FROM users WHERE user_id = ?").get(user_id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const settled = [];
    let stillPending = 0;

    for (const req of requests) {
      const { id, tx_id, change_amount, spent_token_ids } = req;

      if (!change_amount || change_amount <= 0 || !spent_token_ids?.length) {
        continue;
      }

      // Check if ALL the spent tokens are confirmed as redeemed by the server.
      // The receiver's sync will have inserted them into redeemed_tokens.
      const placeholders = spent_token_ids.map(() => "?").join(", ");
      const redeemedRows = db
        .prepare(
          `SELECT token_id FROM redeemed_tokens WHERE token_id IN (${placeholders})`
        )
        .all(...spent_token_ids);

      const allConfirmed = redeemedRows.length === spent_token_ids.length;

      if (!allConfirmed) {
        // Tokens not yet confirmed — sender needs to try again later
        stillPending++;
        continue;
      }

      // Guard: don't issue change for same tx_id twice
      const alreadySettled = db
        .prepare("SELECT id FROM sync_log WHERE user_id = ? AND notes = ?")
        .get(user_id, `change:${tx_id}`);

      if (alreadySettled) {
        // Already issued — mark as settled without re-issuing
        settled.push({ id, tokens: [] });
        continue;
      }

      // Issue fresh change tokens back to the sender
      const { tokens: changeTokens } = issueTokensForAmount(change_amount, user_id);

      // Record to prevent duplicate issuance
      db.prepare(
        `INSERT INTO sync_log (user_id, tokens_submitted, tokens_confirmed, tokens_rejected, tokens_issued, notes)
         VALUES (?, 0, 0, 0, ?, ?)`
      ).run(user_id, changeTokens.length, `change:${tx_id}`);

      settled.push({ id, tokens: changeTokens });
    }

    res.json({
      success: true,
      settled,
      still_pending: stillPending,
    });
  } catch (err) {
    console.error("Change settlement error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;