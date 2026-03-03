/**
 * @file CRC-16/CCITT Checksum
 *
 * Computes a CRC-16 checksum (CCITT variant, polynomial 0x1021)
 * used to validate FSK audio transmission integrity.
 *
 * @param {Uint8Array|number[]} data - The byte array to checksum.
 * @returns {number} 16-bit CRC value (0–65535).
 */
export function crc16(data) {
  let crc = 0xffff;

  for (let i = 0; i < data.length; i++) {
    crc ^= data[i] << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc;
}

/**
 * Converts a CRC-16 value to a 2-byte Uint8Array (big-endian).
 *
 * @param {number} crcValue - The 16-bit CRC value.
 * @returns {Uint8Array} Two bytes representing the CRC.
 */
export function crc16ToBytes(crcValue) {
  return new Uint8Array([(crcValue >> 8) & 0xff, crcValue & 0xff]);
}

/**
 * Extracts a CRC-16 value from a 2-byte big-endian Uint8Array.
 *
 * @param {Uint8Array} bytes - Two bytes representing the CRC.
 * @returns {number} The 16-bit CRC value.
 */
export function bytesToCrc16(bytes) {
  return (bytes[0] << 8) | bytes[1];
}
