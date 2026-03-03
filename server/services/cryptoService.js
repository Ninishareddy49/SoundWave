/**
 * @file Server Crypto Service
 *
 * ECDSA P-256 operations for the backend.
 */

const { p256 } = require("@noble/curves/p256");
const { sha256 } = require("@noble/hashes/sha256");
const { bytesToHex } = require("@noble/hashes/utils");

// Server keypair — same demo key as mobile app
const SERVER_PRIVATE_KEY =
  "f4e7f50181b3dfeb6fb0b602b7b72e861897afa018df52d9c936c6bffb6122ec";
const SERVER_PUBLIC_KEY = bytesToHex(p256.getPublicKey(SERVER_PRIVATE_KEY));

/**
 * Signs arbitrary data with the server private key.
 * @param {string} data - Data to sign.
 * @returns {string} DER-encoded hex signature.
 */
function signData(data) {
  const hash = sha256(new TextEncoder().encode(data));
  const sig = p256.sign(hash, SERVER_PRIVATE_KEY);
  return sig.toDERHex();
}

/**
 * Verifies a signature against data and a public key.
 * @param {string} data - Original data.
 * @param {string} signatureHex - DER-encoded hex signature.
 * @param {string} publicKeyHex - Hex-encoded public key.
 * @returns {boolean}
 */
function verifySignature(data, signatureHex, publicKeyHex) {
  try {
    const hash = sha256(new TextEncoder().encode(data));
    return p256.verify(signatureHex, hash, publicKeyHex);
  } catch (err) {
    console.error("Signature verification failed:", err.message);
    return false;
  }
}

/**
 * SHA-256 hash of a string.
 * @param {string} data
 * @returns {string}
 */
function hashData(data) {
  return bytesToHex(sha256(new TextEncoder().encode(data)));
}

module.exports = {
  SERVER_PRIVATE_KEY,
  SERVER_PUBLIC_KEY,
  signData,
  verifySignature,
  hashData,
};
