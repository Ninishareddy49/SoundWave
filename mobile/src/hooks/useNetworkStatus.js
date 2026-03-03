/**
 * @file Network Status Hook
 *
 * Monitors device network connectivity using @react-native-community/netinfo.
 * Used to show online/offline badge and trigger auto-sync.
 */

import { useState, useEffect } from "react";
import NetInfo from "@react-native-community/netinfo";

/**
 * Custom hook that tracks the device's network connectivity status.
 *
 * @returns {{ isConnected: boolean, connectionType: string|null }}
 */
export default function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionType, setConnectionType] = useState(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected && state.isInternetReachable !== false);
      setConnectionType(state.type);
    });

    // Initial check
    NetInfo.fetch().then((state) => {
      setIsConnected(state.isConnected && state.isInternetReachable !== false);
      setConnectionType(state.type);
    });

    return () => unsubscribe();
  }, []);

  return { isConnected, connectionType };
}
