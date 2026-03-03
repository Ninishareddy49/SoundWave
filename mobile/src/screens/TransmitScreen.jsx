/**
 * @file Transmit Screen
 *
 * Binary FSK audio transmission UI:
 *   - Encodes payment as binary FSK audio (only 0s and 1s!)
 *   - Loops the packet multiple times through speaker
 *   - Receiver auto-decodes when it catches a valid packet
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, StyleSheet, SafeAreaView, Alert, TouchableOpacity } from "react-native";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import WaveAnimation from "../components/WaveAnimation";
import SoundMeter from "../components/SoundMeter";
import PrimaryButton from "../components/PrimaryButton";
import useWalletStore from "../store/useWalletStore";
import useTransactionStore from "../store/useTransactionStore";
import { encodePaymentToAudio, samplesToWav } from "../services/audioEncoder";
import { markTokensSpent, addSpentToken, insertChangeRequest } from "../services/storageService";

/**
 * Full-screen audio transmission. Receives navigation params:
 *   - amount: number
 *   - receiverId: string
 *   - selectedTokens: Array<Object>
 *   - change: number
 */
export default function TransmitScreen({ route, navigation }) {
  const { amount, receiverId, selectedTokens, change } = route.params;
  const { user, refreshBalances } = useWalletStore();
  const { recordSend } = useTransactionStore();

  const [status, setStatus] = useState("PREPARING"); // PREPARING | TRANSMITTING | DONE | ERROR
  const [progress, setProgress] = useState(0);
  const [sound, setSound] = useState(null);
  const [error, setError] = useState(null);
  const soundRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    prepareAndTransmit();
    return () => {
      isMountedRef.current = false;
      if (soundRef.current) soundRef.current.unloadAsync();
    };
  }, []);

  /**
   * Encode the payment as binary FSK audio and play it.
   * Two frequencies: 800Hz=0, 1400Hz=1. Loops the packet for receiver to catch.
   */
  const prepareAndTransmit = async () => {
    try {
      setStatus("PREPARING");
      if (!user) throw new Error("No wallet found");

      // Extract numeric user ID (strip non-digits, take last 3 digits, clamp 0-255)
      const numericUserId = String(user.id).replace(/\D/g, '').slice(-3) || '0';

      // Encode to binary audio — userId(8 bits) + amount(16 bits) + checksum(8 bits)
      // Loops the packet multiple times with gaps between each
      const encoded = encodePaymentToAudio(numericUserId, amount);
      console.log(`[SWP-TX] Binary FSK: ₹${amount} user=${numericUserId} loops=${encoded.loopCount} dur=${encoded.estimatedDurationMs}ms`);
      console.log(`[SWP-TX] Bits: ${encoded.packetBits.join('')}`);

      const wavBuffer = samplesToWav(encoded.samples);
      const wavBase64 = arrayBufferToBase64(wavBuffer);
      const wavUri = FileSystem.cacheDirectory + "soundwave_tx.wav";
      await FileSystem.writeAsStringAsync(wavUri, wavBase64, { encoding: 'base64' });

      setStatus("TRANSMITTING");
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: false,
        playThroughEarpieceAndroid: false,
      });

      const { sound: playbackSound } = await Audio.Sound.createAsync(
        { uri: wavUri },
        { shouldPlay: true, volume: 1.0 },
      );
      setSound(playbackSound);
      soundRef.current = playbackSound;

      playbackSound.setOnPlaybackStatusUpdate((ps) => {
        if (!isMountedRef.current) return;
        if (ps.isLoaded) {
          if (ps.durationMillis) setProgress(ps.positionMillis / ps.durationMillis);
          if (ps.didJustFinish) handleTransmissionComplete(selectedTokens);
        }
      });
    } catch (err) {
      console.error("Transmit error:", err);
      setStatus("ERROR");
      setError(err.message);
    }
  };

  /**
   * Handles post-transmission bookkeeping.
   */
  const handleTransmissionComplete = async (signedTokens) => {
    try {
      // Mark tokens as spent locally
      const tokenIds = signedTokens.map((t) => t.token_id);
      await markTokensSpent(tokenIds);
      for (const id of tokenIds) {
        await addSpentToken(id, receiverId);
      }

      // Record the transaction
      const txId = await recordSend({
        counterparty: receiverId,
        amount,
        tokenIds,
        riskLevel: "LOW",
      });

      // If sender overpaid with a larger denomination, record the change owed
      if (change > 0) {
        await insertChangeRequest(txId, change, tokenIds);
        console.log(`[SWP-TX] ₹${change} change request recorded (tx=${txId})`);
      }

      // Refresh balances
      await refreshBalances();

      setStatus("DONE");
      setProgress(1);
    } catch (err) {
      console.error("Post-transmission error:", err);
      setStatus("ERROR");
      setError(err.message);
    }
  };

  /**
   * Retries the transmission.
   */
  const handleRetry = () => {
    setStatus("PREPARING");
    setProgress(0);
    setError(null);
    if (soundRef.current) {
      soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    prepareAndTransmit();
  };

  /**
   * Cancels the ongoing transmission — stops playback and goes back.
   */
  const handleCancel = async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    } catch (e) {
      // Ignore unload errors
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Amount Display */}
        <Text style={styles.amount}>₹{amount}</Text>
        <Text style={styles.receiverText}>
          To: {receiverId.substring(0, 16)}...
        </Text>

        {/* Status */}
        <View style={styles.statusSection}>
          {status === "PREPARING" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.primaryDark + '55' }]}>
                <Ionicons name="lock-closed" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.statusText}>Preparing binary signal...</Text>
              <Text style={styles.statusSub}>Encoding payment as binary 0s and 1s</Text>
            </>
          )}

          {status === "TRANSMITTING" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.primaryDark + '55' }]}>
                <Ionicons name="radio" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.statusText}>Transmitting Binary</Text>
              <WaveAnimation active={true} color={Colors.primary} height={72} />
              <SoundMeter active={true} level={0.7} height={44} />
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
              </View>
              <Text style={styles.progressText}>{Math.round(progress * 100)}%</Text>
              <Text style={styles.hint}>Hold phones close  ·  Looping binary signal</Text>
              <TouchableOpacity style={styles.cancelButton} onPress={handleCancel} activeOpacity={0.7}>
                <Ionicons name="close-circle" size={22} color={Colors.error} />
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}

          {status === "DONE" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.success + '22' }]}>
                <Ionicons name="checkmark-circle" size={40} color={Colors.success} />
              </View>
              <Text style={[styles.statusText, { color: Colors.success }]}>Sent Successfully</Text>
              <Text style={styles.successDetail}>₹{amount} transmitted</Text>
              {change > 0 && (
                <Text style={styles.changeNote}>₹{change} change settled on sync</Text>
              )}
            </>
          )}

          {status === "ERROR" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.error + '22' }]}>
                <Ionicons name="close-circle" size={40} color={Colors.error} />
              </View>
              <Text style={[styles.statusText, { color: Colors.error }]}>Transmission Failed</Text>
              <Text style={styles.errorDetail}>{error}</Text>
            </>
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {status === "DONE" && (
            <PrimaryButton
              title="Back to Wallet"
              icon="home-outline"
              onPress={() => navigation.popToTop()}
              style={styles.button}
            />
          )}
          {status === "ERROR" && (
            <>
              <PrimaryButton
                title="Retry"
                icon="refresh"
                onPress={handleRetry}
                style={styles.button}
              />
              <PrimaryButton
                title="Cancel"
                icon="close"
                onPress={() => navigation.goBack()}
                variant="secondary"
                style={styles.button}
              />
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

/**
 * Converts an ArrayBuffer to a base64 string.
 */
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result += chars[(a >> 2) & 0x3f];
    result += chars[((a << 4) | (b >> 4)) & 0x3f];
    result += i + 1 < bytes.length ? chars[((b << 2) | (c >> 6)) & 0x3f] : "=";
    result += i + 2 < bytes.length ? chars[c & 0x3f] : "=";
  }
  return result;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  amount: {
    color: Colors.text,
    fontSize: 48,
    fontFamily: "Poppins_700Bold",
    marginBottom: 4,
  },
  receiverText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    marginBottom: 32,
  },
  statusSection: {
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  statusText: {
    color: Colors.text,
    fontSize: 20,
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 4,
  },
  statusSub: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
  },
  successDetail: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
  },
  changeNote: {
    color: Colors.warning,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginTop: 4,
  },
  errorDetail: {
    color: Colors.error,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  progressBar: {
    width: "80%",
    height: 6,
    backgroundColor: Colors.card,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 12,
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.primary,
    borderRadius: 3,
  },
  progressText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
  },
  hint: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    marginTop: 4,
  },
  cancelButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.error + '55',
    backgroundColor: Colors.error + '11',
    gap: 8,
  },
  cancelText: {
    color: Colors.error,
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  codeBox: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 40,
    alignItems: 'center',
    marginVertical: 12,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
  },
  codeLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginBottom: 6,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  codeValue: {
    color: Colors.primary,
    fontSize: 52,
    fontFamily: "Poppins_700Bold",
    letterSpacing: 10,
  },
  actions: {
    position: "absolute",
    bottom: 40,
    left: 24,
    right: 24,
    gap: 12,
  },
  button: {
    width: "100%",
  },
});

