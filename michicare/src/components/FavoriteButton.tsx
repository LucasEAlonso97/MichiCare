import { Pressable, StyleSheet } from "react-native";
import { colorsTheme } from "../themes/colors";
import { Icon } from "./Icon";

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
      <Icon name={active ? "heart" : "heart-outline"} size={size * 0.52} color={colorsTheme.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: "rgba(255,247,238,0.94)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colorsTheme.border,
  },
  active: { backgroundColor: colorsTheme.primaryLight, borderColor: colorsTheme.primary },
});
