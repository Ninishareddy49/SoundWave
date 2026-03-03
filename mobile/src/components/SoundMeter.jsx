/**
 * @file SoundMeter Component
 *
 * Animated sound level meter for audio transmission/receiving UI.
 * Shows bars that animate based on current audio level.
 */

import React, { useEffect, useRef } from "react";
import { View, Animated, StyleSheet } from "react-native";
import Colors from "../constants/colors";

const BAR_COUNT = 12;

/**
 * @param {Object} props
 * @param {boolean} props.active - Whether the meter is active (animating).
 * @param {number} [props.level] - Current audio level 0.0 – 1.0.
 * @param {number} [props.height] - Container height.
 */
export default function SoundMeter({ active, level = 0.5, height = 60 }) {
  const bars = useRef(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(0.2)),
  ).current;

  useEffect(() => {
    if (active) {
      const animations = bars.map((bar, index) => {
        const targetHeight = Math.min(1, level * (0.3 + Math.random() * 0.7));
        return Animated.sequence([
          Animated.delay(index * 30),
          Animated.spring(bar, {
            toValue: targetHeight,
            friction: 4,
            tension: 80,
            useNativeDriver: false,
          }),
        ]);
      });
      Animated.parallel(animations).start();
    } else {
      bars.forEach((bar) => {
        Animated.spring(bar, {
          toValue: 0.1,
          friction: 6,
          useNativeDriver: false,
        }).start();
      });
    }
  }, [active, level]);

  return (
    <View style={[styles.container, { height }]}>
      {bars.map((bar, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              height: bar.interpolate({
                inputRange: [0, 1],
                outputRange: ["10%", "100%"],
              }),
              backgroundColor:
                index < BAR_COUNT / 3
                  ? Colors.secondary
                  : index < (BAR_COUNT * 2) / 3
                    ? Colors.primary
                    : Colors.warning,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 16,
  },
  bar: {
    width: 8,
    borderRadius: 4,
    minHeight: 4,
  },
});
