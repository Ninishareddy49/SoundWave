/**
 * @file Cryptography Service
 *
 * Provides ECDSA P-256 key generation, signing, and verification using
 * the @noble/curves library (pure JS — no native modules required).
 *
 * Private keys are stored in expo-secure-store (hardware-backed encryption).
 * Public keys are stored in SQLite and synced to the server at registration.
 */

import "react-native-get-random-values";
import { p256 } from "@noble/curves/p256";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import * as SecureStore from "expo-secure-store";

// ────────────────────────────────────────────────
//  Constants
// ────────────────────────────────────────────────
const PRIVATE_KEY_STORE_KEY = "SOUNDWAVE_PRIVATE_KEY";
const PUBLIC_KEY_STORE_KEY = "SOUNDWAVE_PUBLIC_KEY";

// ────────────────────────────────────────────────
//  Key Management
// ────────────────────────────────────────────────

/**
 * Generates a new ECDSA P-256 keypair.
 * The private key is stored securely in expo-secure-store.
 * The public key is returned as an uncompressed hex string.
 *
 * @returns {Promise<{privateKey: string, publicKey: string}>}
 *   Both keys as hex strings.
 */
export async function generateKeyPair() {
  const privateKeyBytes = p256.utils.randomPrivateKey();
  const privateKeyHex = bytesToHex(privateKeyBytes);
  const publicKeyHex = bytesToHex(p256.getPublicKey(privateKeyBytes, false));

  // Store private key securely
  await SecureStore.setItemAsync(PRIVATE_KEY_STORE_KEY, privateKeyHex);
  await SecureStore.setItemAsync(PUBLIC_KEY_STORE_KEY, publicKeyHex);

  return { privateKey: privateKeyHex, publicKey: publicKeyHex };
}

/**
 * Retrieves the stored private key from secure storage.
 *
 * @returns {Promise<string|null>} Private key as hex string, or null if not found.
 */
export async function getPrivateKey() {
  return await SecureStore.getItemAsync(PRIVATE_KEY_STORE_KEY);
}

/**
 * Retrieves the stored public key from secure storage.
 *
 * @returns {Promise<string|null>} Public key as hex string, or null if not found.
 */
export async function getPublicKey() {
  return await SecureStore.getItemAsync(PUBLIC_KEY_STORE_KEY);
}

/**
 * Checks if a keypair has already been generated.
 *
 * @returns {Promise<boolean>} True if a keypair exists in secure storage.
 */
export async function hasKeyPair() {
  const key = await SecureStore.getItemAsync(PRIVATE_KEY_STORE_KEY);
  return key !== null;
}

/**
 * Stores an existing keypair (used in demo mode or key restore).
 *
 * @param {string} privateKeyHex - Private key as hex string.
 * @param {string} publicKeyHex - Public key as hex string.
 * @returns {Promise<void>}
 */
export async function storeKeyPair(privateKeyHex, publicKeyHex) {
  await SecureStore.setItemAsync(PRIVATE_KEY_STORE_KEY, privateKeyHex);
  await SecureStore.setItemAsync(PUBLIC_KEY_STORE_KEY, publicKeyHex);
}

/**
 * Deletes the stored keypair (used for wallet reset).
 *
 * @returns {Promise<void>}
 */
export async function deleteKeyPair() {
  await SecureStore.deleteItemAsync(PRIVATE_KEY_STORE_KEY);
  await SecureStore.deleteItemAsync(PUBLIC_KEY_STORE_KEY);
}

// ────────────────────────────────────────────────
//  Hashing
// ────────────────────────────────────────────────

/**
 * Computes SHA-256 hash of a message string.
 *
 * @param {string} message - The message to hash.
 * @returns {Uint8Array} The 32-byte SHA-256 hash.
 */
export function hashMessage(message) {
  const encoder = new TextEncoder();
  return sha256(encoder.encode(message));
}

/**
 * Computes SHA-256 hash and returns it as a hex string.
 *
 * @param {string} message - The message to hash.
 * @returns {string} Hex-encoded SHA-256 hash.
 */
export function hashMessageHex(message) {
  return bytesToHex(hashMessage(message));
}

// ────────────────────────────────────────────────
//  Signing
// ────────────────────────────────────────────────

/**
 * Signs a message string with an ECDSA P-256 private key.
 *
 * @param {string} privateKeyHex - The signer's private key as hex.
 * @param {string} message - The message to sign.
 * @returns {string} The ECDSA signature as a compact hex string.
 */
export function sign(privateKeyHex, message) {
  const msgHash = hashMessage(message);
  const signature = p256.sign(msgHash, privateKeyHex);
  return signature.toCompactHex();
}

/**
 * Signs a message using the device's stored private key.
 *
 * @param {string} message - The message to sign.
 * @returns {Promise<string>} The ECDSA signature as a compact hex string.
 * @throws {Error} If no private key is stored on the device.
 */
export async function signWithStoredKey(message) {
  const privateKeyHex = await getPrivateKey();
  if (!privateKeyHex) {
    throw new Error("No private key found. Generate a keypair first.");
  }
  return sign(privateKeyHex, message);
}

// ────────────────────────────────────────────────
//  Verification
// ────────────────────────────────────────────────

/**
 * Verifies an ECDSA P-256 signature against a message and public key.
 *
 * @param {string} publicKeyHex - The signer's public key as hex.
 * @param {string} message - The original signed message.
 * @param {string} signatureHex - The signature to verify (compact hex).
 * @returns {boolean} True if the signature is valid.
 */
export function verify(publicKeyHex, message, signatureHex) {
  try {
    const msgHash = hashMessage(message);
    return p256.verify(signatureHex, msgHash, publicKeyHex);
  } catch (err) {
    // Invalid key or signature format
    console.warn("Signature verification error:", err.message);
    return false;
  }
}

/**
 * Derives a public key from a private key.
 *
 * @param {string} privateKeyHex - Private key as hex string.
 * @returns {string} Uncompressed public key as hex string.
 */
export function derivePublicKey(privateKeyHex) {
  return bytesToHex(p256.getPublicKey(hexToBytes(privateKeyHex), false));
}

/**
 * Generates a v4-like UUID using crypto-safe random bytes.
 *
 * @returns {string} A UUID v4 string.
 */
export function generateUUID() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  // Set version (4) and variant (10xx)
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = bytesToHex(bytes);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}
