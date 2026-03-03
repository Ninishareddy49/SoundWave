/**
 * @file SoundWave Pay Server — Entry Point
 *
 * Express server providing:
 *   - User registration (POST /api/auth/register)
 *   - Wallet top-up (POST /api/wallet/topup)
 *   - Token sync (POST /api/sync)
 *   - Balance query (GET /api/wallet/balance/:userId)
 */

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { initDatabase } = require("./db/sqlite");
const { SERVER_PUBLIC_KEY } = require("./services/cryptoService");

// Initialize database
initDatabase();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(morgan("dev"));
app.use(express.json({ limit: "5mb" }));

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/wallet", require("./routes/wallet"));
app.use("/api/sync", require("./routes/sync"));
app.use("/api/transactions", require("./routes/transactions"));

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    server: "SoundWave Pay Server",
    version: "1.0.0",
    server_public_key: SERVER_PUBLIC_KEY,
    timestamp: new Date().toISOString(),
  });
});

// Server info
app.get("/", (req, res) => {
  res.json({
    name: "SoundWave Pay Server",
    description:
      "Token issuer, double-spend checker, and sync server for SoundWave Pay",
    endpoints: [
      "POST /api/auth/register",
      "GET  /api/auth/user/:userId",
      "POST /api/wallet/topup",
      "GET  /api/wallet/balance/:userId",
      "POST /api/sync",
      "POST /api/transactions",
      "GET  /api/transactions/:userId",
      "GET  /api/health",
    ],
  });
});

const os = require("os");

function getLocalIP() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

// Error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  const ip = getLocalIP();
  console.log(`
  ╔═══════════════════════════════════════════════════╗
  ║              SoundWave Pay Server                 ║
  ╚═══════════════════════════════════════════════════╝

  ✅ Listening on port ${PORT}
  📱 Phone SERVER_URL  →  http://${ip}:${PORT}
  🔑 Public Key: ${SERVER_PUBLIC_KEY.substring(0, 32)}...

  Endpoints:
    POST /api/auth/register
    GET  /api/auth/user/:id
    POST /api/wallet/topup
    POST /api/sync          (token sync)
    POST /api/sync/tokens   (alias)
    POST /api/sync/change   (change settlement)
    POST /api/transactions  (ledger push)
    GET  /api/health
  `);
});

module.exports = app;
