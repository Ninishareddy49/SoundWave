/**
 * @file Receive Screen
 *
 * Listens for binary FSK audio payments via microphone:
 *   - Streams raw PCM audio via react-native-live-audio-stream (Android AudioRecord)
 *   - Decodes binary FSK using Goertzel at 2 frequencies (600Hz=0, 1800Hz=1)
 *   - Packet: PREAMBLE(10101010) → userId(8b) → amount(16b) → checksum(8b) → POSTAMBLE(10101010)
 *   - Auto-stops microphone on successful decode and shows transaction details
 *   - Sender loops the packet; receiver catches any iteration
 */

import React, { useState, useRef, useCallback } from "react";
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from "react-native";
import LiveAudioStream from "react-native-live-audio-stream";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";
import WaveAnimation from "../components/WaveAnimation";
import SoundMeter from "../components/SoundMeter";
import ValidationStep from "../components/ValidationStep";
import RiskBadge from "../components/RiskBadge";
import PrimaryButton from "../components/PrimaryButton";
import useWalletStore from "../store/useWalletStore";
import useTransactionStore from "../store/useTransactionStore";
import useAudioPermissions from "../hooks/useAudioPermissions";
import { decodeAudioToTokens, getSnrQuality } from "../services/audioDecoder";
import { validateToken, getCurrentOwner } from "../services/tokenService";
import { assessPaymentRisk } from "../services/riskEngine";
import {
  insertToken,
  addReceivedToken,
  isTokenSeen,
  isTokenSpent,
} from "../services/storageService";

/**
 * Receive payment screen — listens for binary FSK, auto-stops on decode.
 */
export default function ReceiveScreen({ navigation }) {
  const [status, setStatus] = useState("IDLE"); // IDLE | LISTENING | DECODED | VALIDATING | DONE | ERROR
  const [chunksReceived, setChunksReceived] = useState(0);
  const [validationSteps, setValidationSteps] = useState([]);
  const [receivedAmount, setReceivedAmount] = useState(0);
  const [riskLevel, setRiskLevel] = useState(null);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [snrQuality, setSnrQuality] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Streaming decode state
  const listeningRef = useRef(false);       // true while chunk loop is running
  const samplesRef = useRef([]);             // accumulated Float32Array pieces
  const startTimeRef = useRef(null);        // real wall-clock start time
  const timerRef = useRef(null);            // interval id for elapsed display

  const { hasPermission, requestPermission } = useAudioPermissions();
  const { user, refreshBalances } = useWalletStore();
  const { recordReceive } = useTransactionStore();

  // PCM streaming config — react-native-live-audio-stream uses Android's
  // AudioRecord class which provides raw 16-bit PCM samples directly.
  // Both FSK frequencies (600 Hz and 1800 Hz) are well below 4000 Hz Nyquist.
  const STREAM_RATE = 8000;
  const PCM_BUFFER_SIZE = 4096; // samples per callback (~512ms at 8kHz)
  const DECODE_INTERVAL_MS = 1500; // try decoding every 1.5s

  /**
   * Starts real-time PCM streaming decode:
   * Streams raw PCM from the microphone via react-native-live-audio-stream,
   * accumulates samples, and runs the binary FSK decoder periodically.
   * AUTO-STOPS microphone on successful decode.
   */
  const startListening = useCallback(async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        setStatus("ERROR");
        setError("Microphone permission denied. Go to Settings > Apps > SoundWave Pay > Permissions and enable Microphone.");
        return;
      }
    }

    setStatus("LISTENING");
    setValidationSteps([]);
    setChunksReceived(0);
    setElapsedSec(0);
    setError(null);
    listeningRef.current = true;
    samplesRef.current = [];
    startTimeRef.current = Date.now();

    // Update elapsed seconds every 1s for display
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);

    try {
      // Initialize the live audio stream with raw PCM settings
      LiveAudioStream.init({
        sampleRate: STREAM_RATE,
        channels: 1,
        bitsPerSample: 16,
        audioSource: 6, // VOICE_RECOGNITION — good for frequency analysis
        bufferSize: PCM_BUFFER_SIZE,
      });

      // Listen for PCM data chunks
      LiveAudioStream.on('data', (base64Data) => {
        if (!listeningRef.current) return;
        try {
          const pcmSamples = base64PcmToFloat32(base64Data);
          if (pcmSamples.length > 0) {
            samplesRef.current.push(pcmSamples);
            setChunksReceived((n) => n + 1);
          }
        } catch (err) {
          console.warn('[SWP] PCM chunk error:', err.message);
        }
      });

      // Start streaming from microphone
      LiveAudioStream.start();
      console.log('[SWP] Live PCM stream started at', STREAM_RATE, 'Hz');

      // Periodic decoder loop
      const decodeLoop = async () => {
        while (listeningRef.current) {
          await new Promise((r) => setTimeout(r, DECODE_INTERVAL_MS));
          if (!listeningRef.current) break;
          if (samplesRef.current.length < 1) continue;

          const combined = concatFloat32Arrays(samplesRef.current);
          const totalSec = (combined.length / STREAM_RATE).toFixed(1);
          console.log(`[SWP] Decode attempt: ${combined.length} samples (${totalSec}s)`);

          const result = decodeAudioToTokens(combined, STREAM_RATE);
          console.log(`[SWP] Decode result: success=${result.success} error=${result.error}`);

          if (result.success) {
            // ──── AUTO-STOP: Microphone off, decode done! ────
            listeningRef.current = false;
            LiveAudioStream.stop();
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
            console.log(`[SWP] ✓ Binary decode SUCCESS! userId=${result.userId} amount=₹${result.amount} — mic stopped`);
            setSnrQuality(getSnrQuality(result.confidence));
            await validateAndSaveTokens(result.tokens);
            return;
          }

          // Hard timeout: 30 seconds of audio
          if (combined.length > STREAM_RATE * 30) {
            listeningRef.current = false;
            LiveAudioStream.stop();
            if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
            setStatus("ERROR");
            setError(result.error || "No valid binary signal in 30s. Hold phones closer and retry.");
            return;
          }
        }
      };

      await decodeLoop();

    } catch (err) {
      console.error('[SWP] Audio stream error:', err);
      setStatus("ERROR");
      setError("Audio setup failed: " + err.message);
      listeningRef.current = false;
    }
  }, [hasPermission]);

  /**
   * Validates each received token and saves valid ones.
   */
  const validateAndSaveTokens = async (tokens) => {
    // ── Demo payload fast-path ─────────────────────────────────────────────
    // Mini payloads skip full token validation — just record the payment.
    if (tokens.length > 0 && tokens[0]._isDemoPayload) {
      const totalAmount = tokens.reduce((s, t) => s + (t.denomination || 0), 0);
      const senderShortId = tokens[0].sender_id || 'unknown';
      setValidationSteps([{
        name: `₹${totalAmount} received`,
        passed: true,
        detail: `From sender ${senderShortId} · Tap Sync to confirm`,
      }]);
      try {
        await insertToken(tokens[0], 'AVAILABLE', 'RECEIVED');
        await addReceivedToken(tokens[0].token_id, senderShortId);
      } catch (_) {}
      await recordReceive({
        counterparty: senderShortId,
        amount: totalAmount,
        tokenIds: [tokens[0].token_id],
        riskLevel: 'LOW',
      });
      await refreshBalances();
      setReceivedAmount(totalAmount);
      setStatus('DONE');
      return;
    }

    setStatus("VALIDATING");
    const steps = [];
    let totalAmount = 0;
    const validTokens = [];
    const tokenIds = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      // Add step header
      steps.push({
        name: `Token ${i + 1}: ₹${token.denomination}`,
        passed: null,
        detail: `Validating token ${token.token_id.substring(0, 8)}...`,
      });
      setValidationSteps([...steps]);

      const result = await validateToken(token, {
        isTokenSpent,
        isTokenSeen,
      });

      // Add each validation step
      for (const step of result.steps) {
        steps.push(step);
        setValidationSteps([...steps]);
        // Small delay for visual effect
        await new Promise((r) => setTimeout(r, 150));
      }

      if (result.valid) {
        validTokens.push(token);
        totalAmount += token.denomination;
        tokenIds.push(token.token_id);

        // Save to DB
        await insertToken(token, "UNCONFIRMED", "RECEIVED");
        const sender = getCurrentOwner(token);
        await addReceivedToken(token.token_id, sender || "unknown");

        steps.push({
          name: `Token ${i + 1} accepted`,
          passed: true,
          detail: `₹${token.denomination} added to wallet (unconfirmed)`,
        });
      } else {
        steps.push({
          name: `Token ${i + 1} REJECTED`,
          passed: false,
          detail: result.errors.join(", "),
        });
      }
      setValidationSteps([...steps]);
    }

    // Risk assessment
    const risk = assessPaymentRisk(validTokens);
    setRiskLevel(risk.level);

    // Record transaction
    if (validTokens.length > 0) {
      const sender = getCurrentOwner(validTokens[0]);
      await recordReceive({
        counterparty: sender || "unknown",
        amount: totalAmount,
        tokenIds,
        riskLevel: risk.level,
      });
      await refreshBalances();
    }

    setReceivedAmount(totalAmount);
    setStatus("DONE");
  };

  /**
   * Manually stops the PCM stream. The decode loop will exit and
   * attempt a final decode on everything received so far.
   */
  const handleStopListening = () => {
    listeningRef.current = false;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    try { LiveAudioStream.stop(); } catch (_) {}

    // Final decode attempt on accumulated samples
    if (samplesRef.current.length >= 1) {
      setStatus("DECODED");
      const combined = concatFloat32Arrays(samplesRef.current);
      const result = decodeAudioToTokens(combined, STREAM_RATE);
      if (result.success) {
        setSnrQuality(getSnrQuality(result.confidence));
        validateAndSaveTokens(result.tokens);
      } else {
        setStatus("ERROR");
        setError(result.error || "Binary decoding failed. Hold phones closer and retry.");
      }
    } else {
      setStatus("IDLE");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Receive Payment</Text>

        {/* Status Display */}
        <View style={styles.statusSection}>
          {status === "IDLE" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.secondary + '1A' }]}>
                <Ionicons name="mic" size={36} color={Colors.secondary} />
              </View>
              <Text style={styles.idleTitle}>Ready to Receive</Text>
              <Text style={styles.idleText}>Tap below, then hold sender's phone close.{'\n'}Binary signal auto-decodes.</Text>
              <PrimaryButton
                title="Start Listening"
                icon="mic"
                onPress={startListening}
                style={styles.button}
              />
            </>
          )}

          {status === "LISTENING" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.secondary + '22' }]}>
                <Ionicons name="radio" size={36} color={Colors.secondary} />
              </View>
              <Text style={styles.listeningText}>Listening for binary signal...</Text>
              <WaveAnimation active={true} color={Colors.secondary} height={56} />
              <SoundMeter active={true} level={0.4} height={44} />
              <Text style={styles.hint}>Hold phones close  ·  auto-stops on decode</Text>
              {elapsedSec > 0 && (
                <View style={styles.timerRow}>
                  <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.chunkCounter}>
                    {elapsedSec}s elapsed
                  </Text>
                </View>
              )}
              <PrimaryButton
                title="Stop"
                icon="stop-circle-outline"
                onPress={handleStopListening}
                variant="secondary"
                style={styles.button}
              />
            </>
          )}

          {status === "DECODED" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.primaryDark + '44' }]}>
                <Ionicons name="scan" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.statusText}>Binary decoded! Validating...</Text>
            </>
          )}

          {status === "VALIDATING" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.primaryDark + '44' }]}>
                <Ionicons name="shield-checkmark-outline" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.statusText}>Validating...</Text>
            </>
          )}

          {status === "DONE" && (
            <View style={styles.resultCard}>
              <View style={[styles.iconCircle, { backgroundColor: Colors.success + '22', marginBottom: 8 }]}>
                <Ionicons name="checkmark-circle" size={44} color={Colors.success} />
              </View>
              <Text style={styles.receivedAmount}>₹{receivedAmount}</Text>
              <Text style={styles.receivedLabel}>Received</Text>
              <Text style={styles.receivedNote}>Decoded from binary · Sync to confirm</Text>
              {riskLevel && <RiskBadge level={riskLevel} />}
              {snrQuality && (
                <View style={styles.snrRow}>
                  <Ionicons name="wifi" size={13} color={snrQuality.color} />
                  <Text style={[styles.snrText, { color: snrQuality.color }]}>
                    {snrQuality.label}
                  </Text>
                </View>
              )}
            </View>
          )}

          {status === "ERROR" && (
            <>
              <View style={[styles.iconCircle, { backgroundColor: Colors.error + '22' }]}>
                <Ionicons name="close-circle" size={40} color={Colors.error} />
              </View>
              <Text style={[styles.statusText, { color: Colors.error }]}>Could Not Decode</Text>
              <Text style={styles.errorText}>{error}</Text>
            </>
          )}
        </View>

        {/* Validation Steps */}
        {validationSteps.length > 0 && (
          <View style={styles.validationSection}>
            <Text style={styles.validationTitle}>Validation Log</Text>
            {validationSteps.map((step, i) => (
              <ValidationStep
                key={i}
                name={step.name}
                passed={step.passed}
                detail={step.detail}
              />
            ))}
          </View>
        )}

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          {(status === "DONE" || status === "ERROR") && (
            <>
              <PrimaryButton
                title={status === "DONE" ? "Done" : "Retry"}
                onPress={() => {
                  if (status === "DONE") {
                    navigation.goBack();
                  } else {
                    setStatus("IDLE");
                    setRetryCount(0);
                    setValidationSteps([]);
                  }
                }}
                style={styles.button}
              />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Concatenates multiple Float32Arrays into one.
 */
function concatFloat32Arrays(arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

/**
 * Converts a base64-encoded raw 16-bit LE PCM buffer to Float32Array.
 * Used for react-native-live-audio-stream data events which provide
 * raw PCM bytes directly (no WAV/3GP container).
 */
function base64PcmToFloat32(base64) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;

  let strLen = base64.length;
  while (strLen > 0 && base64[strLen - 1] === "=") strLen--;
  const outputLen = (strLen * 3) >> 2;
  const bytes = new Uint8Array(outputLen);
  let p = 0;
  for (let i = 0; i < strLen; i += 4) {
    const a = lookup[base64.charCodeAt(i)];
    const b = i + 1 < strLen ? lookup[base64.charCodeAt(i + 1)] : 0;
    const c = i + 2 < strLen ? lookup[base64.charCodeAt(i + 2)] : 0;
    const d = i + 3 < strLen ? lookup[base64.charCodeAt(i + 3)] : 0;
    bytes[p++] = (a << 2) | (b >> 4);
    if (p < outputLen) bytes[p++] = ((b << 4) | (c >> 2)) & 0xff;
    if (p < outputLen) bytes[p++] = ((c << 6) | d) & 0xff;
  }

  // Raw 16-bit signed LE PCM — no headers to skip
  const sampleCount = Math.floor(bytes.length / 2);
  const samples = new Float32Array(sampleCount);
  const dataView = new DataView(bytes.buffer, bytes.byteOffset);

  for (let i = 0; i < sampleCount; i++) {
    const int16 = dataView.getInt16(i * 2, true); // little-endian
    samples[i] = int16 / 32768;
  }

  return samples;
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
    marginBottom: 20,
  },
  statusSection: {
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 12,
    minHeight: 200,
    justifyContent: "center",
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  idleTitle: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
  },
  idleText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 16,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  listeningText: {
    color: Colors.secondary,
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
  },
  statusText: {
    color: Colors.text,
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
  },
  hint: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
    marginTop: 8,
  },
  chunkCounter: {
    color: Colors.secondary,
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    textAlign: "center",
    marginTop: 6,
  },
  resultCard: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    width: "100%",
    gap: 8,
  },
  snrRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  receivedAmount: {
    color: Colors.success,
    fontSize: 42,
    fontFamily: "Poppins_700Bold",
  },
  receivedLabel: {
    color: Colors.text,
    fontSize: 16,
    fontFamily: "Poppins_500Medium",
  },
  receivedNote: {
    color: Colors.textMuted,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  snrText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    textAlign: "center",
  },
  validationSection: {
    marginTop: 20,
    paddingHorizontal: 16,
    backgroundColor: Colors.card,
    borderRadius: 16,
    marginHorizontal: 16,
    paddingVertical: 12,
  },
  validationTitle: {
    color: Colors.textMuted,
    fontSize: 13,
    fontFamily: "Poppins_500Medium",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  bottomActions: {
    paddingHorizontal: 24,
    marginTop: 20,
    gap: 12,
  },
  button: {
    width: "100%",
  },
});
