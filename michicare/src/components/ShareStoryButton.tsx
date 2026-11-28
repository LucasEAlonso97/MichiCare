import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colorsTheme, palette } from "../themes/colors";

export function ShareStoryButton({ catId, compact, adopted }: { catId: string; compact?: boolean; adopted?: boolean }) {
  return (
    <Pressable
      onPress={() => router.push(`/story/${catId}`)}
      style={({ pressed }) => [styles.btn, compact && styles.compact, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Text style={styles.text}>{compact ? "📸 Compartir" : adopted ? "🎉 Crear historia “¡Fui adoptado!”" : "📸 Crear historia para Instagram"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: palette.miel,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 10,
  },
  compact: { paddingVertical: 10 },
  text: { color: colorsTheme.text, fontWeight: "800", fontSize: 15 },
});
