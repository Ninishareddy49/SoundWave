/**
 * @file WalletCard Component
 *
 * Displays the main wallet balance with confirmed and unconfirmed amounts.
 * Features a gradient background and glassmorphism-inspired design.
 */

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

/**
 * @param {Object} props
 * @param {number} props.confirmedBalance - Confirmed wallet balance.
 * @param {number} props.unconfirmedBalance - Unconfirmed wallet balance.
 * @param {string} [props.username] - Display name.
 */
export default function WalletCard({
  confirmedBalance,
  unconfirmedBalance,
  username,
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.label}>Total Balance</Text>
        {username && <Text style={styles.username}>@{username}</Text>}
      </View>

      <Text style={styles.balance}>
        ₹{(confirmedBalance + unconfirmedBalance).toLocaleString("en-IN")}
      </Text>

      {unconfirmedBalance > 0 && (
        <View style={styles.unconfirmedRow}>
          <Ionicons name="warning-outline" size={14} color="rgba(255,181,71,0.9)" style={{ marginRight: 4 }} />
          <Text style={styles.unconfirmedText}>
            ₹{unconfirmedBalance.toLocaleString("en-IN")} unconfirmed
          </Text>
        </View>
      )}

      <View style={styles.decorCircle} />
      <View style={styles.decorCircle2} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.primary,
    borderRadius: 24,
    padding: 24,
    marginHorizontal: 16,
    marginTop: 8,
    overflow: "hidden",
    position: "relative",
    elevation: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  label: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  username: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  balance: {
    color: Colors.text,
    fontSize: 42,
    fontFamily: "Poppins_700Bold",
    marginBottom: 4,
  },
  unconfirmedRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  unconfirmedIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  unconfirmedText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  decorCircle: {
    position: "absolute",
    top: -30,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  decorCircle2: {
    position: "absolute",
    bottom: -20,
    right: 40,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
});
