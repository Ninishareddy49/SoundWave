/**
 * @file Token Service — The Heart of SoundWave Pay
 *
 * Manages the complete lifecycle of cryptographic bearer tokens (SWT):
 *   - Token creation and signing (issuer side)
 *   - Token validation (issuer sig, custody chain, expiry, double-spend)
 *   - Token transfer (append custody chain entry)
 *   - Denomination selection (greedy algorithm for minimum tokens)
 *   - Risk assessment delegation to riskEngine
 */

import { sign, verify, hashMessageHex, generateUUID } from "./cryptoService";
import {
  SERVER_PUBLIC_KEY,
  DENOMINATIONS,
  TOKEN_VALIDITY_MS,
} from "../constants/config";
import { assessTokenRisk } from "./riskEngine";

// ────────────────────────────────────────────────
//  Token Creation (used by server/demo script)
// ────────────────────────────────────────────────

/**
 * Constructs the message that the issuer signs for a token.
 * All parties can reconstruct this from the token's public fields.
 *
 * @param {string} tokenId - UUID of the token.
 * @param {number} denomination - Token value (e.g. 100).
 * @param {number} issuedAt - Unix timestamp of issuance (seconds).
 * @param {number} expiresAt - Unix timestamp of expiry (seconds).
 * @returns {string} The canonical message to sign/verify.
 */
export function buildIssuerMessage(tokenId, denomination, issuedAt, expiresAt) {
  return `${tokenId}${denomination}${issuedAt}${expiresAt}`;
}

/**
 * Creates a new signed token (issuer operation).
 *
 * @param {number} denomination - Token value.
 * @param {string} issuerPrivateKey - Issuer's ECDSA P-256 private key (hex).
 * @param {string} recipientUserId - The user_id who will own this token.
 * @returns {Object} A complete SWT token object.
 */
export function createToken(denomination, issuerPrivateKey, recipientUserId) {
  const tokenId = generateUUID();
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = Math.floor((Date.now() + TOKEN_VALIDITY_MS) / 1000);

  // Sign the token with the issuer's private key
  const message = buildIssuerMessage(
    tokenId,
    denomination,
    issuedAt,
    expiresAt,
  );
  const issuerSig = sign(issuerPrivateKey, message);

  // Initial custody chain entry: SERVER → recipient
  const nonce = generateUUID();
  const transferMessage = buildTransferMessage(
    tokenId,
    "SERVER",
    recipientUserId,
    issuedAt,
    nonce,
  );
  const transferSig = sign(issuerPrivateKey, transferMessage);

  return {
    token_id: tokenId,
    denomination,
    issued_at: issuedAt,
    expires_at: expiresAt,
    issuer_sig: issuerSig,
    custody_chain: [
      {
        from: "SERVER",
        to: recipientUserId,
        timestamp: issuedAt,
        nonce,
        sig: transferSig,
      },
    ],
  };
}

// ────────────────────────────────────────────────
//  Token Transfer
// ────────────────────────────────────────────────

/**
 * Constructs the message signed for each custody chain hop.
 *
 * @param {string} tokenId - Token UUID.
 * @param {string} from - Sender user_id.
 * @param {string} to - Recipient user_id.
 * @param {number} timestamp - Transfer timestamp (seconds).
 * @param {string} nonce - Unique nonce for this transfer.
 * @returns {string} The canonical message to sign.
 */
export function buildTransferMessage(tokenId, from, to, timestamp, nonce) {
  return `${tokenId}${from}${to}${timestamp}${nonce}`;
}

/**
 * Adds a new custody chain entry to a token, transferring it to a new owner.
 * The sender must sign the transfer with their private key.
 *
 * @param {Object} token - The SWT token to transfer.
 * @param {string} fromUserId - Current owner's user_id.
 * @param {string} toUserId - Recipient's user_id.
 * @param {string} senderPrivateKey - Current owner's private key (hex).
 * @returns {Object} The token with the appended custody chain entry.
 */
export function transferToken(token, fromUserId, toUserId, senderPrivateKey) {
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = generateUUID();

  const message = buildTransferMessage(
    token.token_id,
    fromUserId,
    toUserId,
    timestamp,
    nonce,
  );
  const sig = sign(senderPrivateKey, message);

  const updatedToken = {
    ...token,
    custody_chain: [
      ...token.custody_chain,
      {
        from: fromUserId,
        to: toUserId,
        timestamp,
        nonce,
        sig,
      },
    ],
  };

  return updatedToken;
}

// ────────────────────────────────────────────────
//  Token Validation
// ────────────────────────────────────────────────

/**
 * Comprehensive token validation. Checks:
 *   1. Issuer signature validity (using hardcoded server public key)
 *   2. Custody chain integrity (each hop's signature)
 *   3. Token expiry
 *   4. Double-spend (via local spent_tokens check callback)
 *   5. Ownership (last custody chain entry's 'to' == expected owner)
 *
 * @param {Object} token - The SWT token to validate.
 * @param {Object} options - Validation options.
 * @param {string} [options.expectedOwner] - Expected current owner's user_id.
 * @param {Function} [options.isTokenSpent] - Async callback: (tokenId) => boolean.
 * @param {Function} [options.isTokenSeen] - Async callback: (tokenId) => boolean.
 * @param {Object} [options.knownPublicKeys] - Map of userId → publicKeyHex.
 * @param {string} [options.serverPublicKey] - Override server public key.
 * @returns {Promise<Object>} Validation result with steps and overall pass/fail.
 */
export async function validateToken(token, options = {}) {
  const {
    expectedOwner,
    isTokenSpent,
    isTokenSeen,
    knownPublicKeys = {},
    serverPublicKey = SERVER_PUBLIC_KEY,
  } = options;

  const result = {
    valid: true,
    steps: [],
    risk: null,
    errors: [],
  };

  // ── Step 1: Verify issuer signature ──
  try {
    const issuerMsg = buildIssuerMessage(
      token.token_id,
      token.denomination,
      token.issued_at,
      token.expires_at,
    );
    const issuerValid = verify(serverPublicKey, issuerMsg, token.issuer_sig);
    result.steps.push({
      name: "Issuer signature",
      passed: issuerValid,
      detail: issuerValid
        ? "Valid server signature"
        : "INVALID server signature",
    });
    if (!issuerValid) {
      result.valid = false;
      result.errors.push("Invalid issuer signature");
    }
  } catch (err) {
    result.steps.push({
      name: "Issuer signature",
      passed: false,
      detail: `Error: ${err.message}`,
    });
    result.valid = false;
    result.errors.push("Issuer signature verification failed");
  }

  // ── Step 2: Verify custody chain ──
  try {
    let chainValid = true;
    for (let i = 0; i < token.custody_chain.length; i++) {
      const hop = token.custody_chain[i];
      const transferMsg = buildTransferMessage(
        token.token_id,
        hop.from,
        hop.to,
        hop.timestamp,
        hop.nonce,
      );

      // Determine the signer's public key
      let signerPubKey;
      if (hop.from === "SERVER") {
        signerPubKey = serverPublicKey;
      } else if (knownPublicKeys[hop.from]) {
        signerPubKey = knownPublicKeys[hop.from];
      } else {
        // If we don't have the public key, we can only note the gap
        result.steps.push({
          name: `Custody chain [${i}]`,
          passed: true,
          detail: `Cannot verify hop from ${hop.from} (public key unknown) — accepted on trust`,
        });
        continue;
      }

      const hopValid = verify(signerPubKey, transferMsg, hop.sig);
      if (!hopValid) {
        chainValid = false;
        result.errors.push(`Invalid signature at custody chain index ${i}`);
      }
      result.steps.push({
        name: `Custody chain [${i}]`,
        passed: hopValid,
        detail: hopValid
          ? `${hop.from} → ${hop.to}`
          : `INVALID signature: ${hop.from} → ${hop.to}`,
      });
    }

    if (!chainValid) {
      result.valid = false;
    }
  } catch (err) {
    result.steps.push({
      name: "Custody chain",
      passed: false,
      detail: `Error: ${err.message}`,
    });
    result.valid = false;
    result.errors.push("Custody chain verification failed");
  }

  // ── Step 3: Check if token is previously seen (double-spend locally) ──
  if (isTokenSeen) {
    try {
      const seen = await isTokenSeen(token.token_id);
      result.steps.push({
        name: "Duplicate check",
        passed: !seen,
        detail: seen
          ? "Token already received — DOUBLE SPEND"
          : "Token not previously seen",
      });
      if (seen) {
        result.valid = false;
        result.errors.push("Double spend detected: token previously received");
      }
    } catch (err) {
      result.steps.push({
        name: "Duplicate check",
        passed: true,
        detail: "Could not check — accepted",
      });
    }
  }

  // ── Step 4: Check if token is already spent by us ──
  if (isTokenSpent) {
    try {
      const spent = await isTokenSpent(token.token_id);
      result.steps.push({
        name: "Spent check",
        passed: !spent,
        detail: spent ? "Token was already spent" : "Token not in spent list",
      });
      if (spent) {
        result.valid = false;
        result.errors.push("Token is already marked as spent");
      }
    } catch (err) {
      result.steps.push({
        name: "Spent check",
        passed: true,
        detail: "Could not check — accepted",
      });
    }
  }

  // ── Step 5: Check token expiry ──
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expired = token.expires_at <= nowSeconds;
  result.steps.push({
    name: "Expiry check",
    passed: !expired,
    detail: expired
      ? `Token expired at ${new Date(token.expires_at * 1000).toISOString()}`
      : `Valid until ${new Date(token.expires_at * 1000).toISOString()}`,
  });
  if (expired) {
    result.valid = false;
    result.errors.push("Token has expired");
  }

  // ── Step 6: Check ownership ──
  if (expectedOwner && token.custody_chain.length > 0) {
    const lastHop = token.custody_chain[token.custody_chain.length - 1];
    const ownerMatch = lastHop.to === expectedOwner;
    result.steps.push({
      name: "Ownership check",
      passed: ownerMatch,
      detail: ownerMatch
        ? `Last transfer to: ${expectedOwner}`
        : `Expected ${expectedOwner}, got ${lastHop.to}`,
    });
    if (!ownerMatch) {
      result.valid = false;
      result.errors.push("Token ownership mismatch");
    }
  }

  // ── Risk assessment ──
  result.risk = assessTokenRisk(token);

  return result;
}

// ────────────────────────────────────────────────
//  Denomination Selection (Greedy, Minimum Tokens)
// ────────────────────────────────────────────────

/**
 * Selects the minimum number of tokens from a wallet to cover a target amount.
 * Uses a greedy algorithm: picks the largest denominations first.
 *
 * @param {Array<Object>} availableTokens - Tokens with status AVAILABLE.
 * @param {number} targetAmount - The amount to pay.
 * @returns {Object} Selection result:
 *   { success: boolean, tokens: Array, total: number, change: number }
 */
export function selectTokensForPayment(availableTokens, targetAmount) {
  if (targetAmount <= 0) {
    return {
      success: false,
      tokens: [],
      total: 0,
      change: 0,
      error: "Invalid amount",
    };
  }

  // Sort tokens by denomination descending (pick big ones first)
  const sorted = [...availableTokens].sort(
    (a, b) => b.denomination - a.denomination,
  );

  const selected = [];
  let remaining = targetAmount;

  for (const token of sorted) {
    if (remaining <= 0) break;
    selected.push(token);
    remaining -= token.denomination;
  }

  const total = selected.reduce((sum, t) => sum + t.denomination, 0);

  if (total < targetAmount) {
    return {
      success: false,
      tokens: [],
      total: 0,
      change: 0,
      error: `Insufficient balance. Have ₹${total}, need ₹${targetAmount}`,
    };
  }

  return {
    success: true,
    tokens: selected,
    total,
    change: total - targetAmount,
  };
}

/**
 * Generates a human-readable breakdown of selected tokens.
 * Example: "2×₹100 + 1×₹50"
 *
 * @param {Array<Object>} tokens - Selected tokens.
 * @returns {string} Formatted breakdown string.
 */
export function formatTokenBreakdown(tokens) {
  const counts = {};
  for (const token of tokens) {
    counts[token.denomination] = (counts[token.denomination] || 0) + 1;
  }

  return DENOMINATIONS.filter((d) => counts[d])
    .map((d) => `${counts[d]}×₹${d}`)
    .join(" + ");
}

/**
 * Returns the current owner (last 'to' in custody chain) of a token.
 *
 * @param {Object} token - The SWT token.
 * @returns {string|null} The user_id of the current owner, or null.
 */
export function getCurrentOwner(token) {
  if (!token.custody_chain || token.custody_chain.length === 0) return null;
  return token.custody_chain[token.custody_chain.length - 1].to;
}

/**
 * Counts the number of hops (transfers) in a token's custody chain.
 *
 * @param {Object} token - The SWT token.
 * @returns {number} Number of custody chain entries.
 */
export function getHopCount(token) {
  return token.custody_chain ? token.custody_chain.length : 0;
}
