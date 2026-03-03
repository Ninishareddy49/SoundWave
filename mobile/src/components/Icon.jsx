/**
 * @file Icon — thin wrapper around Ionicons from @expo/vector-icons.
 *
 * Usage:
 *   <Icon name="arrow-up-circle" size={28} color={Colors.primary} />
 *
 * Browse names at: https://ionic.io/ionicons
 */

import React from "react";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

export default function Icon({ name, size = 24, color = Colors.text, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}
