/**
 * @file Binary FSK Audio Decoder
 *
 * Decodes binary FSK audio captured from the microphone back into
 * payment data (userId + amount).
 *
 * Only two frequencies: 1200 Hz (bit 0) and 1800 Hz (bit 1).
 *
 * Pipeline:
 *   mic recording (PCM @ 8000 Hz) → sliding window Goertzel at 2 freqs →
 *   demodulate to bit stream → find PREAMBLE(10101010) →
 *   read 32 data bits → verify POSTAMBLE(10101010) + XOR checksum →
 *   return { userId, amount }
 */

import { SOUND } from "../constants/config";

// ────────────────────────────────────────────────
//  Goertzel Algorithm
// ────────────────────────────────────────────────

/** Computes energy at a specific frequency using Goertzel — O(N), exact. */
function goertzelPower(samples, sampleRate, targetFreq) {
  const N = samples.length;
  const k = (N * targetFreq) / sampleRate;
  const w = (2 * Math.PI * k) / N;
  const coeff = 2 * Math.cos(w);
  let s1 = 0, s2 = 0;

  for (let i = 0; i < N; i++) {
    const s0 = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

/** RMS amplitude in dB. */
function computeAmplitudeDb(samples) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms > 0 ? 20 * Math.log10(rms) : -100;
}

// ────────────────────────────────────────────────
//  Binary Helpers
// ────────────────────────────────────────────────

/** Convert array of bits (MSB first) to integer. */
function bitsToInt(bits) {
  let val = 0;
  for (const b of bits) val = (val << 1) | b;
  return val;
}

/** XOR checksum over bytes. */
function xorChecksum(bytes) {
  let xor = 0;
  for (const b of bytes) xor ^= b;
  return xor;
}

/** Check if two bit arrays match. */
function bitsMatch(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// ────────────────────────────────────────────────
//  Main Decoder
// ────────────────────────────────────────────────

/**
 * @typedef {Object} DecodeResult
 * @property {boolean} success
 * @property {string|null} userId
 * @property {number|null} amount
 * @property {string|null} error
 * @property {number} bitsDecoded
 * @property {number} confidence
 * @property {Object[]|null} tokens
 */

/**
 * Decodes binary FSK audio back into userId + amount.
 *
 * Algorithm:
 *   1. Slide a window of BIT_DURATION samples across the audio.
 *   2. For each window, compute Goertzel power at FREQ_ZERO (800Hz) and
 *      FREQ_ONE (1400Hz). The one with higher power determines the bit (0 or 1).
 *   3. De-duplicate consecutive identical bits (each bit lasts ~100ms but
 *      we overlap windows for robustness).
 *   4. Scan for PREAMBLE pattern (10101010).
 *   5. Read the next 32 data bits.
 *   6. Verify the following 8 bits match POSTAMBLE (10101010).
 *   7. Verify the XOR checksum.
 *   8. If valid → return decoded userId and amount.
 *
 * @param {Float32Array} audioSamples - Raw PCM from mic.
 * @param {number} [sampleRate=8000]
 * @returns {DecodeResult}
 */
export function decodeAudioToTokens(audioSamples, sampleRate = 8000) {
  const bitSamples = Math.floor((sampleRate * SOUND.BIT_DURATION) / 1000);
  // Use 1/4 of bit duration as hop for finer timing resolution
  const hopSamples = Math.max(Math.floor(bitSamples / 4), 1);

  // Step 1: Classify each window as bit 0 or 1 (or silence)
  const rawBits = [];

  for (let pos = 0; pos + bitSamples <= audioSamples.length; pos += hopSamples) {
    const win = audioSamples.slice(pos, pos + bitSamples);
    const ampDb = computeAmplitudeDb(win);

    if (ampDb < SOUND.AMPLITUDE_THRESHOLD) {
      rawBits.push({ bit: -1, conf: 0 }); // silence
      continue;
    }

    const p0 = goertzelPower(win, sampleRate, SOUND.FREQ_ZERO);
    const p1 = goertzelPower(win, sampleRate, SOUND.FREQ_ONE);
    const total = p0 + p1 + 1e-20;
    const bit = p1 > p0 ? 1 : 0;
    const conf = Math.max(p0, p1) / total; // 0.5 = no distinction, 1.0 = perfect

    rawBits.push({ bit, conf });
  }

  // Step 2: Build runs of consecutive same-bit windows.
  const expectedWindowsPerBit = bitSamples / hopSamples; // e.g. 1200/300 = 4.0
  const minRunWindows = Math.max(1, Math.floor(expectedWindowsPerBit * 0.4)); // glitch threshold

  // 2a: Collect raw runs (bit value + window count)
  const rawRuns = []; // { bit, len, confSum }
  let runBit = -2, runLen = 0, runConfSum = 0;

  function pushRun() {
    if (runBit >= 0 && runLen > 0) rawRuns.push({ bit: runBit, len: runLen, confSum: runConfSum });
  }

  for (const { bit, conf } of rawBits) {
    if (bit === -1) {
      pushRun();
      // Silence marker — insert a gap so consecutive packets don't merge
      if (rawRuns.length > 0 && rawRuns[rawRuns.length - 1].bit !== -1) {
        rawRuns.push({ bit: -1, len: 1, confSum: 0 });
      }
      runBit = -1; runLen = 0; runConfSum = 0;
      continue;
    }
    if (bit !== runBit) {
      pushRun();
      runBit = bit; runLen = 1; runConfSum = conf;
    } else {
      runLen++;
      runConfSum += conf;
    }
  }
  pushRun();

  // 2b: De-glitch — merge very short runs (< minRunWindows) into neighbours.
  //     A 1-window blip of the other frequency is almost certainly noise.
  for (let i = 1; i < rawRuns.length - 1; i++) {
    const r = rawRuns[i];
    if (r.bit < 0) continue; // silence gap — keep
    if (r.len < minRunWindows) {
      const prev = rawRuns[i - 1];
      const next = rawRuns[i + 1];
      // If both neighbours are the same bit, absorb this glitch
      if (prev.bit >= 0 && next.bit >= 0 && prev.bit === next.bit) {
        prev.len += r.len + next.len;
        prev.confSum += r.confSum + next.confSum;
        rawRuns.splice(i, 2); // remove glitch + next (merged into prev)
        i--; // re-examine
      }
    }
  }

  // 2c: Convert runs → bit stream using timing
  const bits = [];
  const confidences = [];

  for (const r of rawRuns) {
    if (r.bit < 0) continue; // skip silence gaps
    const numBits = Math.max(1, Math.round(r.len / expectedWindowsPerBit));
    const avgConf = r.confSum / r.len;
    for (let b = 0; b < numBits; b++) {
      bits.push(r.bit);
      confidences.push(avgConf);
    }
  }

  console.log(`[SWP-DEC] Windows=${rawBits.length} expectedPerBit=${expectedWindowsPerBit.toFixed(1)} → ${bits.length} bits: ${bits.join('')}`);

  // Need at least 32 data bits (userId + amount + checksum) to attempt decode
  if (bits.length < 32) {
    return {
      success: false, userId: null, amount: null, tokens: null,
      error: `Only ${bits.length}/32+ bits detected. Move phones closer.`,
      bitsDecoded: bits.length, confidence: 0,
    };
  }

  // ── Helper: try to parse a packet starting with data at position dataStart ──
  const dataLen = SOUND.DATA_BITS; // 32
  const preamble = SOUND.PREAMBLE;
  const postamble = SOUND.POSTAMBLE;
  const preambleLen = preamble.length; // 8
  const postambleLen = postamble.length; // 8

  function tryDecode(dataStart, tag) {
    if (dataStart < 0 || dataStart + dataLen > bits.length) return null;

    const dataBits = bits.slice(dataStart, dataStart + dataLen);
    const userIdVal  = bitsToInt(dataBits.slice(0, 8));
    const amountVal  = bitsToInt(dataBits.slice(8, 24));
    const receivedChk = bitsToInt(dataBits.slice(24, 32));

    const amtHi = (amountVal >> 8) & 0xFF;
    const amtLo = amountVal & 0xFF;
    const expectedChk = xorChecksum([userIdVal, amtHi, amtLo]);

    if (receivedChk !== expectedChk) return null;

    // Sanity: amount must be 1–65535
    if (amountVal === 0) return null;

    // Optional postamble verification — if bits exist after data, check them
    let postambleScore = 0;
    const postStart = dataStart + dataLen;
    if (postStart + postambleLen <= bits.length) {
      for (let j = 0; j < postambleLen; j++) {
        if (bits[postStart + j] === postamble[j]) postambleScore++;
      }
    } else {
      postambleScore = -1; // not enough bits to check — not penalised
    }

    console.log(`[SWP-DEC] ✓ ${tag} at dataStart=${dataStart}: User=${userIdVal} Amount=₹${amountVal} Chk=${receivedChk} post=${postambleScore}`);
    return { userId: userIdVal, amount: amountVal, postambleScore };
  }

  // ── Strategy: Fuzzy preamble matching (need ≥5/8 match) + checksum + optional postamble ──
  //    Also try INVERTED preamble in case the bit mapping is swapped on some devices.
  //    Collect ALL valid candidates, then pick best by score or majority vote.
  const candidates = []; // { userId, amount, preambleScore, postambleScore, offset }
  const invertedPreamble = preamble.map(b => b ^ 1); // [0,1,0,1,0,1,0,1]

  for (let i = 0; i <= bits.length - preambleLen - dataLen; i++) {
    // Try normal preamble
    let matchCount = 0;
    for (let j = 0; j < preambleLen; j++) {
      if (bits[i + j] === preamble[j]) matchCount++;
    }

    // Also try inverted preamble
    let invertedMatchCount = 0;
    for (let j = 0; j < preambleLen; j++) {
      if (bits[i + j] === invertedPreamble[j]) invertedMatchCount++;
    }

    const bestPreambleMatch = Math.max(matchCount, invertedMatchCount);
    if (bestPreambleMatch < 5) continue; // need at least 5/8 matching

    const tag = invertedMatchCount > matchCount
      ? `InvPre(${invertedMatchCount}/8)`
      : `Fuzzy(${matchCount}/8)`;

    const result = tryDecode(i + preambleLen, tag);
    if (result) {
      candidates.push({
        userId: result.userId,
        amount: result.amount,
        preambleScore: bestPreambleMatch,
        postambleScore: result.postambleScore,
        offset: i,
      });
    }
  }

  // ── Also try raw checksum scan at every position (no preamble required) as fallback ──
  //    Only if no preamble-based candidates found. Limited to avoid false positives.
  if (candidates.length === 0 && bits.length >= 40) {
    for (let i = 0; i <= bits.length - dataLen; i++) {
      const result = tryDecode(i, `RawScan`);
      if (result) {
        // Require postamble evidence to avoid random collisions
        if (result.postambleScore >= 5) {
          candidates.push({
            userId: result.userId,
            amount: result.amount,
            preambleScore: 0,
            postambleScore: result.postambleScore,
            offset: i,
          });
        }
      }
    }
    if (candidates.length > 0) {
      console.log(`[SWP-DEC] Preamble scan failed, but raw checksum+postamble scan found ${candidates.length} candidates`);
    }
  }

  // ── Pick winner: majority vote on (userId, amount), break ties by quality score ──
  let bestMatch = null;

  if (candidates.length > 0) {
    // Group candidates by (userId, amount)
    const groups = {};
    for (const c of candidates) {
      const key = `${c.userId}:${c.amount}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(c);
    }

    // Pick group with most votes; tie-break by sum of preamble+postamble scores
    let bestKey = null;
    let bestVotes = 0;
    let bestScore = 0;
    for (const [key, members] of Object.entries(groups)) {
      const votes = members.length;
      const score = members.reduce(
        (s, m) => s + m.preambleScore + Math.max(0, m.postambleScore),
        0
      );
      if (votes > bestVotes || (votes === bestVotes && score > bestScore)) {
        bestKey = key;
        bestVotes = votes;
        bestScore = score;
      }
    }

    const winner = groups[bestKey][0];
    bestMatch = {
      userId: winner.userId,
      amount: winner.amount,
      matchCount: winner.preambleScore,
      offset: winner.offset,
      votes: bestVotes,
    };
    console.log(`[SWP-DEC] Winner: User=${winner.userId} Amount=₹${winner.amount} votes=${bestVotes}/${candidates.length}`);
  }

  if (bestMatch) {
    const avgConf = confidences.length > 0
      ? confidences.reduce((a, b) => a + b, 0) / confidences.length
      : 0;

    console.log(`[SWP-DEC] ✓ Decoded: User=${bestMatch.userId} Amount=₹${bestMatch.amount} votes=${bestMatch.votes} Conf=${avgConf.toFixed(2)}`);

    return {
      success: true,
      userId: String(bestMatch.userId),
      amount: bestMatch.amount,
      error: null,
      bitsDecoded: bits.length,
      confidence: avgConf,
      tokens: [{
        denomination: bestMatch.amount,
        token_id: `bin-${bestMatch.userId}-${bestMatch.amount}-${Date.now()}`,
        sender_id: String(bestMatch.userId),
        issued_at: Math.floor(Date.now() / 1000),
        expires_at: Math.floor(Date.now() / 1000) + 86400,
        issuer_sig: '',
        custody_chain: [],
        _isDemoPayload: true,
      }],
    };
  }

  // No valid packet found
  console.log(`[SWP-DEC] No valid packet in ${bits.length} bits (${candidates.length} checksum-only candidates rejected by preamble filtering)`);
  return {
    success: false, userId: null, amount: null, tokens: null,
    error: bits.length < 40
      ? `Only ${bits.length}/48 bits detected. Move phones closer.`
      : `Preamble not matched in ${bits.length} bits. Move closer or retry.`,
    bitsDecoded: bits.length, confidence: 0,
  };
}

/**
 * Signal quality indicator for UI.
 */
export function getSnrQuality(confidence) {
  if (confidence >= 0.9) return { label: "Excellent", color: "#00D4AA" };
  if (confidence >= 0.75) return { label: "Good", color: "#00D4AA" };
  if (confidence >= 0.6) return { label: "Fair", color: "#FFB547" };
  return { label: "Poor — Move closer", color: "#FF4B6E" };
}

/**
 * Live audio analysis for the sound meter UI.
 */
export function analyzeLiveAudio(samples, sampleRate = 8000) {
  const amplitudeDb = computeAmplitudeDb(samples);
  if (amplitudeDb < SOUND.AMPLITUDE_THRESHOLD) {
    return { amplitudeDb, dominantFreq: 0, isFskSignal: false };
  }
  const testSamples = samples.length >= 400 ? samples.slice(0, 400) : samples;
  const p0 = goertzelPower(testSamples, sampleRate, SOUND.FREQ_ZERO);
  const p1 = goertzelPower(testSamples, sampleRate, SOUND.FREQ_ONE);
  const dominantFreq = p1 > p0 ? SOUND.FREQ_ONE : SOUND.FREQ_ZERO;
  const isFskSignal = Math.max(p0, p1) / (p0 + p1 + 1e-20) > 0.6;
  return { amplitudeDb, dominantFreq, isFskSignal };
}
