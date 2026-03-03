/**
 * @file Transaction Store — Zustand State Management
 *
 * Manages transaction history and pending transactions.
 */

import { create } from "zustand";
import {
  getTransactions,
  getTransactionsByType,
  insertTransaction,
  updateTransactionStatus,
} from "../services/storageService";
import { generateUUID } from "../services/cryptoService";

/**
 * Zustand store for transaction history.
 */
const useTransactionStore = create((set, get) => ({
  // ── State ──
  transactions: [],
  pendingTransactions: [],
  filter: "ALL", // ALL | SEND | RECEIVE | PENDING
  isLoading: false,

  // ── Actions ──

  /**
   * Loads transactions from SQLite.
   *
   * @param {string} [filter] - Optional filter: ALL | SEND | RECEIVE
   */
  loadTransactions: async (filter = "ALL") => {
    set({ isLoading: true, filter });
    try {
      let txs;
      if (filter === "SEND" || filter === "RECEIVE") {
        txs = await getTransactionsByType(filter);
      } else {
        txs = await getTransactions(100);
      }

      const pending = txs.filter((tx) => tx.status === "PENDING");

      set({
        transactions: txs,
        pendingTransactions: pending,
        isLoading: false,
      });
    } catch (err) {
      console.error("Load transactions error:", err);
      set({ isLoading: false });
    }
  },

  /**
   * Records a new send transaction.
   *
   * @param {Object} params
   * @param {string} params.counterparty - Recipient user_id.
   * @param {number} params.amount - Amount sent.
   * @param {string[]} params.tokenIds - Token IDs involved.
   * @param {string} params.riskLevel - Risk assessment level.
   * @returns {Promise<string>} The transaction ID.
   */
  recordSend: async ({ counterparty, amount, tokenIds, riskLevel }) => {
    const txId = generateUUID();
    const tx = {
      tx_id: txId,
      type: "SEND",
      counterparty,
      amount,
      token_ids: tokenIds,
      status: "PENDING",
      risk_level: riskLevel || "LOW",
      created_at: Math.floor(Date.now() / 1000),
    };

    await insertTransaction(tx);
    await get().loadTransactions("ALL");
    return txId;
  },

  /**
   * Records a new receive transaction.
   *
   * @param {Object} params
   * @param {string} params.counterparty - Sender user_id.
   * @param {number} params.amount - Amount received.
   * @param {string[]} params.tokenIds - Token IDs involved.
   * @param {string} params.riskLevel - Risk assessment level.
   * @returns {Promise<string>} The transaction ID.
   */
  recordReceive: async ({ counterparty, amount, tokenIds, riskLevel }) => {
    const txId = generateUUID();
    const tx = {
      tx_id: txId,
      type: "RECEIVE",
      counterparty,
      amount,
      token_ids: tokenIds,
      status: "PENDING",
      risk_level: riskLevel || "LOW",
      created_at: Math.floor(Date.now() / 1000),
    };

    await insertTransaction(tx);
    await get().loadTransactions("ALL");
    return txId;
  },

  /**
   * Updates a transaction's status.
   *
   * @param {string} txId
   * @param {string} status
   */
  updateStatus: async (txId, status) => {
    await updateTransactionStatus(txId, status);
    await get().loadTransactions(get().filter);
  },

  /**
   * Sets the active filter (client-side only — no DB re-query).
   * The full list is always loaded; History screen filters in-memory.
   *
   * @param {string} filter
   */
  setFilter: (filter) => {
    set({ filter });
  },
}));

export default useTransactionStore;
