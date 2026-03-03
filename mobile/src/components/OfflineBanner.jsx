/**
 * @file OfflineBanner Component
 *
 * Shows a persistent banner when the device is offline.
 */

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "../constants/colors";
import useNetworkStatus from "../hooks/useNetworkStatus";

/**
 * Renders an "Offline" or "Online" banner at the top of the screen.
 */
export default function OfflineBanner() {
  const { isConnected } = useNetworkStatus();

  return (
    <View style={[styles.banner, isConnected ? styles.online : styles.offline]}>
      <View style={[styles.dot, { backgroundColor: isConnected ? Colors.success : Colors.error }]} />
      <Text style={styles.text}>{isConnected ? "Online" : "Offline Mode"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  online: {
    backgroundColor: "rgba(0, 212, 170, 0.1)",
  },
  offline: {
    backgroundColor: "rgba(255, 75, 110, 0.1)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  text: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
});
