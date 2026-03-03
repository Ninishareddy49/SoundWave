/**
 * @file Send Screen
 *
 * Payment creation flow:
 *   1. Enter amount via numeric keypad
 *   2. Enter receiver ID
 *   3. Preview token selection
 *   4. Navigate to TransmitScreen for audio transmission
 */

import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TextInput,
  ScrollView,
  Alert,
  TouchableOpacity,
} from "react-native";
import Colors from "../constants/colors";
import AmountInput from "../components/AmountInput";
import PrimaryButton from "../components/PrimaryButton";
import RiskBadge from "../components/RiskBadge";
import useWalletStore from "../store/useWalletStore";
import { DEMO_USERS } from "../constants/demoUsers";
import {
  selectTokensForPayment,
  formatTokenBreakdown,
} from "../services/tokenService";
import { assessPaymentRisk } from "../services/riskEngine";

/**
 * Send payment screen with amount entry and token selection preview.
 */
export default function SendScreen({ navigation }) {
  const [amount, setAmount] = useState("0");
  const [receiverId, setReceiverId] = useState("");
  const [selectedContact, setSelectedContact] = useState(null);
  const { availableTokens, confirmedBalance } = useWalletStore();

  const numericAmount = parseInt(amount, 10) || 0;

  // Compute token selection whenever amount changes
  const selection = useMemo(() => {
    if (numericAmount <= 0) return null;
    return selectTokensForPayment(availableTokens, numericAmount);
  }, [numericAmount, availableTokens]);

  // Compute risk for selected tokens
  const risk = useMemo(() => {
    if (!selection?.success || !selection.tokens.length) return null;
    return assessPaymentRisk(selection.tokens);
  }, [selection]);

  /**
   * Validates inputs and navigates to the transmit screen.
   */
  const handleTransmit = () => {
    if (numericAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter an amount greater than 0.");
      return;
    }

    if (!selection?.success) {
      Alert.alert(
        "Insufficient Balance",
        selection?.error || "Cannot complete payment.",
      );
      return;
    }

    navigation.navigate("Transmit", {
      amount: numericAmount,
      receiverId: receiverId.trim() || "demo-receiver",
      selectedTokens: selection.tokens,
      change: selection.change,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Send Payment</Text>
        <Text style={styles.balanceInfo}>
          Available: ₹{confirmedBalance.toLocaleString("en-IN")}
        </Text>

        <AmountInput
          value={amount}
          onChange={setAmount}
          maxAmount={confirmedBalance}
        />

        {/* Receiver ID */}
        <View style={styles.receiverSection}>
          <Text style={styles.label}>Receiver ID</Text>
          <TextInput
            style={styles.input}
            value={receiverId}
            onChangeText={(text) => {
              setReceiverId(text);
              setSelectedContact(null);
            }}
            placeholder="Enter receiver's user ID"
            placeholderTextColor={Colors.textDisabled}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Demo Contacts */}
          <Text style={[styles.label, { marginTop: 16 }]}>Demo Contacts</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.contactsRow}
          >
            {DEMO_USERS.map((contact) => (
              <TouchableOpacity
                key={contact.id}
                style={[
                  styles.contactChip,
                  selectedContact?.id === contact.id && styles.contactChipActive,
                ]}
                onPress={() => {
                  setReceiverId(contact.id);
                  setSelectedContact(contact);
                }}
              >
                <View style={styles.contactAvatar}>
                  <Text style={styles.contactAvatarText}>
                    {contact.username.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.contactName,
                    selectedContact?.id === contact.id &&
                      styles.contactNameActive,
                  ]}
                >
                  {contact.username}
                </Text>
                <Text style={styles.contactDesc}>{contact.description}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {selectedContact && (
            <Text style={styles.selectedInfo}>
              Sending to: {selectedContact.username} — {selectedContact.description}
            </Text>
          )}
        </View>

        {/* Token Selection Preview */}
        {selection && numericAmount > 0 && (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>Token Selection</Text>
            {selection.success ? (
              <>
                <Text style={styles.previewText}>
                  Will use: {formatTokenBreakdown(selection.tokens)}
                </Text>
                {selection.change > 0 && (
                  <Text style={styles.changeText}>
                    Change: ₹{selection.change} (settled on sync)
                  </Text>
                )}
                {risk && risk.level !== "LOW" && (
                  <View style={styles.riskRow}>
                    <RiskBadge level={risk.level} />
                    {risk.warnings.map((w, i) => (
                      <Text key={i} style={styles.warningText}>
                        {w}
                      </Text>
                    ))}
                  </View>
                )}
              </>
            ) : (
              <Text style={styles.errorText}>{selection.error}</Text>
            )}
          </View>
        )}

        <View style={styles.buttonContainer}>
          <PrimaryButton
            title="Transmit via Sound"
            icon="radio"
            onPress={handleTransmit}
            disabled={!selection?.success}
            style={styles.transmitButton}
          />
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
    textAlign: "center",
    marginTop: 20,
    marginBottom: 4,
  },
  balanceInfo: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    marginBottom: 20,
  },
  receiverSection: {
    paddingHorizontal: 24,
    marginTop: 20,
  },
  label: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  contactsRow: {
    marginBottom: 8,
  },
  contactChip: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 10,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: Colors.border,
    minWidth: 100,
  },
  contactChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + "18",
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  contactAvatarText: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
  },
  contactName: {
    color: Colors.text,
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
  },
  contactNameActive: {
    color: Colors.primary,
  },
  contactDesc: {
    color: Colors.textMuted,
    fontSize: 10,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },
  selectedInfo: {
    color: Colors.primary,
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    marginTop: 8,
  },
  preview: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 24,
    marginTop: 16,
  },
  previewTitle: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    marginBottom: 8,
  },
  previewText: {
    color: Colors.secondary,
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  changeText: {
    color: Colors.warning,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
  },
  riskRow: {
    marginTop: 8,
    gap: 4,
  },
  warningText: {
    color: Colors.warning,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
  },
  buttonContainer: {
    paddingHorizontal: 24,
    marginTop: 24,
  },
  transmitButton: {
    width: "100%",
  },
});
