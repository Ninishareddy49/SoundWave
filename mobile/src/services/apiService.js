/**
 * @file API Service — Axios Instance
 *
 * Configured axios instance for communicating with the SoundWave Pay backend.
 * Only used during online sync — the app works entirely offline otherwise.
 */

import axios from "axios";
import { SERVER_URL, API_TIMEOUT } from "../constants/config";

/**
 * Pre-configured axios instance with base URL, timeout, and JSON headers.
 */
const api = axios.create({
  baseURL: SERVER_URL,
  timeout: API_TIMEOUT,
  headers: {
    "Content-Type": "application/json",
  },
});

// ── Request interceptor for auth token ──
api.interceptors.request.use(
  (config) => {
    // Future: attach auth token here if needed
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response interceptor for error handling ──
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.code === "ECONNABORTED") {
      console.warn("API request timed out");
    } else if (!error.response) {
      console.warn("Network error — device is offline");
    } else {
      console.warn(`API error: ${error.response.status}`, error.response.data);
    }
    return Promise.reject(error);
  },
);

// ────────────────────────────────────────────────
//  API Endpoints
// ────────────────────────────────────────────────

/**
 * Registers a new user with the backend.
 *
 * @param {string} username
 * @param {string} publicKey - ECDSA P-256 public key (hex).
 * @returns {Promise<Object>} { user_id, message }
 */
export async function registerUser(username, publicKey) {
  return api.post("/api/auth/register", { username, public_key: publicKey });
}

/**
 * Requests wallet top-up. Server issues signed tokens.
 *
 * @param {string} userId
 * @param {number} amount - Requested amount in ₹.
 * @returns {Promise<Object>} { tokens: SWT[] }
 */
export async function topUpWallet(userId, amount) {
  return api.post("/api/wallet/topup", { user_id: userId, amount });
}

/**
 * Syncs unconfirmed tokens with the server for double-spend resolution.
 *
 * @param {string} userId
 * @param {Array<Object>} tokens - Array of SWT tokens to sync.
 * @returns {Promise<Object>} { confirmed: SWT[], rejected: string[], fresh_tokens: SWT[] }
 */
export async function syncTokens(userId, tokens) {
  return api.post("/api/sync/tokens", { user_id: userId, tokens });
}

/**
 * Gets the wallet balance from the server.
 *
 * @param {string} userId
 * @returns {Promise<Object>} { confirmed_balance, token_count }
 */
export async function getServerBalance(userId) {
  return api.get(`/api/wallet/balance?user_id=${userId}`);
}

/**
 * Gets a user's public key by their user_id.
 *
 * @param {string} userId
 * @returns {Promise<Object>} { public_key }
 */
export async function getUserPublicKey(userId) {
  return api.get(`/api/users/${userId}/public-key`);
}

/**
 * Syncs local transactions to the server.
 *
 * @param {string} userId
 * @param {Array<Object>} transactions - Array of transaction records.
 * @returns {Promise<Object>} { success, synced, duplicates }
 */
export async function syncTransactions(userId, transactions) {
  return api.post("/api/transactions", { user_id: userId, transactions });
}

/**
 * Gets transactions for a user from the server (for verification).
 *
 * @param {string} userId
 * @param {Object} [opts] - { limit, type }
 * @returns {Promise<Object>} { transactions, count }
 */
export async function getServerTransactions(userId, opts = {}) {
  const params = new URLSearchParams();
  if (opts.limit) params.append("limit", opts.limit);
  if (opts.type) params.append("type", opts.type);
  const qs = params.toString();
  return api.get(`/api/transactions/${userId}${qs ? `?${qs}` : ""}`);
}

/**
 * Submits pending change-owed requests to the server for settlement.
 * Server checks if the spent tokens are confirmed and issues change tokens.
 *
 * @param {string} userId
 * @param {Array<{id, tx_id, change_amount, spent_token_ids}>} requests
 * @returns {Promise<Object>} { settled: Array<{id, tokens}>, pending: number }
 */
export async function requestChangeSettlement(userId, requests) {
  return api.post("/api/sync/change", { user_id: userId, requests });
}

export default api;
