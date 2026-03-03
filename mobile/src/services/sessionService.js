/**
 * @file Session Service
 *
 * Handles the WiFi-rendezvous session for SoundWave Pay:
 *   - Generates 4-digit session codes
 *   - Gets the device's local WiFi IP (to encode last octet in audio)
 *   - TCP-connects to sender's local server to claim a session
 *
 * No internet required — both devices must be on the same WiFi network.
 */

import NetInfo from '@react-native-community/netinfo';
import TcpSocket from 'react-native-tcp-socket';

const SERVER_PORT = 19876;

// ────────────────────────────────────────────────
//  Code Generation
// ────────────────────────────────────────────────

/**
 * Generates a random 4-digit session code (1000–9999).
 * @returns {string} e.g. "4823"
 */
export function generateSessionCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

// ────────────────────────────────────────────────
//  Network Info
// ────────────────────────────────────────────────

/**
 * Fetches the current device's WiFi IP address and breaks it down.
 *
 * @returns {Promise<{ fullIp: string, lastOctet: number, subnetPrefix: string }>}
 * @throws If the device is not connected to WiFi.
 */
export async function getLocalIpInfo() {
  const state = await NetInfo.fetch();
  const ip = state?.details?.ipAddress;

  if (!ip || !ip.includes('.')) {
    throw new Error(
      'Not connected to WiFi. Both phones must be on the same WiFi network to use Local Transfer.'
    );
  }

  const parts = ip.split('.');
  return {
    fullIp: ip,
    lastOctet: parseInt(parts[3], 10),
    subnetPrefix: parts.slice(0, 3).join('.'), // e.g. "192.168.1"
  };
}

/**
 * Reconstructs the sender's full IP from the receiver's subnet + sender's last octet.
 *
 * @param {string} receiverSubnetPrefix - e.g. "192.168.1"
 * @param {number} senderLastOctet - e.g. 147
 * @returns {string} e.g. "192.168.1.147"
 */
export function reconstructSenderIp(receiverSubnetPrefix, senderLastOctet) {
  return `${receiverSubnetPrefix}.${senderLastOctet}`;
}

// ────────────────────────────────────────────────
//  Session Claiming (Receiver Side)
// ────────────────────────────────────────────────

/**
 * Connects to the sender's local TCP server and claims a session code.
 * Returns the token payload on success.
 *
 * @param {string} senderIp - Full IP of sender device (e.g. "192.168.1.147")
 * @param {string} code - 4-digit session code
 * @returns {Promise<{ success: boolean, token?: Object, error?: string }>}
 */
export function claimSessionFromServer(senderIp, code) {
  return new Promise((resolve, reject) => {
    console.log('[SWP-CLN] Connecting to', senderIp + ':' + SERVER_PORT, 'code:', code);

    const timeout = setTimeout(() => {
      try { client.destroy(); } catch (_) {}
      reject(new Error(
        'Connection to sender timed out.\nMake sure both phones are on the same WiFi network.'
      ));
    }, 10000);

    let client;
    try {
      client = TcpSocket.createConnection(
        { host: senderIp, port: SERVER_PORT, timeout: 8000 },
        () => {
          console.log('[SWP-CLN] Connected, sending code');
          client.write(code + '\n');
        }
      );
    } catch (err) {
      clearTimeout(timeout);
      return reject(new Error('Could not create connection: ' + err.message));
    }

    let buffer = '';
    client.on('data', (chunk) => {
      buffer += chunk.toString();
      if (!buffer.includes('\n')) return;

      clearTimeout(timeout);
      try { client.destroy(); } catch (_) {}

      try {
        const json = buffer.substring(0, buffer.indexOf('\n')).trim();
        const result = JSON.parse(json);
        console.log('[SWP-CLN] Session claim result:', result.success ? 'OK' : result.error);
        resolve(result);
      } catch (e) {
        reject(new Error('Invalid response from sender device'));
      }
    });

    client.on('error', (err) => {
      clearTimeout(timeout);
      reject(new Error('Could not reach sender: ' + err.message));
    });
  });
}
