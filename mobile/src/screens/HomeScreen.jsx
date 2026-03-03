/**
 * @file Home Screen
 *
 * Main wallet dashboard — modern dark fintech UI.
 */

import React, { useEffect, useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  RefreshControl,
  TouchableOpacity,
  Animated,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import TokenBreakdown from "../components/TokenBreakdown";
import TransactionCard from "../components/TransactionCard";
import OfflineBanner from "../components/OfflineBanner";
import useWalletStore from "../store/useWalletStore";
import useTransactionStore from "../store/useTransactionStore";
import useNetworkStatus from "../hooks/useNetworkStatus";
import useAutoSync from "../hooks/useAutoSync";

export default function HomeScreen({ navigation }) {
  const {
    user,
    confirmedBalance,
    unconfirmedBalance,
    tokenCounts,
    refreshBalances,
    isLoading,
  } = useWalletStore();

  const { transactions, loadTransactions } = useTransactionStore();
  const { isConnected } = useNetworkStatus();
  const [copied, setCopied] = useState(false);

  useAutoSync();

  // Initial load
  useEffect(() => {
    refreshBalances();
    loadTransactions("ALL");
  }, []);

  // Reload every time the screen comes into focus (e.g. returning from Send/Transmit)
  useFocusEffect(
    useCallback(() => {
      refreshBalances();
      loadTransactions("ALL");
    }, [])
  );

  const onRefresh = useCallback(async () => {
    await refreshBalances();
    await loadTransactions("ALL");
  }, []);

  const handleCopyId = async () => {
    if (!user?.id) return;
    await Clipboard.setStringAsync(user.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalBalance = confirmedBalance + unconfirmedBalance;
  const recentTx = transactions.slice(0, 5);

  // Stats derived from transaction history
  const totalSent = transactions
    .filter((t) => t.type === "SEND")
    .reduce((s, t) => s + t.amount, 0);
  const totalReceived = transactions
    .filter((t) => t.type === "RECEIVE")
    .reduce((s, t) => s + t.amount, 0);

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* ── Top Bar ── */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.appName}>SoundWave Pay</Text>
            <Text style={styles.greeting}>
              {user?.username ? `Hey, ${user.username} 👋` : "Welcome back"}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.networkBadge, { backgroundColor: isConnected ? "rgba(0,212,170,0.15)" : "rgba(255,75,110,0.15)" }]}
            onPress={() => navigation.navigate("Sync")}
            activeOpacity={0.8}
          >
            <View style={[styles.networkDot, { backgroundColor: isConnected ? Colors.success : Colors.error }]} />
            <Text style={[styles.networkText, { color: isConnected ? Colors.success : Colors.error }]}>
              {isConnected ? "Online" : "Offline"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Balance Hero Card ── */}
        <View style={styles.heroCard}>
          {/* Decorative circles */}
          <View style={styles.heroCircle1} />
          <View style={styles.heroCircle2} />

          <Text style={styles.balanceLabel}>Total Balance</Text>
          <Text style={styles.balanceAmount}>₹{totalBalance.toLocaleString("en-IN")}</Text>

          {unconfirmedBalance > 0 && (
            <View style={styles.pendingChip}>
              <Ionicons name="time-outline" size={12} color={Colors.warning} />
              <Text style={styles.pendingChipText}>₹{unconfirmedBalance} pending confirmation</Text>
            </View>
          )}

          {/* ── Wallet ID ── */}
          {user?.id && (
            <TouchableOpacity style={styles.walletIdRow} onPress={handleCopyId} activeOpacity={0.7}>
              <Ionicons name="wallet-outline" size={13} color={Colors.textMuted} />
              <Text style={styles.walletIdText} numberOfLines={1} ellipsizeMode="middle">
                {user.id}
              </Text>
              <Ionicons
                name={copied ? "checkmark" : "copy-outline"}
                size={13}
                color={copied ? Colors.success : Colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Quick Actions ── */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("Send")}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: "rgba(108,99,255,0.18)" }]}>
              <Ionicons name="arrow-up-outline" size={24} color={Colors.primary} />
            </View>
            <Text style={styles.actionLabel}>Send</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("Receive")}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: "rgba(0,212,170,0.18)" }]}>
              <Ionicons name="arrow-down-outline" size={24} color={Colors.secondary} />
            </View>
            <Text style={styles.actionLabel}>Receive</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("History")}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: "rgba(255,181,71,0.18)" }]}>
              <Ionicons name="receipt-outline" size={24} color={Colors.warning} />
            </View>
            <Text style={styles.actionLabel}>History</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => navigation.navigate("Sync")}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: "rgba(136,136,170,0.18)" }]}>
              <Ionicons name="sync-outline" size={24} color={Colors.textSecondary} />
            </View>
            <Text style={styles.actionLabel}>Sync</Text>
          </TouchableOpacity>
        </View>

        {/* ── Stats Strip ── */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="arrow-up-circle" size={20} color={Colors.error} />
            <View style={styles.statText}>
              <Text style={styles.statLabel}>Total Sent</Text>
              <Text style={[styles.statValue, { color: Colors.error }]}>₹{totalSent.toLocaleString("en-IN")}</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCard}>
            <Ionicons name="arrow-down-circle" size={20} color={Colors.success} />
            <View style={styles.statText}>
              <Text style={styles.statLabel}>Total Received</Text>
              <Text style={[styles.statValue, { color: Colors.success }]}>₹{totalReceived.toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </View>

        {/* ── Token Breakdown ── */}
        <TokenBreakdown counts={tokenCounts} />

        {/* ── Recent Transactions ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          {recentTx.length > 0 && (
            <TouchableOpacity onPress={() => navigation.navigate("History")} style={styles.seeAllBtn}>
              <Text style={styles.seeAll}>See All</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {recentTx.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="swap-horizontal-outline" size={32} color={Colors.textMuted} />
            </View>
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>Send your first payment via sound</Text>
          </View>
        ) : (
          recentTx.map((tx) => (
            <TransactionCard
              key={tx.tx_id}
              transaction={tx}
              onPress={() => navigation.navigate("History")}
            />
          ))
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingBottom: 110 },

  // Top Bar
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  appName: {
    color: Colors.primary,
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  greeting: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    marginTop: 2,
  },
  networkBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  networkDot: { width: 7, height: 7, borderRadius: 4 },
  networkText: { fontSize: 12, fontFamily: "Poppins_500Medium" },

  // Hero Balance Card
  heroCard: {
    marginHorizontal: 16,
    marginBottom: 20,
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: "hidden",
    position: "relative",
  },
  heroCircle1: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(108,99,255,0.07)",
    top: -40,
    right: -30,
  },
  heroCircle2: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(0,212,170,0.05)",
    bottom: -20,
    left: 20,
  },
  balanceLabel: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  balanceAmount: {
    color: Colors.text,
    fontSize: 40,
    fontFamily: "Poppins_700Bold",
    letterSpacing: -1,
  },
  pendingChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: "rgba(255,181,71,0.12)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  pendingChipText: {
    color: Colors.warning,
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
  },
  walletIdRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 16,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  walletIdText: {
    flex: 1,
    color: Colors.textMuted,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    letterSpacing: 0.3,
  },

  // Quick Actions
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  actionBtn: { alignItems: "center" },
  actionIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  actionLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },

  // Stats Strip
  statsRow: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 20,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  statCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  statDivider: { width: 1, backgroundColor: Colors.border },
  statText: {},
  statLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
  },
  statValue: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    marginTop: 1,
  },

  // Section header
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Poppins_600SemiBold",
  },
  seeAllBtn: { flexDirection: "row", alignItems: "center", gap: 2 },
  seeAll: { color: Colors.primary, fontSize: 13, fontFamily: "Poppins_500Medium" },

  // Empty
  emptyState: {
    alignItems: "center",
    paddingVertical: 36,
    marginHorizontal: 16,
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyText: { color: Colors.text, fontSize: 16, fontFamily: "Poppins_500Medium" },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
  },

  bottomPadding: { height: 20 },
});
