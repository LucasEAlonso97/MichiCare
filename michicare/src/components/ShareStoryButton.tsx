import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colorsTheme, palette } from "../themes/colors";
import { Icon } from "./Icon";

export function ShareStoryButton({ catId, compact, adopted }: { catId: string; compact?: boolean; adopted?: boolean }) {
  return (
    <Pressable
      onPress={() => router.push(`/story/${catId}`)}
      style={({ pressed }) => [styles.btn, compact && styles.compact, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Icon name="logo-instagram" size={19} color={colorsTheme.text} />
      <Text style={styles.text}>
        {compact ? "Compartir" : adopted ? "Crear historia “¡Fui adoptado!”" : "Crear historia para Instagram"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: palette.miel,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  compact: { paddingVertical: 10 },
  text: { color: colorsTheme.text, fontWeight: "800", fontSize: 15 },
});
