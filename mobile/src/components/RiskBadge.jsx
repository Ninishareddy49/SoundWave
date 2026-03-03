/**
 * @file RiskBadge Component
 *
 * Shows the risk level of a token or transaction.
 */

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "../constants/colors";

const RISK_CONFIG = {
  LOW: {
    bg: Colors.confirmedBg,
    color: Colors.success,
    label: "Low Risk",
  },
  MEDIUM: {
    bg: Colors.unconfirmedBg,
    color: Colors.warning,
    label: "Medium Risk",
  },
  HIGH: {
    bg: Colors.highRiskBg,
    color: Colors.error,
    label: "High Risk",
  },
};

/**
 * @param {Object} props
 * @param {'LOW'|'MEDIUM'|'HIGH'} props.level - Risk level.
 * @param {boolean} [props.compact] - Use smaller size.
 */
export default function RiskBadge({ level, compact = false }) {
  const config = RISK_CONFIG[level] || RISK_CONFIG.LOW;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bg },
        compact && styles.compact,
      ]}
    >
      <View style={[styles.dot, { backgroundColor: config.color }]} />
      <Text
        style={[
          styles.text,
          { color: config.color },
          compact && styles.compactText,
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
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
