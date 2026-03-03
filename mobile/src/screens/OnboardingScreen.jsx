/**
 * @file Onboarding Screen
 *
 * First-launch experience:
 *   1. Welcome splash with SoundWave Pay branding
 *   2. Create wallet → keypair generation → username input
 *   3. Demo mode option to skip server registration
 */

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import PrimaryButton from "../components/PrimaryButton";
import useWalletStore from "../store/useWalletStore";
import { DEMO_TOKENS } from "../constants/demoTokens";

/**
 * Onboarding screen shown on first launch.
 * Handles wallet creation and demo token seeding.
 */
export default function OnboardingScreen() {
  const [step, setStep] = useState("welcome"); // welcome | create | done
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const { createWallet, seedDemoTokens, initialize } = useWalletStore();

  /**
   * Creates a new wallet with the entered username.
   */
  const handleCreateWallet = async () => {
    if (!username.trim()) {
      Alert.alert(
        "Username Required",
        "Please enter a username for your wallet.",
      );
      return;
    }

    setLoading(true);
    try {
      await createWallet(username.trim());
      setStep("done");
    } catch (err) {
      Alert.alert("Error", "Failed to create wallet: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Seeds demo tokens and enters the app.
   */
  const handleDemoMode = async () => {
    setLoading(true);
    try {
      if (step !== "done") {
        await createWallet(username.trim() || "DemoUser");
      }
      await seedDemoTokens(DEMO_TOKENS);
      await initialize();
    } catch (err) {
      Alert.alert("Error", "Failed to seed demo tokens: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Skips demo mode and enters with empty wallet.
   */
  const handleSkip = async () => {
    await initialize();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {step === "welcome" && (
          <View style={styles.centered}>
            <View style={styles.logoCircle}>
              <Ionicons name="radio" size={48} color={Colors.text} />
            </View>
            <Text style={styles.title}>SoundWave Pay</Text>
            <Text style={styles.subtitle}>
              Sovereign Offline Payments{"\n"}via Sound Waves
            </Text>
            <Text style={styles.description}>
              Transfer money between phones using only sound.{"\n"}
              No WiFi • No Bluetooth • No Internet
            </Text>

            <View style={styles.buttonGroup}>
              <PrimaryButton
                title="Create Wallet"
                icon="lock-closed-outline"
                onPress={() => setStep("create")}
                style={styles.mainButton}
              />
              <PrimaryButton
                title="Demo Mode (Quick Start)"
                icon="flash-outline"
                onPress={handleDemoMode}
                variant="secondary"
                loading={loading}
                style={styles.mainButton}
              />
            </View>
          </View>
        )}

        {step === "create" && (
          <View style={styles.centered}>
            <Text style={styles.stepTitle}>Choose a Username</Text>
            <Text style={styles.stepDesc}>
              This identifies you in offline transactions.
            </Text>

            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder="e.g. satoshi"
              placeholderTextColor={Colors.textDisabled}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
            />

            <View style={styles.buttonGroup}>
              <PrimaryButton
                title="Create Wallet"
                onPress={handleCreateWallet}
                loading={loading}
                style={styles.mainButton}
              />
              <PrimaryButton
                title="Back"
                onPress={() => setStep("welcome")}
                variant="secondary"
                style={styles.mainButton}
              />
            </View>
          </View>
        )}

        {step === "done" && (
          <View style={styles.centered}>
            <View style={styles.successCircle}>
              <Ionicons name="checkmark-circle" size={56} color={Colors.success} />
            </View>
            <Text style={styles.stepTitle}>Wallet Created!</Text>
            <Text style={styles.stepDesc}>
              Your ECDSA P-256 keypair has been generated and stored securely
              on-device.
            </Text>

            <View style={styles.buttonGroup}>
              <PrimaryButton
                title="Load Demo Tokens"
                icon="wallet-outline"
                onPress={handleDemoMode}
                loading={loading}
                style={styles.mainButton}
              />
              <PrimaryButton
                title="Start with Empty Wallet"
                onPress={handleSkip}
                variant="secondary"
                style={styles.mainButton}
              />
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    justifyContent: "center",
  },
  centered: {
    alignItems: "center",
    paddingHorizontal: 32,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  title: {
    color: Colors.text,
    fontSize: 32,
    fontFamily: "Poppins_700Bold",
    marginBottom: 8,
  },
  subtitle: {
    color: Colors.primary,
    fontSize: 16,
    fontFamily: "Poppins_500Medium",
    textAlign: "center",
    marginBottom: 16,
  },
  description: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 40,
  },
  stepTitle: {
    color: Colors.text,
    fontSize: 24,
    fontFamily: "Poppins_700Bold",
    marginBottom: 8,
  },
  stepDesc: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    marginBottom: 24,
  },
  successCircle: {
    marginBottom: 16,
  },
  input: {
    width: "100%",
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 18,
    fontFamily: "Poppins_500Medium",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 24,
    textAlign: "center",
  },
  buttonGroup: {
    width: "100%",
    gap: 12,
  },
  mainButton: {
    width: "100%",
  },
});
