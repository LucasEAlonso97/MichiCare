import { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";

/** Entrada suave: aparece y sube unos pixeles. `index` escalona la animación en listas. */
export function FadeIn({ children, index = 0 }: { children: ReactNode; index?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 320,
      delay: Math.min(index, 8) * 60,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v, index]);
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
