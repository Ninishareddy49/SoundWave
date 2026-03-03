/**
 * @file WaveAnimation Component
 *
 * Animated sine wave visualization for the transmit/receive screens.
 * Creates a smooth undulating wave effect using animated values.
 */

import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet, Easing } from "react-native";
import Colors from "../constants/colors";

const WAVE_BARS = 24;

/**
 * @param {Object} props
 * @param {boolean} props.active - Whether the animation is running.
 * @param {string} [props.color] - Wave color.
 * @param {number} [props.height] - Container height.
 */
export default function WaveAnimation({
  active,
  color = Colors.primary,
  height = 80,
}) {
  const animValue = useRef(new Animated.Value(0)).current;
  const animRef = useRef(null);

  useEffect(() => {
    if (active) {
      animRef.current = Animated.loop(
        Animated.timing(animValue, {
          toValue: 1,
          duration: 1500,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
      );
      animRef.current.start();
    } else {
      if (animRef.current) animRef.current.stop();
      animValue.setValue(0);
    }

    return () => {
      if (animRef.current) animRef.current.stop();
    };
  }, [active]);

  return (
    <View style={[styles.container, { height }]}>
      {Array.from({ length: WAVE_BARS }).map((_, i) => {
        const phase = (i / WAVE_BARS) * Math.PI * 2;
        return (
          <Animated.View
            key={i}
            style={[
              styles.bar,
              {
                backgroundColor: color,
                opacity: 0.4 + (i / WAVE_BARS) * 0.6,
                height: animValue.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [
                    `${20 + Math.sin(phase) * 30}%`,
                    `${20 + Math.sin(phase + Math.PI) * 30}%`,
                    `${20 + Math.sin(phase) * 30}%`,
                  ],
                }),
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 20,
  },
  bar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },
});
