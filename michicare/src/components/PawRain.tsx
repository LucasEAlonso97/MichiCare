import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from "react-native";

const PAWS = ["🐾", "🧡", "🐾", "🐱", "🐾"];

/** Lluvia de huellitas para celebrar (no bloquea toques). */
export function PawRain({ count = 18 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const drops = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * Math.min(width, 520),
        delay: Math.random() * 600,
        duration: 1400 + Math.random() * 900,
        size: 20 + Math.random() * 16,
        emoji: PAWS[i % PAWS.length],
      })),
    [count, width]
  );
  const anims = useRef(drops.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.parallel(
      anims.map((a, i) =>
        Animated.timing(a, {
          toValue: 1,
          duration: drops[i].duration,
          delay: drops[i].delay,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        })
      )
    ).start();
  }, [anims, drops]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {drops.map((d, i) => (
        <Animated.Text
          key={i}
          style={{
            position: "absolute",
            left: d.x,
            top: -40,
            fontSize: d.size,
            opacity: anims[i].interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [{ translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 60] }) }],
          }}
        >
          {d.emoji}
        </Animated.Text>
      ))}
    </View>
  );
}
