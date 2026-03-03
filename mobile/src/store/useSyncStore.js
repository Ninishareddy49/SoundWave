/**
 * @file Sync Store — Zustand State Management
 *
 * Manages sync queue state, sync progress, and last sync timestamp.
 */

import { create } from "zustand";
import { runSync, processSyncQueue } from "../services/syncService";
import { getPendingSyncItems, getPendingChangeTotal } from "../services/storageService";

/**
 * Zustand store for sync state.
 */
const useSyncStore = create((set, get) => ({
  // ── State ──
  isSyncing: false,
  lastSyncAt: null,
  pendingCount: 0,
  pendingChangeTotal: 0,
  lastResult: null,
  error: null,

  // ── Actions ──

  /**
   * Loads the current sync queue status.
   */
  loadSyncStatus: async () => {
    try {
      const items = await getPendingSyncItems();
      const changeTotal = await getPendingChangeTotal();
      set({ pendingCount: items.length, pendingChangeTotal: changeTotal });
    } catch (err) {
      console.error("Load sync status error:", err);
    }
  },

  /**
   * Runs a full sync cycle.
   *
   * @returns {Promise<Object>} Sync result.
   */
  sync: async () => {
    if (get().isSyncing) return null;
    set({ isSyncing: true, error: null });

    try {
      const result = await runSync();
      set({
        isSyncing: false,
        lastSyncAt: Date.now(),
        lastResult: result,
        error: result.error,
      });

      // Also process any queued items
      await processSyncQueue();
      await get().loadSyncStatus();

      return result;
    } catch (err) {
      set({
        isSyncing: false,
        error: err.message || "Sync failed",
      });
      return null;
    }
  },

  /**
   * Clears the last error.
   */
  clearError: () => set({ error: null }),
}));

export default useSyncStore;
