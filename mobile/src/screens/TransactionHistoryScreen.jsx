/**
 * @file Transaction History Screen — Ledger
 *
 * Full ledger with stats summary, search, date-grouped entries,
 * filter tabs with counts, and a tap-to-expand detail modal.
 */

import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  RefreshControl,
  Pressable,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import Colors from "../constants/colors";
import useTransactionStore from "../store/useTransactionStore";

// ── Helpers ─────────────────────────────────────────────────────────────────

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "SEND", label: "Sent" },
  { key: "RECEIVE", label: "Received" },
];

const STATUS_COLORS = {
  PENDING: Colors.warning,
  CONFIRMED: Colors.success,
  FAILED: Colors.error,
  REJECTED: Colors.error,
};

function dayLabel(unixSeconds) {
  const date = new Date(unixSeconds * 1000);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function formatTime(unixSeconds) {
  return new Date(unixSeconds * 1000).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function shortenId(id) {
  if (!id) return "—";
  if (id.length <= 20) return id;
  return `${id.substring(0, 10)}…${id.substring(id.length - 8)}`;
}

function getTokenIds(tx) {
  try {
    if (!tx.token_ids) return [];
    return typeof tx.token_ids === "string"
      ? JSON.parse(tx.token_ids)
      : tx.token_ids;
  } catch {
    return [];
  }
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function TransactionHistoryScreen({ navigation }) {
  const { transactions, filter, setFilter, loadTransactions, isLoading } =
    useTransactionStore();

  const [search, setSearch] = useState("");
  const [selectedTx, setSelectedTx] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  useEffect(() => {
    loadTransactions("ALL");
  }, []);

  // Reload whenever this screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadTransactions("ALL");
    }, [])
  );

  const handleCopy = useCallback(async (text, field) => {
    await Clipboard.setStringAsync(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1500);
  }, []);

  // ── Derived stats (always from entire "ALL" transaction list) ──
  const allTransactions = transactions; // store always has ALL loaded

  const totalSent = useMemo(
    () => allTransactions.filter((t) => t.type === "SEND").reduce((s, t) => s + t.amount, 0),
    [allTransactions]
  );
  const totalReceived = useMemo(
    () => allTransactions.filter((t) => t.type === "RECEIVE").reduce((s, t) => s + t.amount, 0),
    [allTransactions]
  );
  const sendCount = useMemo(() => allTransactions.filter((t) => t.type === "SEND").length, [allTransactions]);
  const receiveCount = useMemo(() => allTransactions.filter((t) => t.type === "RECEIVE").length, [allTransactions]);

  // ── Filter + search ──
  const filtered = useMemo(() => {
    let list = allTransactions;
    if (filter === "SEND") list = list.filter((t) => t.type === "SEND");
    else if (filter === "RECEIVE") list = list.filter((t) => t.type === "RECEIVE");

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          (t.counterparty && t.counterparty.toLowerCase().includes(q)) ||
          String(t.amount).includes(q) ||
          (t.tx_id && t.tx_id.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allTransactions, filter, search]);

  // ── Group by date ──
  const sections = useMemo(() => {
    const groups = {};
    for (const tx of filtered) {
      const label = dayLabel(tx.created_at);
      if (!groups[label]) groups[label] = [];
      groups[label].push(tx);
    }
    return Object.entries(groups).map(([title, data]) => ({ title, data }));
  }, [filtered]);

  // ── Render helpers ──

  const renderItem = useCallback(
    ({ item }) => {
      const isSend = item.type === "SEND";
      const iconBg = isSend ? "rgba(255,75,110,0.15)" : "rgba(0,212,170,0.15)";
      const iconColor = isSend ? Colors.error : Colors.success;
      const amountColor = isSend ? Colors.error : Colors.success;
      const statusColor = STATUS_COLORS[item.status] || Colors.textMuted;
      const tokenIds = getTokenIds(item);

      return (
        <TouchableOpacity
          style={styles.txRow}
          onPress={() => setSelectedTx(item)}
          activeOpacity={0.75}
        >
          <View style={[styles.txIcon, { backgroundColor: iconBg }]}>
            <Ionicons name={isSend ? "arrow-up" : "arrow-down"} size={18} color={iconColor} />
          </View>

          <View style={styles.txCenter}>
            <View style={styles.txTitleRow}>
              <Text style={styles.txType}>{isSend ? "Sent" : "Received"}</Text>
              <View style={[styles.txStatusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.txStatusText, { color: statusColor }]}>{item.status}</Text>
            </View>
            <Text style={styles.txCounterparty} numberOfLines={1}>
              {isSend ? "→" : "←"} {shortenId(item.counterparty)}
            </Text>
            <View style={styles.txMeta}>
              <Text style={styles.txTime}>{formatTime(item.created_at)}</Text>
              {tokenIds.length > 0 && (
                <Text style={styles.txTokenBadge}>
                  {tokenIds.length} token{tokenIds.length !== 1 ? "s" : ""}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.txRight}>
            <Text style={[styles.txAmount, { color: amountColor }]}>
              {isSend ? "-" : "+"}₹{item.amount?.toLocaleString("en-IN")}
            </Text>
            <Ionicons name="chevron-forward" size={13} color={Colors.textDisabled} style={{ marginTop: 4 }} />
          </View>
        </TouchableOpacity>
      );
    },
    []
  );

  const renderSectionHeader = useCallback(
    ({ section }) => (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <Text style={styles.sectionCount}>{section.data.length} txn{section.data.length !== 1 ? "s" : ""}</Text>
      </View>
    ),
    []
  );

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name="receipt-outline" size={36} color={Colors.textMuted} />
      </View>
      <Text style={styles.emptyText}>
        {search ? "No results found" : "No transactions yet"}
      </Text>
      <Text style={styles.emptySubtext}>
        {search ? `Nothing matching "${search}"` : "Your transaction history will appear here"}
      </Text>
    </View>
  );

  // ── Detail Modal ──

  const DetailModal = () => {
    if (!selectedTx) return null;
    const isSend = selectedTx.type === "SEND";
    const amountColor = isSend ? Colors.error : Colors.success;
    const statusColor = STATUS_COLORS[selectedTx.status] || Colors.textMuted;
    const tokenIds = getTokenIds(selectedTx);
    const fullDate = new Date(selectedTx.created_at * 1000).toLocaleString("en-IN", {
      day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });

    return (
      <Modal
        visible={!!selectedTx}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTx(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedTx(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            {/* Handle */}
            <View style={styles.modalHandle} />

            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={[
                styles.modalIcon,
                { backgroundColor: isSend ? "rgba(255,75,110,0.15)" : "rgba(0,212,170,0.15)" }
              ]}>
                <Ionicons
                  name={isSend ? "arrow-up" : "arrow-down"}
                  size={28}
                  color={isSend ? Colors.error : Colors.success}
                />
              </View>
              <Text style={[styles.modalAmount, { color: amountColor }]}>
                {isSend ? "-" : "+"}₹{selectedTx.amount?.toLocaleString("en-IN")}
              </Text>
              <Text style={styles.modalTypeLabel}>{isSend ? "Payment Sent" : "Payment Received"}</Text>
              <View style={[styles.modalStatusChip, { backgroundColor: statusColor + "22", borderColor: statusColor + "66" }]}>
                <View style={[styles.modalStatusDot, { backgroundColor: statusColor }]} />
                <Text style={[styles.modalStatusText, { color: statusColor }]}>{selectedTx.status}</Text>
              </View>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Date */}
              <DetailRow
                label="Date & Time"
                value={fullDate}
                icon="calendar-outline"
                field="date"
              />

              {/* Counterparty */}
              <DetailRow
                label={isSend ? "Recipient" : "Sender"}
                value={selectedTx.counterparty || "—"}
                icon="person-outline"
                field="counterparty"
                copyable
                onCopy={() => handleCopy(selectedTx.counterparty, "counterparty")}
                copied={copiedField === "counterparty"}
              />

              {/* TX ID */}
              <DetailRow
                label="Transaction ID"
                value={selectedTx.tx_id}
                icon="finger-print-outline"
                field="txid"
                copyable
                onCopy={() => handleCopy(selectedTx.tx_id, "txid")}
                copied={copiedField === "txid"}
                mono
              />

              {/* Risk */}
              {selectedTx.risk_level && (
                <DetailRow
                  label="Risk Level"
                  value={selectedTx.risk_level}
                  icon="shield-checkmark-outline"
                  valueColor={selectedTx.risk_level === "LOW" ? Colors.success : Colors.warning}
                />
              )}

              {/* Token IDs */}
              {tokenIds.length > 0 && (
                <View style={styles.detailSection}>
                  <View style={styles.detailLabelRow}>
                    <Ionicons name="layers-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.detailLabel}>
                      Tokens ({tokenIds.length})
                    </Text>
                  </View>
                  <View style={styles.tokenList}>
                    {tokenIds.map((tid, i) => (
                      <TouchableOpacity
                        key={tid}
                        style={styles.tokenChip}
                        onPress={() => handleCopy(tid, `token_${i}`)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.tokenChipText} numberOfLines={1}>
                          {shortenId(tid)}
                        </Text>
                        <Ionicons
                          name={copiedField === `token_${i}` ? "checkmark" : "copy-outline"}
                          size={11}
                          color={copiedField === `token_${i}` ? Colors.success : Colors.textDisabled}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={{ height: 32 }} />
            </ScrollView>

            <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedTx(null)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Header ── */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Ledger</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ── Stats ── */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{allTransactions.length}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: Colors.error }]}>
            ₹{totalSent.toLocaleString("en-IN")}
          </Text>
          <Text style={styles.statLabel}>↑ Sent ({sendCount})</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: Colors.success }]}>
            ₹{totalReceived.toLocaleString("en-IN")}
          </Text>
          <Text style={styles.statLabel}>↓ Received ({receiveCount})</Text>
        </View>
      </View>

      {/* Net flow indicator */}
      {(totalSent > 0 || totalReceived > 0) && (
        <View style={styles.netRow}>
          <Text style={styles.netLabel}>Net flow: </Text>
          <Text style={[
            styles.netValue,
            { color: totalReceived >= totalSent ? Colors.success : Colors.error }
          ]}>
            {totalReceived >= totalSent ? "+" : "-"}₹{Math.abs(totalReceived - totalSent).toLocaleString("en-IN")}
          </Text>
        </View>
      )}

      {/* ── Search ── */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by wallet ID, amount..."
          placeholderTextColor={Colors.textDisabled}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Filter Tabs ── */}
      <View style={styles.filterRow}>
        {FILTERS.map(({ key, label }) => {
          const count = key === "ALL" ? allTransactions.length
            : key === "SEND" ? sendCount : receiveCount;
          const active = filter === key;
          return (
            <TouchableOpacity
              key={key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => setFilter(key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {label}
              </Text>
              {count > 0 && (
                <View style={[styles.filterBadge, active && styles.filterBadgeActive]}>
                  <Text style={[styles.filterBadgeText, active && styles.filterBadgeTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Transaction List ── */}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.tx_id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={sections.length === 0 && styles.emptyContainer}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => loadTransactions(filter)}
            tintColor={Colors.primary}
          />
        }
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />

      <DetailModal />
    </SafeAreaView>
  );
}

// ── DetailRow helper ──────────────────────────────────────────────────────────

function DetailRow({ label, value, icon, copyable, onCopy, copied, mono, valueColor }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLabelRow}>
        <Ionicons name={icon} size={14} color={Colors.textMuted} />
        <Text style={styles.detailLabel}>{label}</Text>
      </View>
      <TouchableOpacity
        style={styles.detailValueRow}
        onPress={copyable ? onCopy : undefined}
        activeOpacity={copyable ? 0.7 : 1}
        disabled={!copyable}
      >
        <Text
          style={[
            styles.detailValue,
            mono && styles.detailValueMono,
            valueColor && { color: valueColor },
          ]}
          numberOfLines={copyable ? 2 : undefined}
        >
          {value}
        </Text>
        {copyable && (
          <Ionicons
            name={copied ? "checkmark" : "copy-outline"}
            size={14}
            color={copied ? Colors.success : Colors.textMuted}
            style={{ marginLeft: 6 }}
          />
        )}
      </TouchableOpacity>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Top bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backBtn: { padding: 4 },
  screenTitle: {
    color: Colors.text,
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
  },

  // Stats
  statsRow: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  statDivider: { width: 1, backgroundColor: Colors.border },
  statValue: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
  },
  statLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },

  // Net flow
  netRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  netLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  netValue: {
    fontSize: 13,
    fontFamily: "Poppins_700Bold",
  },

  // Search
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    padding: 0,
  },

  // Filters
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: Colors.card,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterTabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  filterTextActive: {
    color: Colors.text,
    fontFamily: "Poppins_600SemiBold",
  },
  filterBadge: {
    backgroundColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  filterBadgeActive: { backgroundColor: "rgba(255,255,255,0.25)" },
  filterBadgeText: { color: Colors.textMuted, fontSize: 10, fontFamily: "Poppins_600SemiBold" },
  filterBadgeTextActive: { color: Colors.text },

  // List
  list: { flex: 1 },

  // Section header
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginTop: 4,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  sectionCount: {
    color: Colors.textDisabled,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
  },

  // Transaction row
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 14,
    marginHorizontal: 16,
    marginBottom: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  txCenter: { flex: 1 },
  txTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 2,
  },
  txType: { color: Colors.text, fontSize: 13, fontFamily: "Poppins_600SemiBold" },
  txStatusDot: { width: 5, height: 5, borderRadius: 3 },
  txStatusText: { fontSize: 10, fontFamily: "Poppins_500Medium" },
  txCounterparty: {
    color: Colors.textMuted,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    marginBottom: 3,
  },
  txMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  txTime: { color: Colors.textDisabled, fontSize: 10, fontFamily: "Poppins_400Regular" },
  txTokenBadge: {
    color: Colors.textDisabled,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    backgroundColor: Colors.surface,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  txRight: { alignItems: "flex-end" },
  txAmount: { fontSize: 14, fontFamily: "Poppins_700Bold" },

  // Empty
  emptyContainer: { flex: 1, justifyContent: "center" },
  emptyState: { alignItems: "center", paddingVertical: 60 },
  emptyIconWrap: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: { color: Colors.text, fontSize: 17, fontFamily: "Poppins_500Medium" },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
    textAlign: "center",
    paddingHorizontal: 30,
  },

  // ── Detail Modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 32,
    maxHeight: "85%",
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomWidth: 0,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 4,
  },
  modalHeader: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  modalAmount: { fontSize: 34, fontFamily: "Poppins_700Bold", letterSpacing: -1 },
  modalTypeLabel: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
    marginTop: 2,
    marginBottom: 10,
  },
  modalStatusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  modalStatusDot: { width: 7, height: 7, borderRadius: 4 },
  modalStatusText: { fontSize: 12, fontFamily: "Poppins_600SemiBold" },

  // Detail rows
  modalBody: { paddingHorizontal: 20, paddingTop: 8 },
  detailRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  detailLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 },
  detailLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  detailValueRow: { flexDirection: "row", alignItems: "center" },
  detailValue: {
    flex: 1,
    color: Colors.text,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 18,
  },
  detailValueMono: { fontFamily: "Poppins_400Regular", fontSize: 12, letterSpacing: 0.3 },

  // Token list
  detailSection: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tokenList: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  tokenChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.card,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tokenChipText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    maxWidth: 120,
  },

  // Close button
  modalClose: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: Colors.card,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalCloseText: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
});
