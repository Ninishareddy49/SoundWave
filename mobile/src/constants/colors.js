/**
 * @file SoundWave Pay — Design System Colors
 *
 * Dark theme color palette used throughout the application.
 * Primary purple is distinct from typical fintech blue to stand out.
 */

const Colors = {
  // ── Brand ──
  primary: "#6C63FF",
  primaryLight: "#8B83FF",
  primaryDark: "#4A42DB",
  secondary: "#00D4AA",
  secondaryLight: "#33DDBB",
  secondaryDark: "#00A88A",

  // ── Backgrounds ──
  background: "#0A0A0F",
  surface: "#12121A",
  card: "#1A1A2E",
  cardElevated: "#222240",
  modal: "#16162B",

  // ── Text ──
  text: "#FFFFFF",
  textSecondary: "#CCCCDD",
  textMuted: "#8888AA",
  textDisabled: "#555566",

  // ── Semantic ──
  success: "#00D4AA",
  warning: "#FFB547",
  error: "#FF4B6E",
  info: "#6C63FF",
  pending: "#FFB547",

  // ── Status Badge Backgrounds ──
  confirmedBg: "rgba(0, 212, 170, 0.15)",
  unconfirmedBg: "rgba(255, 181, 71, 0.15)",
  spentBg: "rgba(136, 136, 170, 0.15)",
  failedBg: "rgba(255, 75, 110, 0.15)",
  highRiskBg: "rgba(255, 75, 110, 0.20)",

  // ── Borders ──
  border: "#2A2A3E",
  borderLight: "#3A3A55",

  // ── Gradients (used as array pairs) ──
  gradientPrimary: ["#6C63FF", "#8B83FF"],
  gradientSuccess: ["#00D4AA", "#33DDBB"],
  gradientDanger: ["#FF4B6E", "#FF6B8A"],
  gradientCard: ["#1A1A2E", "#222240"],

  // ── Misc ──
  shadow: "#000000",
  overlay: "rgba(0, 0, 0, 0.6)",
  ripple: "rgba(108, 99, 255, 0.15)",
};

export default Colors;
