/**
 * @file Token Serializer
 *
 * Provides compact serialization of SoundWave Tokens for minimum audio
 * payload size. Field names are abbreviated to single characters to reduce
 * the JSON string length before gzip compression.
 */

/**
 * Abbreviated field mapping:
 *   token_id       → i
 *   denomination   → d
 *   issued_at      → a
 *   expires_at     → e
 *   issuer_sig     → s
 *   custody_chain  → c
 *   from           → f
 *   to             → t
 *   timestamp      → m
 *   nonce          → n
 *   sig            → g
 */

/**
 * Compacts an array of tokens into abbreviated form for minimal audio payload.
 *
 * @param {Array<Object>} tokens - Full token objects.
 * @returns {Array<Object>} Compacted token objects with short field names.
 */
export function compactTokens(tokens) {
  return tokens.map((token) => ({
    i: token.token_id,
    d: token.denomination,
    a: token.issued_at,
    e: token.expires_at,
    s: token.issuer_sig,
    c: token.custody_chain.map((hop) => ({
      f: hop.from,
      t: hop.to,
      m: hop.timestamp,
      n: hop.nonce,
      g: hop.sig,
    })),
  }));
}

/**
 * Expands compacted tokens back to their full field names.
 *
 * @param {Array<Object>} compacted - Compacted token objects.
 * @returns {Array<Object>} Full token objects with original field names.
 */
export function expandTokens(compacted) {
  return compacted.map((t) => ({
    token_id: t.i,
    denomination: t.d,
    issued_at: t.a,
    expires_at: t.e,
    issuer_sig: t.s,
    custody_chain: t.c.map((h) => ({
      from: h.f,
      to: h.t,
      timestamp: h.m,
      nonce: h.n,
      sig: h.g,
    })),
  }));
}

/**
 * Serializes tokens to a compact JSON string.
 *
 * @param {Array<Object>} tokens - Full token objects.
 * @returns {string} JSON string with abbreviated field names.
 */
export function serializeTokens(tokens) {
  return JSON.stringify(compactTokens(tokens));
}

/**
 * Deserializes a compact JSON string back to full token objects.
 *
 * @param {string} json - JSON string with abbreviated field names.
 * @returns {Array<Object>} Full token objects.
 */
export function deserializeTokens(json) {
  const parsed = JSON.parse(json);
  return expandTokens(parsed);
}
