/**
 * @file PrimaryButton Component
 *
 * Main action button with gradient background and press animation.
 */

import React from "react";
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

/**
 * @param {Object} props
 * @param {string}   props.title    - Button label.
 * @param {Function} props.onPress  - Press handler.
 * @param {boolean}  [props.loading]  - Show spinner instead of text.
 * @param {boolean}  [props.disabled] - Disable the button.
 * @param {string}   [props.variant]  - 'primary' | 'secondary' | 'danger'
 * @param {string}   [props.icon]     - Ionicons name (e.g. 'arrow-up-circle').
 * @param {Object}   [props.style]    - Additional container styles.
 */
export default function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
  icon,
}) {
  const bgColor =
    variant === "danger"
      ? Colors.error
      : variant === "secondary"
        ? Colors.cardElevated
        : Colors.primary;

  const textColor = variant === "secondary" ? Colors.textSecondary : Colors.text;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: bgColor },
        variant === "secondary" && styles.buttonSecondary,
        disabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.inner}>
          {icon ? (
            <Ionicons
              name={icon}
              size={18}
              color={textColor}
              style={styles.iconEl}
            />
          ) : null}
          <Text style={[styles.text, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 14,
    minHeight: 52,
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  iconEl: {
    marginRight: 8,
  },
  text: {
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    letterSpacing: 0.3,
  },
  disabled: {
    opacity: 0.4,
  },
});
