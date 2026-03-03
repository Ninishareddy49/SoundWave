/**
 * @file Token Issuer Service
 *
 * Creates and signs new SoundWave Tokens on behalf of the server.
 * Each token is a bearer instrument with:
 *   - Unique token_id
 *   - Denomination
 *   - Issuer signature (ECDSA P-256)
 *   - Expiry date
 */

const { v4: uuidv4 } = require("uuid");
const { signData, SERVER_PUBLIC_KEY } = require("./cryptoService");
const { getDb } = require("../db/sqlite");

const ISSUER_ID = "soundwave-demo-server";
const TOKEN_EXPIRY_DAYS = 30;
const SUPPORTED_DENOMINATIONS = [1, 2, 5, 10, 20, 50, 100, 500];

/**
 * Issues a new token of the given denomination to a user.
 *
 * @param {number} denomination - Token value (must be in SUPPORTED_DENOMINATIONS).
 * @param {string} userId - Recipient user_id.
 * @returns {Object} The created token.
 */
function issueToken(denomination, userId) {
  if (!SUPPORTED_DENOMINATIONS.includes(denomination)) {
    throw new Error(`Unsupported denomination: ${denomination}`);
  }

  const tokenId = uuidv4();
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + TOKEN_EXPIRY_DAYS * 24 * 3600;

  const token = {
    token_id: tokenId,
    issuer: ISSUER_ID,
    denomination,
    currency: "INR",
    issued_at: issuedAt,
    expires_at: expiresAt,
    custody_chain: [],
  };

  // Create the signing payload (deterministic subset)
  const sigPayload = JSON.stringify({
    token_id: token.token_id,
    issuer: token.issuer,
    denomination: token.denomination,
    currency: token.currency,
    issued_at: token.issued_at,
    expires_at: token.expires_at,
  });

  token.issuer_signature = signData(sigPayload);

  // Record in database
  const db = getDb();
  db.prepare(
    `
    INSERT INTO tokens (token_id, denomination, currency, issuer, issued_to,
                        issued_at, expires_at, issuer_signature, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
  `,
  ).run(
    token.token_id,
    token.denomination,
    token.currency,
    token.issuer,
    userId,
    token.issued_at,
    token.expires_at,
    token.issuer_signature,
  );

  return token;
}

/**
 * Issues multiple tokens to reach a target amount using greedy denomination selection.
 *
 * @param {number} amount - Target amount.
 * @param {string} userId - Recipient user_id.
 * @returns {Object} { tokens: Array, totalIssued: number }
 */
function issueTokensForAmount(amount, userId) {
  const tokens = [];
  let remaining = amount;

  // Greedy: use largest denominations first
  const sortedDenoms = [...SUPPORTED_DENOMINATIONS].sort((a, b) => b - a);

  for (const denom of sortedDenoms) {
    while (remaining >= denom) {
      tokens.push(issueToken(denom, userId));
      remaining -= denom;
    }
  }

  return {
    tokens,
    totalIssued: amount - remaining,
  };
}

module.exports = {
  issueToken,
  issueTokensForAmount,
  ISSUER_ID,
  SUPPORTED_DENOMINATIONS,
};
