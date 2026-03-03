/**
 * @file Binary FSK Audio Encoder
 *
 * Encodes payment data (User ID + Amount) into a binary audio stream.
 * Only TWO frequencies are used:
 *   - 1200 Hz = bit 0
 *   - 1800 Hz = bit 1
 *
 * Packet format (48 bits):
 *   PREAMBLE (10101010) → userId (8 bits) → amount (16 bits) → checksum (8 bits) → POSTAMBLE (10101010)
 *
 * The packet is looped multiple times with silence gaps so the receiver
 * has several chances to catch and decode it.
 */

import { SOUND } from "../constants/config";

// ────────────────────────────────────────────────
//  Audio Generation Helpers
// ────────────────────────────────────────────────

/**
 * Generates a sine wave tone at the given frequency.
 * Includes 2ms fade-in/out to prevent speaker clicks.
 */
function generateTone(frequency, durationMs, sampleRate = SOUND.SAMPLE_RATE, amplitude = 0.9) {
  const numSamples = Math.floor((sampleRate * durationMs) / 1000);
  const samples = new Float32Array(numSamples);
  const w = (2 * Math.PI * frequency) / sampleRate;

  for (let i = 0; i < numSamples; i++) {
    samples[i] = amplitude * Math.sin(w * i);
  }

  // 2ms fade ramp to avoid clicks
  const ramp = Math.floor((sampleRate * 2) / 1000);
  for (let i = 0; i < ramp && i < numSamples; i++) {
    const f = i / ramp;
    samples[i] *= f;
    samples[numSamples - 1 - i] *= f;
  }
  return samples;
}

/** Generates silence (zeros) for the given duration. */
function generateSilence(durationMs, sampleRate = SOUND.SAMPLE_RATE) {
  return new Float32Array(Math.floor((sampleRate * durationMs) / 1000));
}

/** Concatenates multiple Float32Arrays. */
function concatFloat32Arrays(arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Float32Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

// ────────────────────────────────────────────────
//  Binary Helpers
// ────────────────────────────────────────────────

/** Convert a number to an array of bits (MSB first). */
function toBits(value, numBits) {
  const bits = [];
  for (let i = numBits - 1; i >= 0; i--) {
    bits.push((value >> i) & 1);
  }
  return bits;
}

/** Compute XOR checksum over bytes. */
function xorChecksum(bytes) {
  let xor = 0;
  for (const b of bytes) xor ^= b;
  return xor;
}

// ────────────────────────────────────────────────
//  Main Encoder
// ────────────────────────────────────────────────

/**
 * Encodes a payment into binary FSK audio.
 *
 * Packet bits:
 *   PREAMBLE(8) + userId(8) + amount(16) + checksum(8) + POSTAMBLE(8) = 48 bits
 *
 * The packet is repeated LOOP_COUNT times with LOOP_GAP ms silence between each.
 *
 * @param {number|string} userId  - Sender's user/wallet ID (only last digits used, 0-255).
 * @param {number} amount         - Payment amount in rupees (0-65535).
 * @param {Object} [options]      - { amplitude }
 * @returns {{ samples: Float32Array, estimatedDurationMs: number, packetBits: number[], loopCount: number }}
 */
export function encodePaymentToAudio(userId, amount, options = {}) {
  const amplitude = options.amplitude ?? 0.9;
  const sr = SOUND.SAMPLE_RATE;
  const bitMs = SOUND.BIT_DURATION;

  // Clamp userId to 0-255 and amount to 0-65535
  const uid = Math.min(255, Math.max(0, parseInt(String(userId).replace(/\D/g, '').slice(-3)) || 0));
  const amt = Math.min(65535, Math.max(0, Math.round(amount)));

  // Build packet bits
  const amtHi = (amt >> 8) & 0xFF;
  const amtLo = amt & 0xFF;
  const chk = xorChecksum([uid, amtHi, amtLo]);

  const packetBits = [
    ...SOUND.PREAMBLE,        // 8 bits: 10101010
    ...toBits(uid, 8),        // 8 bits: userId
    ...toBits(amt, 16),       // 16 bits: amount
    ...toBits(chk, 8),        // 8 bits: XOR checksum
    ...SOUND.POSTAMBLE,       // 8 bits: 10101010
  ];

  console.log(`[SWP-TX] Binary packet: uid=${uid} amt=${amt} chk=${chk}`);
  console.log(`[SWP-TX] Bits (${packetBits.length}): ${packetBits.join('')}`);

  // Generate audio for one packet (with guard silence to prevent edge clipping)
  const guardSilence = generateSilence(SOUND.GUARD_SILENCE || 50, sr);
  function generatePacket() {
    const segs = [guardSilence]; // silence before preamble
    for (const bit of packetBits) {
      const freq = bit === 1 ? SOUND.FREQ_ONE : SOUND.FREQ_ZERO;
      segs.push(generateTone(freq, bitMs, sr, amplitude));
    }
    segs.push(guardSilence); // silence after postamble
    return concatFloat32Arrays(segs);
  }

  // Loop the packet LOOP_COUNT times with silence gaps
  const loopCount = SOUND.LOOP_COUNT;
  const packetAudio = generatePacket();
  const gapAudio = generateSilence(SOUND.LOOP_GAP, sr);
  const allParts = [];

  for (let i = 0; i < loopCount; i++) {
    allParts.push(packetAudio);
    if (i < loopCount - 1) {
      allParts.push(gapAudio);
    }
  }

  const samples = concatFloat32Arrays(allParts);
  const packetMs = packetBits.length * bitMs;
  const estimatedDurationMs = loopCount * packetMs + (loopCount - 1) * SOUND.LOOP_GAP;

  console.log(`[SWP-TX] ${loopCount} loops × ${packetMs}ms + gaps = ${estimatedDurationMs}ms total`);

  return { samples, estimatedDurationMs, packetBits, loopCount };
}

/**
 * Converts Float32 PCM samples to a 16-bit PCM WAV file buffer.
 * This WAV can be written to disk and played by expo-av.
 *
 * @param {Float32Array} samples - PCM audio samples (-1.0 to 1.0).
 * @param {number} sampleRate - Sample rate (default: 44100).
 * @returns {ArrayBuffer} WAV file as an ArrayBuffer.
 */
export function samplesToWav(samples, sampleRate = SOUND.SAMPLE_RATE) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = samples.length * (bitsPerSample / 8);
  const headerSize = 44;
  const fileSize = headerSize + dataSize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, "RIFF");
  view.setUint32(4, fileSize - 8, true);
  writeString(view, 8, "WAVE");

  // fmt  sub-chunk
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // Sub-chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  // Write PCM samples (float32 → int16)
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    let sample = Math.max(-1, Math.min(1, samples[i]));
    const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Writes an ASCII string into a DataView at the specified offset.
 *
 * @param {DataView} view - The DataView to write to.
 * @param {number} offset - Byte offset.
 * @param {string} str - ASCII string to write.
 */
function writeString(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}


