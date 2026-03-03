# SoundWave Pay 📡

**Sovereign Offline P2P Payments via Sound Waves**

> Transfer money between phones using only speaker and microphone — no WiFi, Bluetooth, NFC, or Internet required.

---

## What is SoundWave Pay?

SoundWave Pay is a production-grade offline mobile payment system that encodes **cryptographic bearer tokens** into **binary FSK audio** and transmits them through air from speaker to microphone. Think of it as digital cash that physically flows between devices as sound.

The system works fully offline. Server connectivity is only used opportunistically — to confirm settled transactions, detect double-spends, refresh tokens, and settle change from overpayments.

---

## Core Features

| Feature | Detail |
|---|---|
| **100% Offline Payments** | No network, no Bluetooth, no NFC — just sound |
| **Binary FSK Audio Protocol** | 1200 Hz = bit 0 · 1800 Hz = bit 1 · 150ms per bit |
| **ECDSA P-256 Token Signatures** | Every token cryptographically signed by server |
| **Custody Chain Transfers** | Sender co-signs tokens, creating an audit trail |
| **Double-Spend Prevention** | Local spent-token DB + server reconciliation ledger |
| **Denomination System** | ₹500 / 100 / 50 / 20 / 10 / 5 / 2 / 1 tokens |
| **Change Settlement** | Overpaid ₹100 for ₹94? Server refunds ₹6 on next sync |
| **Transaction Sync** | Full ledger pushed to server when back online |
| **Offline Risk Engine** | Scores each incoming token (chain depth, expiry, reuse) |
| **Local SQLite Ledger** | All transactions persisted on-device with full history |
| **Auto-Sync on Reconnect** | Hooks detect network return and auto-sync seamlessly |
| **Modern Dark UI** | Glassmorphism-style cards, color-coded flows, bottom-sheet modals |

---

## Architecture

```
┌──────────────────────┐      Binary FSK Sound Wave      ┌──────────────────────┐
│    Sender Phone      │  ──── 1200Hz / 1800Hz ────▶    │   Receiver Phone     │
│                      │   Speaker ──────▶ Microphone    │                      │
│  React Native / Expo │                                  │  React Native / Expo │
│  expo-av + fft.js    │                                  │  expo-av + fft.js    │
└──────────┬───────────┘                                  └──────────┬───────────┘
           │  When online (WiFi/4G)                                  │  When online
           ▼                                                          ▼
  ┌────────────────────────────────────────────────────────────────────────┐
  │                       SoundWave Pay Server                             │
  │                                                                        │
  │  POST /api/sync/tokens   — confirm/reject tokens, issue fresh ones     │
  │  POST /api/sync/change   — settle overpayment change                   │
  │  POST /api/sync/transactions — persist local tx ledger                 │
  │  POST /api/wallet/topup  — issue new denomination tokens               │
  │  POST /api/auth/register — onboard user with public key                │
  │                                                                        │
  │  Node.js + Express + SQLite (better-sqlite3)                           │
  └────────────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
SoundWavePayments/
│
├── mobile/                          # React Native (Expo SDK 54) App
│   ├── App.jsx                      # Root — font loading, navigation, DB init
│   ├── app.json                     # Expo config (package: com.soundwavepay)
│   ├── src/
│   │   ├── components/              # 11 reusable UI components
│   │   │   ├── AmountInput.jsx      # Formatted ₹ input
│   │   │   ├── Icon.jsx             # Utility icon wrapper
│   │   │   ├── OfflineBanner.jsx    # Sticky offline indicator strip
│   │   │   ├── PrimaryButton.jsx    # Loading-aware CTA button
│   │   │   ├── RiskBadge.jsx        # LOW / MEDIUM / HIGH risk chip
│   │   │   ├── SoundMeter.jsx       # Live audio level visualization
│   │   │   ├── StatusBadge.jsx      # PENDING / CONFIRMED / FAILED chip
│   │   │   ├── TokenBreakdown.jsx   # Denomination grid (counts per ₹ value)
│   │   │   ├── TransactionCard.jsx  # Row card: type, counterparty, amount, status
│   │   │   ├── ValidationStep.jsx   # Step-by-step token validation UI
│   │   │   └── WaveAnimation.jsx    # Animated sound wave bars
│   │   │
│   │   ├── constants/
│   │   │   ├── colors.js            # Full dark-theme design system palette
│   │   │   ├── config.js            # FSK params, denominations, server URL, keys
│   │   │   ├── demoTokens.js        # Pre-signed tokens for demo/offline mode
│   │   │   └── demoUsers.js         # Hardcoded demo user pairs
│   │   │
│   │   ├── db/
│   │   │   ├── schema.js            # CREATE TABLE statements + DROP_TABLES
│   │   │   └── migrations.js        # Incremental schema migration runner
│   │   │
│   │   ├── hooks/
│   │   │   ├── useAudioPermissions.js  # Android mic permission flow
│   │   │   ├── useAutoSync.js          # Triggers sync on network reconnect
│   │   │   └── useNetworkStatus.js     # Real-time online/offline state
│   │   │
│   │   ├── navigation/
│   │   │   └── AppNavigator.jsx     # Stack + Tab navigation tree
│   │   │
│   │   ├── screens/
│   │   │   ├── HomeScreen.jsx       # Dashboard: balance hero, quick actions, stats
│   │   │   ├── OnboardingScreen.jsx # First-run: username → keygen → register
│   │   │   ├── ReceiveScreen.jsx    # Mic listener with live waveform + decode
│   │   │   ├── SendScreen.jsx       # Counterparty + amount entry
│   │   │   ├── SettingsScreen.jsx   # Profile, keys, DB reset
│   │   │   ├── SyncScreen.jsx       # Manual sync, pending items, change status
│   │   │   ├── TransactionHistoryScreen.jsx  # Ledger: stats, search, date groups, modals
│   │   │   └── TransmitScreen.jsx   # Token encode → WAV → playback loop
│   │   │
│   │   ├── services/
│   │   │   ├── apiService.js        # All server HTTP calls (axios)
│   │   │   ├── audioDecoder.js      # FSK decode: FFT → bits → CRC → tokens
│   │   │   ├── audioEncoder.js      # FSK encode: tokens → bits → WAV → FileSystem
│   │   │   ├── cryptoService.js     # ECDSA keygen, sign, verify (P-256)
│   │   │   ├── localServerService.js# Optional LAN server discovery
│   │   │   ├── riskEngine.js        # Offline risk scoring per-token
│   │   │   ├── sessionService.js    # User session / keyed identity
│   │   │   ├── storageService.js    # All SQLite CRUD (tokens, txns, sync, change)
│   │   │   ├── syncService.js       # runSync, syncChanges, syncLocalTransactions
│   │   │   └── tokenService.js      # Token selection, denomination logic
│   │   │
│   │   ├── store/
│   │   │   ├── useSyncStore.js      # Zustand: sync state, pending change total
│   │   │   ├── useTransactionStore.js  # Zustand: tx history, filters, record
│   │   │   └── useWalletStore.js    # Zustand: balances, token counts, user
│   │   │
│   │   └── utils/
│   │       ├── compression.js       # gzip/gunzip via pako
│   │       ├── crc16.js             # CRC-16/CCITT checksum
│   │       └── tokenSerializer.js   # Binary pack/unpack for token wire format
│   │
│   └── android/                     # Android native project
│       └── app/build.gradle         # debuggableVariants=[] to force JS bundle
│
├── server/                          # Node.js Backend
│   ├── server.js                    # Express app entry, routes mount
│   ├── package.json
│   ├── db/
│   │   ├── schema.sql               # Master DDL (users, tokens, sync_log, txns)
│   │   └── sqlite.js                # DB init with incremental migrations
│   ├── routes/
│   │   ├── auth.js                  # POST /register, GET /user/:id
│   │   ├── wallet.js                # POST /topup, GET /balance/:id
│   │   └── sync.js                  # POST /tokens, POST /change, POST /transactions
│   ├── services/
│   │   ├── cryptoService.js         # Server-side ECDSA verify
│   │   ├── doubleSpendChecker.js    # Queries redeemed_tokens ledger
│   │   └── tokenIssuer.js           # issueTokensForAmount — mints signed tokens
│   └── scripts/
│       └── seed.js                  # Seeds demo users + initial token balances
│
└── scripts/
    └── generate_demo_tokens.js      # Pre-signs demo token set (offline demo use)
```

---

## Payment Flow

### Sending

```
User enters amount (e.g. ₹94)
        ↓
selectTokensForPayment() picks optimal denominations
(e.g. one ₹100 token — greedy closest-fit)
        ↓
change = selectedTotal − amount  →  change = ₹6
        ↓
Each token: sender ECDSA-signs the custody transfer
        ↓
tokenSerializer packs tokens into binary
        ↓
pako gzip compresses → base64 encodes
        ↓
audioEncoder: base64 bits → FSK tones
  • 1200 Hz per bit 0  (150ms each)
  • 1800 Hz per bit 1
  • Preamble: 0xAA pattern + guard silence
  • Packet loops 3× so receiver gets multiple chances
        ↓
expo-av plays WAV through speaker
On completion → markTokensSpent() + recordSend()
If change > 0 → insertChangeRequest(txId, ₹6, tokenIds)
```

### Receiving

```
expo-av records microphone
        ↓
audioDecoder runs FFT (2048-sample window, 44100Hz)
  • Watches for preamble (alternating 1200/1800 pattern)
  • De-glitch pass: 5/8 majority vote per bit window
  • Detects silent gap → end of packet
        ↓
CRC-16/CCITT validates payload integrity
        ↓
base64 decode → pako decompress → tokenSerializer unpack
        ↓
Per token validation:
  ✅ issuer ECDSA signature valid (SERVER_PUBLIC_KEY)
  ✅ custody chain signatures intact
  ✅ token not expired (30-day window)
  ✅ token_id not in local spent_tokens table
        ↓
riskEngine scores the batch (chain depth, near-expiry, etc.)
        ↓
Accepted tokens saved as UNCONFIRMED + recordReceive()
```

### Settlement (On Sync)

```
Device comes back online → useAutoSync fires
        ↓
runSync():
  1. POST /api/sync/tokens  — server verifies & confirms/rejects tokens
                              issues fresh replacement tokens if needed
  2. POST /api/sync/change  — for each pending change_request:
                              server checks receiver synced the spent token
                              if confirmed → mints fresh ₹6 token → returns to sender
  3. POST /api/sync/transactions — pushes local tx records to server ledger
        ↓
Balance, token status, and change_requests all updated locally
```

---

## Binary FSK Protocol Spec

| Parameter | Value |
|---|---|
| Sample Rate | 44,100 Hz |
| Bit 0 Frequency | **1,200 Hz** |
| Bit 1 Frequency | **1,800 Hz** |
| Bit Duration | 150 ms |
| Frequency Ratio | 3:2 (no harmonic overlap) |
| Preamble Pattern | `0xAA` (10101010) |
| Postamble Pattern | `0xAA` |
| Guard Silence | 50 ms before/after packet |
| Packet Loops | 3× (receiver stops on first valid decode) |
| FFT Window | 2,048 samples |
| Bit Deglitch | 5-of-8 majority vote |
| Checksum | CRC-16/CCITT |
| Compression | gzip (pako) |
| Encoding | base64 |
| Tone Fade | 2 ms ramp in/out to eliminate speaker clicks |

**Packet structure (per loop):**

```
[ GUARD ] [ PREAMBLE 0xAA ] [ user_id 8b ] [ amount 16b ] [ checksum 8b ] [ POSTAMBLE 0xAA ] [ GUARD ]
```

---

## Security Model

| Layer | Mechanism |
|---|---|
| **Token Authenticity** | ECDSA P-256 issuer signature on every token |
| **Transfer Integrity** | Custody chain — sender signs each hop |
| **Audio Integrity** | CRC-16 checksum surviving the acoustic channel |
| **Local Double-Spend** | `spent_tokens` SQLite table checked before acceptance |
| **Server Double-Spend** | `redeemed_tokens` ledger — first sync wins |
| **Key Storage** | Expo SecureStore (hardware-backed TEE on Android) |
| **Change Safety** | Change requests require server to confirm receiver synced — no free money |
| **Sync Idempotency** | `sync_log` dedup with `notes` field prevents double-issuance |
| **Offline Risk Score** | Chain depth + expiry proximity + velocity per batch |

---

## Database Schema

### Mobile (SQLite via expo-sqlite)

| Table | Purpose |
|---|---|
| `users` | Local user identity (id, username, public_key, private_key) |
| `tokens` | All tokens with status: `AVAILABLE / UNCONFIRMED / CONFIRMED / SPENT / FAILED` |
| `spent_tokens` | Seen token IDs — prevents local double-spend |
| `transactions` | Full send/receive ledger with sync status |
| `sync_queue` | Outbound tokens queued for server sync |
| `change_requests` | Pending overpayment refunds awaiting settlement |

### Server (SQLite via better-sqlite3)

| Table | Purpose |
|---|---|
| `users` | Registered users + public keys |
| `tokens` | Issued token registry |
| `redeemed_tokens` | Confirmation ledger — first claim wins |
| `sync_log` | Sync session history with dedup notes |
| `transactions` | Server-side transaction mirror |

---

## API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Register user with ECDSA public key |
| `GET` | `/api/auth/user/:id` | Fetch user profile |

### Wallet
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/wallet/topup` | Mint new denomination tokens for user |
| `GET` | `/api/wallet/balance/:id` | Get confirmed server-side balance |

### Sync
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/sync/tokens` | Submit UNCONFIRMED tokens → get confirmed/rejected/fresh |
| `POST` | `/api/sync/change` | Claim overpayment change (requires receiver to have synced) |
| `POST` | `/api/sync/transactions` | Push local transaction records to server |

### Health
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Server liveness check |

---

## Screens

| Screen | Description |
|---|---|
| **Onboarding** | First-run: pick username → ECDSA P-256 keygen → register with server |
| **Home** | Balance hero card, sent/received stats, quick actions, recent activity |
| **Send** | Enter recipient wallet ID + amount → navigate to Transmit |
| **Transmit** | Encodes tokens to FSK audio, plays in loop, cancel button, progress bar |
| **Receive** | Mic listener with live waveform, auto-decodes, shows validation steps |
| **History** | Full ledger: stats, search, date-grouped entries, tap for detail modal |
| **Sync** | Manual sync trigger, pending item count, pending change amount, last result |
| **Settings** | Profile info, public key display, logout / DB reset |

---

## Tech Stack

### Mobile
| Library | Version | Use |
|---|---|---|
| React Native | Expo SDK 54 | Framework |
| Zustand | 5.x | State management |
| expo-sqlite | 16.x | On-device database |
| expo-av | 16.x | Audio record/playback |
| expo-crypto | 15.x | Random bytes |
| expo-secure-store | 15.x | Private key storage |
| @noble/curves | latest | ECDSA P-256 sign/verify |
| fft.js | — | FFT for frequency detection |
| pako | — | gzip compression |
| React Navigation | 6.x | Screen navigation |
| axios | — | HTTP client |

### Server
| Library | Use |
|---|---|
| Node.js + Express | HTTP server |
| better-sqlite3 | Synchronous SQLite |
| @noble/curves | ECDSA verification + token signing |
| uuid | Token ID generation |

---

## Quick Start

### Prerequisites
- Node.js 18+
- Android Studio (for device builds) or two physical Android phones
- `adb` in PATH

### 1. Install Dependencies

```bash
cd mobile && npm install
cd ../server && npm install
```

### 2. Configure Network

Edit `mobile/src/constants/config.js`:

```js
export const SERVER_URL = "http://<your-machine-ip>:3000";
```

Both phones must be on the same network (or use USB tethering).

### 3. Start the Server

```bash
cd server
node server.js
# Listening on http://0.0.0.0:3000
```

### 4. Build the APK (bundles JS — required for offline use)

```bash
cd mobile/android
.\gradlew app:assembleDebug --no-daemon -x lint
```

> **Note:** `debuggableVariants = []` in `app/build.gradle` forces Gradle to always bundle the JS into the APK rather than loading it from Metro at runtime.

### 5. Install on Devices

```bash
adb -s <device-serial> install -r android/app/build/outputs/apk/debug/app-debug.apk
```

### 6. Demo Tokens (Offline Testing)

Pre-signed tokens are in `mobile/src/constants/demoTokens.js`. To regenerate:

```bash
node scripts/generate_demo_tokens.js
```

---

## How Change Settlement Works

When a sender pays ₹94 but only holds a ₹100 token:

1. The full ₹100 token is transmitted and received
2. **Sender** records a `change_request` locally: `{amount: 6, spent_token_ids: [...]}`
3. **Receiver** syncs → server marks the ₹100 token as redeemed
4. **Sender** syncs → `POST /api/sync/change` → server checks the token IS in `redeemed_tokens`
5. Server mints a fresh ₹6 token and returns it to the sender
6. Sender's balance is credited ₹6, `change_request` marked `SETTLED`
7. The `sync_log` dedup key (`change:{tx_id}`) prevents this from happening twice

---

## Known Constraints

- Transmission range: ~0.5–2m in quiet environments; degrades with background noise
- Payload size: small (user ID + amount only) — suitable for simple P2P transfers
- Both devices need the app installed; no web fallback
- Token validity is 30 days; expired tokens are rejected at decode time
- Change settlement requires the receiver to sync before the sender can claim change

---

## License

MIT — Built for production resilience, designed for low-connectivity environments.


---

## 🎯 What is SoundWave Pay?

SoundWave Pay is a 100% offline-capable mobile payment system that uses **cryptographic bearer tokens** transmitted via **FSK-modulated sound waves**. Think of it as digital cash that flows through air.

### Key Innovation

| Feature                     | How                                                    |
| --------------------------- | ------------------------------------------------------ |
| **100% Offline**            | Speaker → Microphone is the only channel               |
| **Cryptographic Security**  | ECDSA P-256 signatures on every token                  |
| **Double-Spend Prevention** | Custody chain + server reconciliation                  |
| **Bearer Tokens**           | Like digital banknotes — whoever holds them, owns them |
| **Risk Engine**             | Offline risk scoring per transaction                   |

---

## 🏗️ Architecture

```
┌─────────────────┐          Sound Waves (FSK)         ┌─────────────────┐
│   Sender Phone  │  ────── 1850Hz / 1950Hz ──────▶   │  Receiver Phone │
│                 │  Speaker ──────────▶ Microphone    │                 │
│  Expo React     │                                     │  Expo React     │
│  Native App     │                                     │  Native App     │
└────────┬────────┘                                     └────────┬────────┘
         │ When online                                           │ When online
         ▼                                                       ▼
    ┌─────────────────────────────────────────────────────────────────┐
    │                    SoundWave Pay Server                         │
    │  Token Issuer · Double-Spend Checker · Sync Engine              │
    │  Node.js + Express + SQLite                                     │
    └─────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
SoundWavePayments/
├── mobile/                          # React Native (Expo) App
│   ├── App.jsx                      # Entry point
│   ├── src/
│   │   ├── components/              # 11 reusable UI components
│   │   ├── constants/               # Colors, config, demo tokens
│   │   ├── db/                      # SQLite schema & migrations
│   │   ├── hooks/                   # useNetworkStatus, useAudioPermissions, useAutoSync
│   │   ├── navigation/              # React Navigation setup
│   │   ├── screens/                 # 8 screens (Onboarding → Settings)
│   │   ├── services/                # Core services (crypto, audio, tokens, sync)
│   │   └── store/                   # Zustand state management
│   ├── package.json
│   └── app.json
│
├── server/                          # Node.js Backend
│   ├── server.js                    # Express entry point
│   ├── routes/                      # auth, wallet, sync
│   ├── services/                    # tokenIssuer, doubleSpendChecker, crypto
│   ├── db/                          # SQLite schema & wrapper
│   └── scripts/                     # seed.js
│
└── scripts/                         # Utility scripts
    └── generate_demo_tokens.js      # Pre-signs demo tokens
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Expo CLI (`npm install -g expo-cli`)
- Two Android phones (for real testing)

### 1. Install Dependencies

```bash
# Mobile app
cd mobile
npm install

# Server
cd ../server
npm install
```

### 2. Generate Demo Tokens

```bash
cd scripts
node generate_demo_tokens.js
```

### 3. Start the Server

```bash
cd server
npm run dev
# Server runs on http://localhost:3000
```

### 4. Run Mobile App

```bash
cd mobile
npx expo start
# Scan QR code with Expo Go, or build APK
```

### 5. Build Android APK

```bash
cd mobile
npx eas build --platform android --profile preview
```

---

## 💰 How Payments Work

### Sending (Speaker)

1. Enter amount → Token selection algorithm picks optimal denominations
2. Each token's custody chain is signed with sender's ECDSA key
3. Tokens are serialized → gzip compressed → base64 → FSK audio
4. Sound plays through speaker at 1850Hz (bit 0) / 1950Hz (bit 1)

### Receiving (Microphone)

1. Records audio from mic → FFT frequency analysis
2. Detects preamble → Extracts bits → Validates CRC-16
3. Decompresses → Deserializes → Validates each token:
   - ✅ Issuer signature valid?
   - ✅ Custody chain intact?
   - ✅ Token not expired?
   - ✅ Token not seen before? (local double-spend check)
4. Accepted tokens saved as UNCONFIRMED → confirmed on next server sync

---

## 🔐 Security Model

| Layer                      | Protection                                              |
| -------------------------- | ------------------------------------------------------- |
| **Token Authenticity**     | ECDSA P-256 issuer signature                            |
| **Transfer Integrity**     | Custody chain with sender signatures                    |
| **Audio Integrity**        | CRC-16 checksum on payload                              |
| **Double-Spend (Offline)** | Local spent-token database                              |
| **Double-Spend (Online)**  | Server-side redemption ledger                           |
| **Key Storage**            | Expo SecureStore (hardware-backed on supported devices) |
| **Risk Assessment**        | Offline risk engine (chain length + expiry proximity)   |

---

## 📡 FSK Audio Protocol

| Parameter       | Value            |
| --------------- | ---------------- |
| Sample Rate     | 44,100 Hz        |
| Bit 0 Frequency | 1,850 Hz         |
| Bit 1 Frequency | 1,950 Hz         |
| Preamble        | 2,200 Hz × 500ms |
| End Marker      | 2,000 Hz × 300ms |
| Tone Duration   | 25ms per bit     |
| FFT Window      | 2,048 samples    |
| CRC             | CRC-16/CCITT     |
| Compression     | gzip (pako)      |

---

## 🖥️ API Endpoints

| Method | Endpoint                  | Description                   |
| ------ | ------------------------- | ----------------------------- |
| POST   | `/api/auth/register`      | Register user with public key |
| GET    | `/api/auth/user/:id`      | Get user info                 |
| POST   | `/api/wallet/topup`       | Issue fresh tokens            |
| GET    | `/api/wallet/balance/:id` | Check balance                 |
| POST   | `/api/sync`               | Submit tokens for validation  |
| GET    | `/api/health`             | Server health check           |

---

## 🎮 Demo Mode

The app includes a **Demo Mode** for hackathon presentations:

- Pre-signed tokens loaded instantly
- No server connection needed
- Full send/receive flow works between two phones
- Hardcoded demo server key for token verification

---

## 📱 Tech Stack

### Mobile

- **Framework**: React Native (Expo SDK 52)
- **State**: Zustand
- **Database**: expo-sqlite
- **Audio**: expo-av
- **Crypto**: @noble/curves (ECDSA P-256)
- **FFT**: fft.js
- **Compression**: pako (gzip)
- **Navigation**: React Navigation 6

### Server

- **Runtime**: Node.js
- **Framework**: Express
- **Database**: better-sqlite3
- **Crypto**: @noble/curves

---

## 📄 License

MIT — Built for hackathons, designed for the real world.
