/**
 * @file TransactionCard Component
 *
 * Modern transaction row with colored icon, amount, counterparty, and status.
 */

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

const STATUS_COLORS = {
  PENDING: Colors.warning,
  CONFIRMED: Colors.success,
  FAILED: Colors.error,
  REJECTED: Colors.error,
};

const STATUS_LABELS = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  FAILED: "Failed",
  REJECTED: "Rejected",
};

function formatRelativeDate(unixSeconds) {
  const now = new Date();
  const date = new Date(unixSeconds * 1000);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: diffDays > 365 ? "numeric" : undefined,
  });
}

function shortenId(id) {
  if (!id) return "Unknown";
  if (id.length <= 16) return id;
  return `${id.substring(0, 8)}…${id.substring(id.length - 6)}`;
}

/**
 * @param {Object} props
 * @param {Object} props.transaction
 * @param {Function} [props.onPress]
 */
export default function TransactionCard({ transaction, onPress }) {
  const isSend = transaction.type === "SEND";
  const statusColor = STATUS_COLORS[transaction.status] || Colors.textMuted;
  const statusLabel = STATUS_LABELS[transaction.status] || transaction.status;

  const iconName = isSend ? "arrow-up" : "arrow-down";
  const iconBg = isSend ? "rgba(255,75,110,0.15)" : "rgba(0,212,170,0.15)";
  const iconColor = isSend ? Colors.error : Colors.success;
  const amountColor = isSend ? Colors.error : Colors.success;
  const amountSign = isSend ? "-" : "+";

  const timeAgo = formatRelativeDate(transaction.created_at);

  const tokenCount = (() => {
    try {
      if (!transaction.token_ids) return 0;
      const ids =
        typeof transaction.token_ids === "string"
          ? JSON.parse(transaction.token_ids)
          : transaction.token_ids;
      return Array.isArray(ids) ? ids.length : 0;
    } catch {
      return 0;
    }
  })();

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      {/* Left icon */}
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={iconName} size={20} color={iconColor} />
      </View>

      {/* Center info */}
      <View style={styles.center}>
        <View style={styles.titleRow}>
          <Text style={styles.typeName}>{isSend ? "Sent" : "Received"}</Text>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
        </View>

        <Text style={styles.counterparty} numberOfLines={1}>
          {isSend ? "To" : "From"}:{" "}
          <Text style={styles.counterpartyVal}>
            {shortenId(transaction.counterparty)}
          </Text>
        </Text>

        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={10} color={Colors.textDisabled} />
          <Text style={styles.metaText}>{timeAgo}</Text>
          {tokenCount > 0 && (
            <>
              <Text style={styles.metaSep}>·</Text>
              <Ionicons name="layers-outline" size={10} color={Colors.textDisabled} />
              <Text style={styles.metaText}>
                {tokenCount} token{tokenCount !== 1 ? "s" : ""}
              </Text>
            </>
          )}
          {transaction.risk_level && transaction.risk_level !== "LOW" && (
            <>
              <Text style={styles.metaSep}>·</Text>
              <Ionicons name="warning-outline" size={10} color={Colors.warning} />
              <Text style={[styles.metaText, { color: Colors.warning }]}>
                {transaction.risk_level}
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Right amount */}
      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor }]}>
          {amountSign}₹{transaction.amount?.toLocaleString("en-IN")}
        </Text>
        <Ionicons
          name="chevron-forward"
          size={14}
          color={Colors.textDisabled}
          style={{ marginTop: 4 }}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  center: { flex: 1 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  typeName: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 11, fontFamily: "Poppins_500Medium" },
  counterparty: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginBottom: 4,
  },
  counterpartyVal: {
    color: Colors.textSecondary,
    fontFamily: "Poppins_500Medium",
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  metaText: {
    color: Colors.textDisabled,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
  },
  metaSep: { color: Colors.textDisabled, fontSize: 10, marginHorizontal: 1 },
  right: { alignItems: "flex-end" },
  amount: { fontSize: 16, fontFamily: "Poppins_700Bold" },
});
