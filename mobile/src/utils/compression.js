/**
 * @file Gzip Compression Utilities
 *
 * Wraps the pako library to provide gzip/gunzip for FSK payload compression.
 * Compressing the JSON payload before audio transmission reduces transfer time.
 */

import pako from "pako";

/**
 * Compresses a string using gzip.
 *
 * @param {string} input - The string to compress.
 * @returns {Uint8Array} Gzip-compressed bytes.
 */
export function gzipCompress(input) {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  return pako.gzip(data);
}

/**
 * Decompresses gzip-compressed bytes back to a string.
 *
 * @param {Uint8Array} compressed - Gzip-compressed bytes.
 * @returns {string} The original decompressed string.
 */
export function gzipDecompress(compressed) {
  const decompressed = pako.ungzip(compressed);
  const decoder = new TextDecoder();
  return decoder.decode(decompressed);
}

/**
 * Compresses a string and returns the result as a base64 string.
 *
 * @param {string} input - The string to compress.
 * @returns {string} Base64-encoded gzip data.
 */
export function compressToBase64(input) {
  const compressed = gzipCompress(input);
  return uint8ArrayToBase64(compressed);
}

/**
 * Decompresses a base64-encoded gzip string.
 *
 * @param {string} base64Str - Base64-encoded gzip data.
 * @returns {string} The original decompressed string.
 */
export function decompressFromBase64(base64Str) {
  const bytes = base64ToUint8Array(base64Str);
  return gzipDecompress(bytes);
}

/**
 * Converts a Uint8Array to a base64 string without using btoa
 * (which can be unavailable in some React Native environments).
 *
 * @param {Uint8Array} bytes - The bytes to encode.
 * @returns {string} Base64-encoded string.
 */
export function uint8ArrayToBase64(bytes) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const a = bytes[i];
    const b = i + 1 < len ? bytes[i + 1] : 0;
    const c = i + 2 < len ? bytes[i + 2] : 0;

    result += chars[(a >> 2) & 0x3f];
    result += chars[((a << 4) | (b >> 4)) & 0x3f];
    result += i + 1 < len ? chars[((b << 2) | (c >> 6)) & 0x3f] : "=";
    result += i + 2 < len ? chars[c & 0x3f] : "=";
  }

  return result;
}

/**
 * Converts a base64 string to a Uint8Array without using atob.
 *
 * @param {string} base64 - The base64-encoded string to decode.
 * @returns {Uint8Array} Decoded bytes.
 */
export function base64ToUint8Array(base64) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }

  // Remove padding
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

  return bytes;
}
