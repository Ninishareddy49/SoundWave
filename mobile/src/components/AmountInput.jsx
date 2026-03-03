/**
 * @file AmountInput Component
 *
 * Large numeric amount input styled like a payment terminal.
 */

import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import Colors from "../constants/colors";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

/**
 * @param {Object} props
 * @param {string} props.value - Current amount as string.
 * @param {Function} props.onChange - Called with new amount string.
 * @param {number} [props.maxAmount] - Maximum allowed amount.
 */
export default function AmountInput({ value, onChange, maxAmount = 99999 }) {
  const handleKeyPress = (key) => {
    if (key === "⌫") {
      onChange(value.slice(0, -1) || "0");
    } else if (key === "") {
      return; // Empty key position
    } else {
      const newValue = value === "0" ? key : value + key;
      if (parseInt(newValue, 10) <= maxAmount) {
        onChange(newValue);
      }
    }
  };

  const numericValue = parseInt(value, 10) || 0;

  return (
    <View style={styles.container}>
      <View style={styles.display}>
        <Text style={styles.currency}>₹</Text>
        <Text style={styles.amount}>
          {numericValue.toLocaleString("en-IN")}
        </Text>
      </View>

      <View style={styles.keypad}>
        {KEYS.map((key, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.key, key === "" && styles.emptyKey]}
            onPress={() => handleKeyPress(key)}
            activeOpacity={0.6}
            disabled={key === ""}
          >
            <Text style={[styles.keyText, key === "⌫" && styles.deleteKey]}>
              {key}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  display: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  currency: {
    color: Colors.textMuted,
    fontSize: 28,
    fontFamily: "Poppins_400Regular",
    marginTop: 8,
    marginRight: 4,
  },
  amount: {
    color: Colors.text,
    fontSize: 52,
    fontFamily: "Poppins_700Bold",
  },
  keypad: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    width: 280,
  },
  key: {
    width: 80,
    height: 60,
    margin: 6,
    borderRadius: 16,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyKey: {
    backgroundColor: "transparent",
  },
  keyText: {
    color: Colors.text,
    fontSize: 24,
    fontFamily: "Poppins_500Medium",
  },
  deleteKey: {
    fontSize: 22,
  },
});
