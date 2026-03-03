/**
 * @file Auth Routes
 *
 * POST /api/auth/register — Register a new user.
 */

const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { getDb } = require("../db/sqlite");

const router = express.Router();

/**
 * POST /api/auth/register
 * Body: { username: string, public_key: string }
 */
router.post("/register", (req, res) => {
  try {
    const { username, public_key } = req.body;

    if (!username || !public_key) {
      return res
        .status(400)
        .json({ error: "username and public_key are required" });
    }

    const db = getDb();

    // Check if username exists
    const existing = db
      .prepare("SELECT user_id FROM users WHERE username = ?")
      .get(username);
    if (existing) {
      return res.status(409).json({ error: "Username already taken" });
    }

    const userId = uuidv4();
    db.prepare(
      `
      INSERT INTO users (user_id, username, public_key, balance)
      VALUES (?, ?, ?, 0)
    `,
    ).run(userId, username, public_key);

    res.status(201).json({
      user_id: userId,
      username,
      public_key,
      balance: 0,
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/auth/user/:userId
 */
router.get("/user/:userId", (req, res) => {
  try {
    const db = getDb();
    const user = db
      .prepare("SELECT * FROM users WHERE user_id = ?")
      .get(req.params.userId);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (err) {
    console.error("Get user error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
