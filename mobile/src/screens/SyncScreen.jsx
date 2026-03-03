/**
 * @file Sync Screen
 *
 * Server sync management:
 *   - Shows sync status and last sync time
 *   - Manual sync trigger
 *   - Pending items count
 *   - Sync result display
 */

import React, { useEffect } from "react";
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import PrimaryButton from "../components/PrimaryButton";
import OfflineBanner from "../components/OfflineBanner";
import useNetworkStatus from "../hooks/useNetworkStatus";
import useSyncStore from "../store/useSyncStore";
import useWalletStore from "../store/useWalletStore";

/**
 * Sync screen for server communication.
 */
export default function SyncScreen() {
  const { isConnected } = useNetworkStatus();
  const {
    isSyncing,
    lastSyncAt,
    pendingCount,
    pendingChangeTotal,
    lastResult,
    error,
    sync,
    loadSyncStatus,
  } = useSyncStore();
  const refreshBalances = useWalletStore((s) => s.refreshBalances);

  useEffect(() => {
    loadSyncStatus();
  }, []);

  const handleSync = async () => {
    const result = await sync();
    if (result) {
      await refreshBalances();
    }
  };

  const formatTime = (ts) => {
    if (!ts) return "Never";
    const d = new Date(ts);
    return `${d.toLocaleDateString("en-IN")} ${d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Server Sync</Text>

        {/* Status Card */}
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.label}>Connection</Text>
            <View style={styles.connRow}>
              <View style={[styles.connDot, { backgroundColor: isConnected ? Colors.success : Colors.error }]} />
              <Text style={[styles.value, { color: isConnected ? Colors.success : Colors.error }]}>
                {isConnected ? "Online" : "Offline"}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statusRow}>
            <Text style={styles.label}>Last Sync</Text>
            <Text style={styles.value}>{formatTime(lastSyncAt)}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.statusRow}>
            <Text style={styles.label}>Pending Items</Text>
            <Text
              style={[
                styles.value,
                pendingCount > 0 && { color: Colors.warning },
              ]}
            >
              {pendingCount}
            </Text>
          </View>

          {pendingChangeTotal > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.statusRow}>
                <Text style={styles.label}>Change Pending</Text>
                <Text style={[styles.value, { color: Colors.warning }]}>
                  ₹{pendingChangeTotal} awaiting settlement
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Sync Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How Sync Works</Text>
          <Text style={styles.infoText}>
            When online, SoundWave Pay syncs your unconfirmed tokens with the
            server to:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bullet}>• Verify token authenticity</Text>
            <Text style={styles.bullet}>• Detect double-spending</Text>
            <Text style={styles.bullet}>• Refresh expired tokens</Text>
            <Text style={styles.bullet}>• Settle change from payments</Text>
          </View>
          <Text style={styles.infoNote}>
            Auto-sync happens when you come back online.
          </Text>
        </View>

        {/* Last Result */}
        {lastResult && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>Last Sync Result</Text>
            {lastResult.confirmed !== undefined && (
              <View style={styles.resultRow}>
                <Ionicons name="checkmark-circle" size={15} color={Colors.success} />
                <Text style={[styles.resultLine, { color: Colors.success }]}> Confirmed: {lastResult.confirmed}</Text>
              </View>
            )}
            {lastResult.rejected !== undefined && (
              <View style={styles.resultRow}>
                <Ionicons name="close-circle" size={15} color={Colors.error} />
                <Text style={[styles.resultLine, { color: Colors.error }]}> Rejected: {lastResult.rejected}</Text>
              </View>
            )}
            {lastResult.received !== undefined && (
              <View style={styles.resultRow}>
                <Ionicons name="arrow-down-circle" size={15} color={Colors.primary} />
                <Text style={[styles.resultLine, { color: Colors.primary }]}> Received fresh: {lastResult.received}</Text>
              </View>
            )}
            {lastResult.changeSettled > 0 && (
              <View style={styles.resultRow}>
                <Ionicons name="cash-outline" size={15} color={Colors.success} />
                <Text style={[styles.resultLine, { color: Colors.success }]}> Change settled: ₹{lastResult.changeSettled}</Text>
              </View>
            )}
            {lastResult.changePending > 0 && (
              <View style={styles.resultRow}>
                <Ionicons name="time-outline" size={15} color={Colors.warning} />
                <Text style={[styles.resultLine, { color: Colors.warning }]}> Change pending: ₹{lastResult.changePending} (receiver not synced yet)</Text>
              </View>
            )}
          </View>
        )}

        {/* Error */}
        {error && (
          <View style={styles.errorCard}>
            <Ionicons name="warning-outline" size={16} color={Colors.error} style={{ marginRight: 6 }} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Sync Button */}
        <View style={styles.buttonContainer}>
          <PrimaryButton
            title={isSyncing ? "Syncing..." : "Sync Now"}
            icon="sync"
            onPress={handleSync}
            loading={isSyncing}
            disabled={!isConnected || isSyncing}
            style={styles.syncButton}
          />
          {!isConnected && (
            <Text style={styles.offlineNote}>
              Connect to the internet to sync
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  title: {
    color: Colors.text,
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 20,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  label: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
  },
  value: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  infoCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  infoTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 8,
  },
  infoText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    marginBottom: 8,
  },
  bulletList: {
    gap: 4,
    marginBottom: 8,
  },
  bullet: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    paddingLeft: 8,
  },
  infoNote: {
    color: Colors.secondary,
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    fontStyle: "italic",
  },
  resultCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  resultTitle: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 8,
  },
  resultLine: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    paddingVertical: 2,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 3,
  },
  connRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  connDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.failedBg,
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  buttonContainer: {
    paddingHorizontal: 16,
    alignItems: "center",
  },
  syncButton: {
    width: "100%",
  },
  offlineNote: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 8,
  },
});

