/**
 * @file StatusBadge Component
 *
 * Pill-shaped badge showing token/transaction status.
 * Colors match the design system: green=confirmed, yellow=unconfirmed, etc.
 */

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "../constants/colors";

const STATUS_CONFIG = {
  CONFIRMED: {
    bg: Colors.confirmedBg,
    color: Colors.success,
    label: "Confirmed",
    icon: "✓",
  },
  AVAILABLE: {
    bg: Colors.confirmedBg,
    color: Colors.success,
    label: "Available",
    icon: "✓",
  },
  UNCONFIRMED: {
    bg: Colors.unconfirmedBg,
    color: Colors.warning,
    label: "Unconfirmed",
    icon: "!",
  },
  PENDING: {
    bg: Colors.unconfirmedBg,
    color: Colors.warning,
    label: "Pending",
    icon: "~",
  },
  SPENT: {
    bg: Colors.spentBg,
    color: Colors.textMuted,
    label: "Spent",
    icon: "↗",
  },
  FAILED: {
    bg: Colors.failedBg,
    color: Colors.error,
    label: "Failed",
    icon: "✗",
  },
};

/**
 * @param {Object} props
 * @param {string} props.status - CONFIRMED | AVAILABLE | UNCONFIRMED | PENDING | SPENT | FAILED
 * @param {boolean} [props.compact] - Use smaller size.
 */
export default function StatusBadge({ status, compact = false }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg },
        compact && styles.compact,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: config.color },
          compact && styles.compactText,
        ]}
      >
        {config.icon} {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  compact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  text: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  compactText: {
    fontSize: 10,
  },
});
