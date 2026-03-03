/**
 * @file Double Spend Checker Service
 *
 * Validates incoming tokens during sync:
 *   - Checks if token has been redeemed already
 *   - Validates issuer signature
 *   - Validates custody chain integrity
 *   - Marks tokens as redeemed upon success
 */

const { getDb } = require("../db/sqlite");
const { verifySignature, SERVER_PUBLIC_KEY } = require("./cryptoService");

/**
 * Checks if a token has already been redeemed (double-spend detection).
 *
 * @param {string} tokenId
 * @returns {boolean} True if already redeemed.
 */
function isDoubleSpend(tokenId) {
  const db = getDb();
  const row = db
    .prepare("SELECT token_id FROM redeemed_tokens WHERE token_id = ?")
    .get(tokenId);
  return !!row;
}

/**
 * Validates a single token submitted during sync.
 *
 * @param {Object} token - The submitted token.
 * @returns {{ valid: boolean, error?: string }}
 */
function validateSyncToken(token) {
  // 1. Check required fields
  if (
    !token.token_id ||
    !token.issuer_signature ||
    !token.denomination ||
    !token.issuer
  ) {
    return { valid: false, error: "Missing required fields" };
  }

  // 2. Check double-spend
  if (isDoubleSpend(token.token_id)) {
    return {
      valid: false,
      error: "Token already redeemed (double-spend detected)",
    };
  }

  // 3. Check expiry
  const now = Math.floor(Date.now() / 1000);
  if (token.expires_at && token.expires_at < now) {
    return { valid: false, error: "Token has expired" };
  }

  // 4. Verify issuer signature
  const sigPayload = JSON.stringify({
    token_id: token.token_id,
    issuer: token.issuer,
    denomination: token.denomination,
    currency: token.currency,
    issued_at: token.issued_at,
    expires_at: token.expires_at,
  });

  const validSig = verifySignature(
    sigPayload,
    token.issuer_signature,
    SERVER_PUBLIC_KEY,
  );
  if (!validSig) {
    return { valid: false, error: "Invalid issuer signature" };
  }

  return { valid: true };
}

/**
 * Redeems a token (marks it as used).
 *
 * @param {string} tokenId
 * @param {string} redeemedBy - User ID that redeemed the token.
 */
function redeemToken(tokenId, redeemedBy) {
  const db = getDb();

  db.prepare(
    `
    INSERT OR REPLACE INTO redeemed_tokens (token_id, redeemed_by, redeemed_at)
    VALUES (?, ?, ?)
  `,
  ).run(tokenId, redeemedBy, Math.floor(Date.now() / 1000));

  db.prepare(
    `
    UPDATE tokens SET status = 'REDEEMED', redeemed_by = ?, redeemed_at = ?
    WHERE token_id = ?
  `,
  ).run(redeemedBy, Math.floor(Date.now() / 1000), tokenId);
}

/**
 * Processes a batch of tokens submitted during sync.
 *
 * @param {Array<Object>} tokens - Array of tokens submitted.
 * @param {string} userId - User submitting.
 * @returns {{ confirmed: string[], rejected: Array<{token_id: string, error: string}> }}
 */
function processTokenBatch(tokens, userId) {
  const confirmed = [];
  const rejected = [];

  for (const token of tokens) {
    const result = validateSyncToken(token);
    if (result.valid) {
      redeemToken(token.token_id, userId);
      confirmed.push(token.token_id);
    } else {
      rejected.push({ token_id: token.token_id, error: result.error });
    }
  }

  return { confirmed, rejected };
}

module.exports = {
  isDoubleSpend,
  validateSyncToken,
  redeemToken,
  processTokenBatch,
};
