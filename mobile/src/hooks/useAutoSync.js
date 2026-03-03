/**
 * @file Auto-Sync Hook
 *
 * Watches network status and automatically triggers sync when
 * the device comes back online and there are pending items.
 */

import { useEffect, useRef } from "react";
import useNetworkStatus from "./useNetworkStatus";
import useSyncStore from "../store/useSyncStore";
import useWalletStore from "../store/useWalletStore";
import { runSync, syncLocalTransactions } from "../services/syncService";

/**
 * Custom hook that triggers sync when the device transitions to online.
 * Runs full sync unconditionally — tokens, change settlement, transactions.
 */
export default function useAutoSync() {
  const { isConnected } = useNetworkStatus();
  const { loadSyncStatus } = useSyncStore();
  const refreshBalances = useWalletStore((s) => s.refreshBalances);
  const wasOffline = useRef(true);

  useEffect(() => {
    if (isConnected && wasOffline.current) {
      // Just came online — run full sync cycle
      wasOffline.current = false;
      console.log("Auto-sync: device online — running full sync...");

      // 1. Full token sync + change settlement (always, regardless of pending count)
      runSync()
        .then((result) => {
          if (result.success) {
            console.log(
              `Auto-sync: confirmed=${result.confirmed} rejected=${result.rejected}` +
              ` fresh=${result.freshTokens} changeSettled=${result.changeSettled}`
            );
          } else {
            console.warn("Auto-sync token sync failed:", result.error);
          }
          refreshBalances();
          loadSyncStatus();
        })
        .catch((err) => console.warn("Auto-sync error:", err.message));

      // 2. Push local transaction ledger to server
      syncLocalTransactions()
        .then((result) => {
          if (result.synced > 0) {
            console.log(`Auto-sync: ${result.synced} transactions pushed to server`);
          }
        })
        .catch((err) => console.warn("Auto-sync tx error:", err.message));
    } else if (!isConnected) {
      wasOffline.current = true;
    }
  }, [isConnected]);
}
