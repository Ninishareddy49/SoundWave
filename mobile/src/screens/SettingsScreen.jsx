/**
 * @file Settings Screen
 *
 * Displays device info, public key, wallet management options.
 */

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  TouchableOpacity,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import PrimaryButton from "../components/PrimaryButton";
import useWalletStore from "../store/useWalletStore";
import { getPublicKey } from "../services/cryptoService";

/**
 * Settings screen for wallet management and device info.
 */
export default function SettingsScreen() {
  const { user, confirmedBalance, unconfirmedBalance, resetWallet } =
    useWalletStore();
  const [publicKey, setPublicKey] = useState(null);

  React.useEffect(() => {
    loadPublicKey();
  }, []);

  const loadPublicKey = async () => {
    try {
      const pk = await getPublicKey();
      setPublicKey(pk);
    } catch (err) {
      console.warn("Failed to load public key:", err);
    }
  };

  const copyPublicKey = async () => {
    if (publicKey) {
      await Clipboard.setStringAsync(publicKey);
      Alert.alert("Copied", "Public key copied to clipboard.");
    }
  };

  const handleReset = () => {
    Alert.alert(
      "Reset Wallet",
      "This will DELETE all tokens, transaction history, and keys. This action is IRREVERSIBLE.\n\nAre you absolutely sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Everything",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Final Confirmation",
              "Last chance. All funds will be permanently lost.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "RESET",
                  style: "destructive",
                  onPress: resetWallet,
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Settings</Text>

        {/* Wallet Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Wallet Info</Text>

          <View style={styles.row}>
            <Text style={styles.label}>Username</Text>
            <Text style={styles.value}>@{user?.username || "—"}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>User ID</Text>
            <Text style={styles.valueMono} numberOfLines={1}>
              {user?.id?.substring(0, 16)}...
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>Confirmed</Text>
            <Text style={[styles.value, { color: Colors.success }]}>
              ₹{confirmedBalance}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.label}>Unconfirmed</Text>
            <Text style={[styles.value, { color: Colors.warning }]}>
              ₹{unconfirmedBalance}
            </Text>
          </View>
        </View>

        {/* Public Key */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Public Key (ECDSA P-256)</Text>
          <TouchableOpacity onPress={copyPublicKey}>
            <Text style={styles.keyText} numberOfLines={3}>
              {publicKey || "Loading..."}
            </Text>
            <Text style={styles.tapHint}>Tap to copy</Text>
          </TouchableOpacity>
        </View>

        {/* Security Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Security</Text>
          {[
            { icon: "lock-closed-outline", text: "Private key stored in Secure Enclave" },
            { icon: "radio-outline",        text: "Digit-tone audio: 500-1900 Hz range" },
            { icon: "link-outline",         text: "Custody chain prevents double-spending" },
            { icon: "checkmark-circle-outline", text: "Goertzel algorithm decodes tones" },
          ].map(({ icon, text }) => (
            <View key={icon} style={styles.securityRow}>
              <Ionicons name={icon} size={18} color={Colors.primary} style={styles.securityIcon} />
              <Text style={styles.securityText}>{text}</Text>
            </View>
          ))}
        </View>

        {/* About */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>About</Text>
          <Text style={styles.aboutText}>
            SoundWave Pay — Sovereign Offline Payments
          </Text>
          <Text style={styles.aboutVersion}>
            Version 1.0.0 (Hackathon Build)
          </Text>
          <Text style={styles.aboutNote}>
            Built for environments with zero connectivity.{"\n"}
            Uses sound waves for P2P token transfer.
          </Text>
        </View>

        {/* Danger Zone */}
        <View style={[styles.card, styles.dangerCard]}>
          <View style={styles.dangerHeader}>
            <Ionicons name="warning-outline" size={18} color={Colors.error} />
            <Text style={[styles.cardTitle, { color: Colors.error, marginLeft: 8, marginBottom: 0 }]}>Danger Zone</Text>
          </View>
          <PrimaryButton
            title="Reset Wallet"
            onPress={handleReset}
            variant="danger"
            icon="trash-outline"
            style={styles.resetButton}
          />
          <Text style={styles.dangerNote}>
            This permanently deletes all data including tokens and keys.
          </Text>
        </View>

        <View style={styles.footer}>
          <Ionicons name="volume-high-outline" size={16} color={Colors.textMuted} />
          <Text style={styles.footerText}>  SoundWave Pay  ·  For India</Text>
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
    marginBottom: 12,
  },
  cardTitle: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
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
  valueMono: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    maxWidth: "60%",
  },
  keyText: {
    color: Colors.secondary,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    backgroundColor: Colors.surface,
    borderRadius: 8,
    padding: 12,
    lineHeight: 18,
  },
  tapHint: {
    color: Colors.textDisabled,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    marginTop: 6,
  },
  securityRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    gap: 10,
  },
  securityIcon: {
    width: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  securityText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    flex: 1,
  },
  aboutText: {
    color: Colors.text,
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  aboutVersion: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
  },
  aboutNote: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 8,
    lineHeight: 20,
  },
  dangerCard: {
    borderWidth: 1,
    borderColor: Colors.error,
  },
  resetButton: {
    marginBottom: 8,
  },
  dangerNote: {
    color: Colors.textMuted,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    gap: 6,
  },
  footerText: {
    color: Colors.textDisabled,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
});
