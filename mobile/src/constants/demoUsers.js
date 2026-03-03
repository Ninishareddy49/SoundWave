/**
 * @file Demo Users — Seed Contact Data
 *
 * Pre-generated user profiles for testing the payment flow in demo mode.
 * Each user has a UUID, username, and ECDSA P-256 public key.
 *
 * These users represent "other phones" you can send payments to
 * during offline demo testing. In production, contacts would be
 * discovered via QR code or NFC tap.
 */

export const DEMO_USERS = [
  {
    id: "a1b2c3d4-5678-4def-abcd-111111111111",
    username: "Arjun",
    public_key:
      "04b9a7e2c8f3d1a64e52790b3f8d6c5a4e1b0d9f8c7a6b5e4d3c2b1a09f8e7d6c5b4a3928170615042f3e2d1c0b9a8706050413022f1e0d9c8b7a695847362514",
    description: "Developer — Hyderabad",
  },
  {
    id: "b2c3d4e5-6789-4abc-bcde-222222222222",
    username: "Priya",
    public_key:
      "04d3f1a2b5c8e7d6a9b4c3d2e1f0a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f102",
    description: "Student — Bengaluru",
  },
  {
    id: "c3d4e5f6-789a-4bcd-cdef-333333333333",
    username: "Rahul",
    public_key:
      "04a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a803",
    description: "Chef — Mumbai",
  },
  {
    id: "d4e5f6a7-89ab-4cde-defa-444444444444",
    username: "Meera",
    public_key:
      "04f1e2d3c4b5a69788796a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d404",
    description: "Doctor — Delhi",
  },
  {
    id: "e5f6a7b8-9abc-4def-efab-555555555555",
    username: "Karthik",
    public_key:
      "04c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c505",
    description: "Professor — Chennai",
  },
  {
    id: "f6a7b8c9-abcd-4ef0-fabc-666666666666",
    username: "Ananya",
    public_key:
      "04e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e706",
    description: "Shopkeeper — Pune",
  },
];

/**
 * Quick lookup: find a demo user by ID.
 *
 * @param {string} userId
 * @returns {Object|undefined}
 */
export function getDemoUserById(userId) {
  return DEMO_USERS.find((u) => u.id === userId);
}

/**
 * Quick lookup: find a demo user by username.
 *
 * @param {string} username
 * @returns {Object|undefined}
 */
export function getDemoUserByName(username) {
  return DEMO_USERS.find(
    (u) => u.username.toLowerCase() === username.toLowerCase(),
  );
}
