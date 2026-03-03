/**
 * @file Local TCP Server Service
 *
 * Creates a LAN-only TCP server on the sender's device.
 * The receiver connects over WiFi using the sender's IP (received via audio)
 * and a 4-digit session code to claim the token payload — no internet required.
 *
 * Protocol (simple text over TCP):
 *   Receiver → Sender:  "1234\n"          (4-digit session code)
 *   Sender   → Receiver: JSON\n           (success or error object)
 *
 * The session is one-time: the token is deleted from memory after delivery.
 */

import TcpSocket from 'react-native-tcp-socket';

const SERVER_PORT = 19876;

let serverInstance = null;
let sessionStore = {}; // code → { token, expires, onClaimed }

// ────────────────────────────────────────────────
//  Server Lifecycle
// ────────────────────────────────────────────────

/**
 * Starts the local TCP server on port 19876 (all interfaces).
 * Resolves when the server is listening.
 *
 * @returns {Promise<{ port: number }>}
 */
export function startLocalServer() {
  return new Promise((resolve, reject) => {
    // Close any existing server first
    if (serverInstance) {
      try { serverInstance.close(); } catch (_) {}
      serverInstance = null;
    }

    const server = TcpSocket.createServer((socket) => {
      let buffer = '';

      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        const lineEnd = buffer.indexOf('\n');
        if (lineEnd < 0) return; // wait for full line

        const code = buffer.substring(0, lineEnd).trim();
        const session = sessionStore[code];

        if (session && session.expires > Date.now()) {
          // Valid code — send token payload and mark used
          const response = JSON.stringify({ success: true, token: session.token }) + '\n';
          socket.write(response);
          delete sessionStore[code];
          if (session.onClaimed) session.onClaimed();
        } else {
          socket.write(JSON.stringify({ success: false, error: 'Invalid or expired code' }) + '\n');
        }

        try { socket.destroy(); } catch (_) {}
      });

      socket.on('error', () => { try { socket.destroy(); } catch (_) {} });
    });

    server.on('error', (err) => {
      serverInstance = null;
      reject(new Error('Local server error: ' + err.message));
    });

    server.listen({ port: SERVER_PORT, host: '0.0.0.0', reuseAddress: true }, () => {
      serverInstance = server;
      console.log('[SWP-SRV] Local server listening on port', SERVER_PORT);
      resolve({ port: SERVER_PORT });
    });
  });
}

/**
 * Registers a payment session that the receiver can claim with the session code.
 *
 * @param {string} code - 4-digit string (e.g. "4823")
 * @param {Object} tokenData - Full token + payment data to send to receiver
 * @param {Function} [onClaimed] - Called when receiver successfully claims the session
 * @param {number} [ttlMs=90000] - Session expiry in ms (default 90 seconds)
 */
export function registerSession(code, tokenData, onClaimed, ttlMs = 90000) {
  sessionStore[code] = {
    token: tokenData,
    expires: Date.now() + ttlMs,
    onClaimed,
  };
  // Auto-cleanup after TTL
  setTimeout(() => { delete sessionStore[code]; }, ttlMs + 1000);
  console.log('[SWP-SRV] Session registered:', code, 'TTL:', ttlMs + 'ms');
}

/**
 * Stops the local TCP server and clears all pending sessions.
 */
export function stopLocalServer() {
  sessionStore = {};
  if (serverInstance) {
    try { serverInstance.close(); } catch (_) {}
    serverInstance = null;
    console.log('[SWP-SRV] Local server stopped');
  }
}
