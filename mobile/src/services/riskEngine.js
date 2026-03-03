/**
 * @file Risk Engine — Offline Risk Scoring
 *
 * Assesses risk of accepting a token based on local heuristics:
 *   - Custody chain length (more hops → higher risk of double-spend)
 *   - Token expiry proximity (near-expiry tokens may not sync in time)
 *
 * This is a LOCAL-ONLY risk assessment — the definitive double-spend
 * check happens at the server during sync.
 */

import { RISK, EXPIRY_WARNING_DAYS } from "../constants/config";

/**
 * @typedef {Object} RiskAssessment
 * @property {'LOW'|'MEDIUM'|'HIGH'} level - Overall risk level.
 * @property {string[]} warnings - Human-readable warning messages.
 * @property {number} score - Numeric risk score (0-100).
 */

/**
 * Assesses the risk of accepting a single token.
 *
 * Rules:
 *   - Custody chain > MEDIUM_THRESHOLD (3) hops → MEDIUM
 *   - Custody chain > HIGH_THRESHOLD (6) hops   → HIGH
 *   - Token expires within EXPIRY_WARNING_DAYS   → adds warning
 *
 * @param {Object} token - The SWT token to assess.
 * @returns {RiskAssessment} The risk assessment result.
 */
export function assessTokenRisk(token) {
  const warnings = [];
  let score = 0;

  // ── Custody chain length risk ──
  const hops = token.custody_chain ? token.custody_chain.length : 0;

  if (hops > RISK.HIGH_THRESHOLD) {
    score += 70;
    warnings.push(
      `Token has ${hops} custody hops (HIGH risk — long circulation)`,
    );
  } else if (hops > RISK.MEDIUM_THRESHOLD) {
    score += 40;
    warnings.push(`Token has ${hops} custody hops (MEDIUM risk)`);
  } else {
    score += hops * 5; // Small linear increase per hop
  }

  // ── Expiry proximity risk ──
  const nowSeconds = Math.floor(Date.now() / 1000);
  const daysUntilExpiry = (token.expires_at - nowSeconds) / (24 * 60 * 60);

  if (daysUntilExpiry <= 0) {
    score += 100;
    warnings.push("Token has EXPIRED");
  } else if (daysUntilExpiry <= EXPIRY_WARNING_DAYS) {
    score += 20;
    warnings.push(
      `Token expires in ${Math.ceil(daysUntilExpiry)} day(s) — sync soon to avoid loss`,
    );
  }

  // ── Denomination anomaly (unusual for offline) ──
  if (token.denomination > 500) {
    score += 10;
    warnings.push("High denomination token — verify sender identity");
  }

  // ── Determine level ──
  let level = "LOW";
  if (score >= 60) {
    level = "HIGH";
  } else if (score >= 30) {
    level = "MEDIUM";
  }

  return { level, warnings, score };
}

/**
 * Assesses the aggregate risk of a payment (multiple tokens).
 * Takes the highest risk level across all tokens.
 *
 * @param {Array<Object>} tokens - Array of SWT tokens.
 * @returns {RiskAssessment} Aggregate risk assessment.
 */
export function assessPaymentRisk(tokens) {
  const allWarnings = [];
  let maxScore = 0;

  for (const token of tokens) {
    const assessment = assessTokenRisk(token);
    allWarnings.push(...assessment.warnings);
    if (assessment.score > maxScore) {
      maxScore = assessment.score;
    }
  }

  let level = "LOW";
  if (maxScore >= 60) {
    level = "HIGH";
  } else if (maxScore >= 30) {
    level = "MEDIUM";
  }

  // Deduplicate warnings
  const uniqueWarnings = [...new Set(allWarnings)];

  return { level, warnings: uniqueWarnings, score: maxScore };
}
