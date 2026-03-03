/**
 * @file SoundWave Pay — Application Configuration
 *
 * Contains server URLs, demo ECDSA P-256 keypair, digit-tone audio parameters,
 * denomination definitions, and security thresholds.
 *
 * IMPORTANT: The DEMO_SERVER_PRIVATE_KEY is included ONLY for the hackathon demo.
 * In production, the server private key must NEVER be in client code.
 */

// ────────────────────────────────────────────────
//  Demo ECDSA P-256 Keypair (for offline demo only)
// ────────────────────────────────────────────────
//  These keys were pre-generated for demonstration purposes.
//  The private key is used by the generate_demo_tokens script.
//  The public key is used by the app to verify issuer signatures.

/** Server public key — distributed at install time like a CA certificate */
export const SERVER_PUBLIC_KEY =
  "0226b43f0b47d61906c8ded8ac1bd797e931b6fb75922af094a0adc56c17ad001a";

/** Server private key — ONLY used in generate_demo_tokens.js script (NEVER ship to prod) */
export const DEMO_SERVER_PRIVATE_KEY =
  "f4e7f50181b3dfeb6fb0b602b7b72e861897afa018df52d9c936c6bffb6122ec";

// ────────────────────────────────────────────────
//  Server Configuration
// ────────────────────────────────────────────────
export const SERVER_URL = "http://10.83.77.43:3000";
export const API_TIMEOUT = 10000; // 10 seconds

// ────────────────────────────────────────────────
//  Token Denominations (Indian Rupees)
// ────────────────────────────────────────────────
export const DENOMINATIONS = [500, 100, 50, 20, 10, 5, 2, 1];

/** Token validity period in milliseconds (30 days) */
export const TOKEN_VALIDITY_MS = 30 * 24 * 60 * 60 * 1000;

/** Warning threshold — tokens expiring within this many days show a warning */
export const EXPIRY_WARNING_DAYS = 3;

// ────────────────────────────────────────────────
//  Sound Transfer — Binary FSK Protocol
// ────────────────────────────────────────────────
//  Pure binary transmission: only two frequencies (0 and 1).
//  Packet: PREAMBLE(8) + userId(8) + amount(16) + checksum(8) + POSTAMBLE(8) = 48 bits
//  Sender loops packet with silence gaps; receiver auto-stops on decode.
export const SOUND = {
  /** Frequency for binary 0 — chosen to avoid harmonic overlap with FREQ_ONE */
  FREQ_ZERO: 1200,

  /** Frequency for binary 1 — 1200/1800 ratio is 3:2, NOT a harmonic pair */
  FREQ_ONE: 1800,

  /** Duration of each bit in ms */
  BIT_DURATION: 150,

  /** Guard silence before/after each packet in ms (prevents edge-bit clipping) */
  GUARD_SILENCE: 50,

  /** Silence between loop iterations in ms */
  LOOP_GAP: 500,

  /** Number of times to repeat packet */
  LOOP_COUNT: 8,

  /** Audio sample rate for playback (Hz) */
  SAMPLE_RATE: 44100,

  /** All detectable frequencies (for Goertzel in decoder) */
  ALL_FREQS: [1200, 1800],

  /** Minimum amplitude threshold in dB — lower value to filter silence/noise better */
  AMPLITUDE_THRESHOLD: -50,

  /** Preamble bit pattern — alternating, very distinctive */
  PREAMBLE: [1, 0, 1, 0, 1, 0, 1, 0],

  /** Postamble bit pattern — same alternating pattern */
  POSTAMBLE: [1, 0, 1, 0, 1, 0, 1, 0],

  /** Number of data bits: userId(8) + amount(16) + checksum(8) = 32 */
  DATA_BITS: 32,
};

// ────────────────────────────────────────────────
//  Risk Thresholds
// ────────────────────────────────────────────────
export const RISK = {
  /** Custody chain hops above this → MEDIUM risk */
  MEDIUM_THRESHOLD: 3,
  /** Custody chain hops above this → HIGH risk */
  HIGH_THRESHOLD: 6,
};

// ────────────────────────────────────────────────
//  Demo Token Counts
// ────────────────────────────────────────────────
export const DEMO_TOKEN_COUNTS = {
  500: 2,
  100: 4,
  50: 3,
  20: 3,
  10: 5,
  5: 4,
  2: 5,
  1: 10,
};

/** Maximum payload size per audio burst in bytes */
export const MAX_BURST_PAYLOAD = 500;

/** Demo user ID used as the initial token owner */
export const DEMO_USER_ID = "demo-user-0001";
