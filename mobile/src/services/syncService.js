/**
 * @file Sync Service — Server Synchronization Manager
 *
 * Manages the sync lifecycle:
 *   1. Queue unconfirmed tokens for sync
 *   2. When online, POST to /api/sync/tokens
 *   3. Process server response (confirmed / rejected)
 *   4. Replace old tokens with fresh server-issued tokens
 *   5. Update local balances
 */

import { syncTokens as apiSyncTokens, syncTransactions as apiSyncTransactions, requestChangeSettlement } from "./apiService";
import {
  getTokensByStatus,
  updateTokenStatus,
  insertTokensBatch,
  addToSyncQueue,
  getPendingSyncItems,
  markSyncItemComplete,
  incrementSyncAttempt,
  calculateBalance,
  updateBalances,
  getUser,
  getUnsyncedTransactions,
  markTransactionsSynced,
  getPendingChangeRequests,
  markChangeRequestSettled,
} from "./storageService";

/**
 * @typedef {Object} SyncResult
 * @property {boolean} success
 * @property {number} confirmed - Number of tokens confirmed by server.
 * @property {number} rejected - Number of tokens rejected (double-spend).
 * @property {number} freshTokens - Number of new tokens received.
 * @property {string|null} error
 */

/**
 * Runs a full sync cycle: sends all UNCONFIRMED tokens to the server,
 * processes the response, and updates local state.
 *
 * @returns {Promise<SyncResult>}
 */
export async function runSync() {
  try {
    const user = await getUser();
    if (!user) {
      return {
        success: false,
        confirmed: 0,
        rejected: 0,
        freshTokens: 0,
        changeSettled: 0,
        error: "No user found",
      };
    }

    // Get all unconfirmed tokens
    const unconfirmedTokens = await getTokensByStatus("UNCONFIRMED");

    let confirmedCount = 0;
    let rejectedCount = 0;
    let freshCount = 0;

    if (unconfirmedTokens.length > 0) {
      // Send to server
      const response = await apiSyncTokens(user.id, unconfirmedTokens);

      // Process confirmed tokens
      if (response.confirmed && response.confirmed.length > 0) {
        for (const tokenId of response.confirmed) {
          await updateTokenStatus(tokenId, "CONFIRMED");
          confirmedCount++;
        }
      }

      // Process rejected tokens (double-spend detected)
      if (response.rejected && response.rejected.length > 0) {
        for (const tokenId of response.rejected) {
          await updateTokenStatus(tokenId, "FAILED");
          rejectedCount++;
        }
      }

      // Insert fresh replacement tokens from server
      if (response.fresh_tokens && response.fresh_tokens.length > 0) {
        await insertTokensBatch(response.fresh_tokens, "AVAILABLE", "RECEIVED");
        freshCount = response.fresh_tokens.length;
      }
    }

    // Settle any pending change requests (overpayment refunds)
    const changeResult = await syncChanges(user.id);

    // Update balances
    const confirmed =
      (await calculateBalance("AVAILABLE")) +
      (await calculateBalance("CONFIRMED"));
    const unconfirmed = await calculateBalance("UNCONFIRMED");
    await updateBalances(user.id, confirmed, unconfirmed);

    return {
      success: true,
      confirmed: confirmedCount,
      rejected: rejectedCount,
      freshTokens: freshCount,
      changeSettled: changeResult.settled,
      changePending: changeResult.pending,
      error: null,
    };
  } catch (error) {
    const errorMsg = error?.message || "Sync failed — server unreachable";
    console.warn("Sync error:", errorMsg);
    return {
      success: false,
      confirmed: 0,
      rejected: 0,
      freshTokens: 0,
      changeSettled: 0,
      error: errorMsg,
    };
  }
}

/**
 * Processes any pending sync queue items.
 * These are created when the app queues tokens while offline.
 *
 * @returns {Promise<number>} Number of items successfully synced.
 */
export async function processSyncQueue() {
  const items = await getPendingSyncItems();
  let synced = 0;

  for (const item of items) {
    try {
      await incrementSyncAttempt(item.id);
      const tokens = JSON.parse(item.payload);
      const user = await getUser();

      if (user) {
        await apiSyncTokens(user.id, tokens);
        await markSyncItemComplete(item.id);
        synced++;
      }
    } catch (err) {
      console.warn(`Failed to sync queue item ${item.id}:`, err.message);
    }
  }

  return synced;
}

/**
 * Queues tokens for later sync (used when offline).
 *
 * @param {Array<Object>} tokens - Tokens to sync later.
 * @returns {Promise<void>}
 */
export async function queueForSync(tokens) {
  await addToSyncQueue(JSON.stringify(tokens));
}

/**
 * Processes pending change requests — claims overpayment refunds from server.
 * Called automatically during runSync().
 *
 * @param {string} userId
 * @returns {Promise<{settled: number, pending: number}>}
 */
export async function syncChanges(userId) {
  try {
    const pendingRequests = await getPendingChangeRequests();
    if (pendingRequests.length === 0) {
      return { settled: 0, pending: 0 };
    }

    console.log(`[SWP-Sync] Claiming change for ${pendingRequests.length} pending request(s)...`);
    const response = await requestChangeSettlement(userId, pendingRequests);

    let settledCount = 0;
    if (response.settled && response.settled.length > 0) {
      for (const item of response.settled) {
        if (item.tokens && item.tokens.length > 0) {
          await insertTokensBatch(item.tokens, "AVAILABLE", "RECEIVED");
        }
        await markChangeRequestSettled(item.id);
        settledCount++;
      }
    }

    console.log(`[SWP-Sync] Change settled: ${settledCount}, still pending: ${response.still_pending || 0}`);
    return {
      settled: settledCount,
      pending: response.still_pending || 0,
    };
  } catch (err) {
    console.warn("[SWP-Sync] Change settlement error:", err.message);
    return { settled: 0, pending: 0 };
  }
}

/**
 * Syncs all unsynced local transactions to the server.
 * Called automatically when the device comes online.
 *
 * @returns {Promise<{success: boolean, synced: number, error: string|null}>}
 */
export async function syncLocalTransactions() {
  try {
    const user = await getUser();
    if (!user) {
      return { success: false, synced: 0, error: "No user found" };
    }

    const unsyncedTxs = await getUnsyncedTransactions();
    if (unsyncedTxs.length === 0) {
      return { success: true, synced: 0, error: null };
    }

    console.log(`[SWP-Sync] Pushing ${unsyncedTxs.length} unsynced transactions to server...`);

    const response = await apiSyncTransactions(user.id, unsyncedTxs);

    if (response.success) {
      // Mark all pushed transactions as synced locally
      const txIds = unsyncedTxs.map((tx) => tx.tx_id);
      await markTransactionsSynced(txIds);
      console.log(`[SWP-Sync] ${response.synced} transactions synced, ${response.duplicates} duplicates`);
    }

    return {
      success: true,
      synced: response.synced || 0,
      error: null,
    };
  } catch (error) {
    const errorMsg = error?.message || "Transaction sync failed";
    console.warn("[SWP-Sync] Transaction sync error:", errorMsg);
    return { success: false, synced: 0, error: errorMsg };
  }
}
