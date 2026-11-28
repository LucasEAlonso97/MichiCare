import { Pressable, StyleSheet, Text } from "react-native";
import { colorsTheme } from "../themes/colors";

export function FavoriteButton({ active, onPress, size = 40 }: { active: boolean; onPress: () => void; size?: number }) {
  return (
    <Pressable
      onPress={(e) => {
        e.stopPropagation?.();
        onPress();
      }}
      accessibilityLabel={active ? "Quitar de favoritos" : "Agregar a favoritos"}
      style={({ pressed }) => [
        styles.btn,
        { width: size, height: size, borderRadius: size / 2 },
        active && styles.active,
        pressed && { transform: [{ scale: 0.9 }] },
      ]}
    >
      <Text style={{ fontSize: size * 0.48 }}>{active ? "❤️" : "🤍"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: "rgba(255,247,238,0.92)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colorsTheme.border,
  },
  active: { backgroundColor: colorsTheme.primaryLight, borderColor: colorsTheme.primary },
});
