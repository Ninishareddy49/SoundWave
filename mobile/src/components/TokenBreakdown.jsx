/**
 * @file TokenBreakdown Component
 *
 * Shows a visual breakdown of available tokens by denomination.
 */

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "../constants/colors";

/**
 * @param {Object} props
 * @param {Array<{denomination: number, count: number}>} props.counts - Token counts by denomination.
 */
export default function TokenBreakdown({ counts }) {
  if (!counts || counts.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No tokens in wallet</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Token Breakdown</Text>
      <View style={styles.grid}>
        {counts.map((item) => (
          <View key={item.denomination} style={styles.item}>
            <Text style={styles.denomination}>₹{item.denomination}</Text>
            <Text style={styles.count}>×{item.count}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
  },
  title: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  item: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  denomination: {
    color: Colors.secondary,
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    marginRight: 4,
  },
  count: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    paddingVertical: 12,
  },
});
