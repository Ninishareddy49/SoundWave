/**
 * @file ValidationStep Component
 *
 * Shows a single validation step with pass/fail icon and description.
 * Used on the Receive screen to show real-time token verification.
 */

import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

/**
 * @param {Object} props
 * @param {string} props.name - Step name (e.g. "Issuer signature").
 * @param {boolean|null} props.passed - true=pass, false=fail, null=pending.
 * @param {string} [props.detail] - Additional detail text.
 */
export default function ValidationStep({ name, passed, detail }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const iconName =
    passed === null ? "time-outline" : passed ? "checkmark-circle" : "close-circle";
  const iconColor =
    passed === null ? Colors.textMuted : passed ? Colors.success : Colors.error;

  const textColor = iconColor;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Ionicons name={iconName} size={18} color={iconColor} style={styles.icon} />
      <View style={styles.content}>
        <Text style={[styles.name, { color: textColor }]}>{name}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  icon: {
    marginRight: 12,
    width: 24,
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontFamily: "Poppins_500Medium",
  },
  detail: {
    color: Colors.textMuted,
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    marginTop: 2,
  },
});
