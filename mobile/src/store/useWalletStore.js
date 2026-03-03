/**
 * @file Wallet Store — Zustand State Management
 *
 * Central state store for:
 *   - Current user identity
 *   - Wallet balance (confirmed + unconfirmed)
 *   - Token inventory
 *   - Wallet initialization and demo seeding
 */

import { create } from "zustand";
import {
  getUser,
  saveUser,
  getAvailableTokens,
  getTokensByStatus,
  getTokenCountsByDenomination,
  calculateBalance,
  insertTokensBatch,
  updateBalances,
  resetAll,
} from "../services/storageService";
import { generateKeyPair, generateUUID } from "../services/cryptoService";

/**
 * Zustand store for wallet state.
 */
const useWalletStore = create((set, get) => ({
  // ── State ──
  user: null,
  isInitialized: false,
  confirmedBalance: 0,
  unconfirmedBalance: 0,
  availableTokens: [],
  tokenCounts: [],
  isLoading: false,

  // ── Actions ──

  /**
   * Initializes the wallet by loading user and token data from SQLite.
   */
  initialize: async () => {
    set({ isLoading: true });
    try {
      const user = await getUser();
      if (user) {
        const confirmed =
          (await calculateBalance("AVAILABLE")) +
          (await calculateBalance("CONFIRMED"));
        const unconfirmed = await calculateBalance("UNCONFIRMED");
        const available = await getAvailableTokens();
        const counts = await getTokenCountsByDenomination("AVAILABLE");

        set({
          user,
          isInitialized: true,
          confirmedBalance: confirmed,
          unconfirmedBalance: unconfirmed,
          availableTokens: available,
          tokenCounts: counts,
          isLoading: false,
        });
      } else {
        set({ isInitialized: false, isLoading: false });
      }
    } catch (err) {
      console.error("Wallet initialization error:", err);
      set({ isLoading: false });
    }
  },

  /**
   * Creates a new wallet (generates keypair, saves user).
   *
   * @param {string} username - Desired username.
   * @returns {Promise<Object>} The created user object.
   */
  createWallet: async (username) => {
    set({ isLoading: true });
    try {
      const { publicKey } = await generateKeyPair();
      const userId = generateUUID();

      const user = {
        id: userId,
        username,
        public_key: publicKey,
        private_key: null, // Private key stays in SecureStore
      };

      await saveUser(user);
      set({
        user,
        isInitialized: true,
        confirmedBalance: 0,
        unconfirmedBalance: 0,
        availableTokens: [],
        tokenCounts: [],
        isLoading: false,
      });

      return user;
    } catch (err) {
      console.error("Create wallet error:", err);
      set({ isLoading: false });
      throw err;
    }
  },

  /**
   * Seeds demo tokens into the wallet.
   *
   * @param {Array<Object>} tokens - Pre-signed demo tokens from demoTokens.js.
   */
  seedDemoTokens: async (tokens) => {
    set({ isLoading: true });
    try {
      await insertTokensBatch(tokens, "AVAILABLE", "RECEIVED");
      await get().refreshBalances();
    } catch (err) {
      console.error("Seed demo tokens error:", err);
      set({ isLoading: false });
    }
  },

  /**
   * Refreshes balance and token data from SQLite.
   */
  refreshBalances: async () => {
    try {
      const confirmed =
        (await calculateBalance("AVAILABLE")) +
        (await calculateBalance("CONFIRMED"));
      const unconfirmed = await calculateBalance("UNCONFIRMED");
      const available = await getAvailableTokens();
      const counts = await getTokenCountsByDenomination("AVAILABLE");

      const user = get().user;
      if (user) {
        await updateBalances(user.id, confirmed, unconfirmed);
      }

      set({
        confirmedBalance: confirmed,
        unconfirmedBalance: unconfirmed,
        availableTokens: available,
        tokenCounts: counts,
        isLoading: false,
      });
    } catch (err) {
      console.error("Refresh balances error:", err);
      set({ isLoading: false });
    }
  },

  /**
   * Resets the entire wallet (deletes all data).
   */
  resetWallet: async () => {
    set({ isLoading: true });
    try {
      await resetAll();
      set({
        user: null,
        isInitialized: false,
        confirmedBalance: 0,
        unconfirmedBalance: 0,
        availableTokens: [],
        tokenCounts: [],
        isLoading: false,
      });
    } catch (err) {
      console.error("Reset wallet error:", err);
      set({ isLoading: false });
    }
  },
}));

export default useWalletStore;
