import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colorsTheme } from "../themes/colors";
import { Icon } from "./Icon";

/** Link discreto para denunciar un michi, un refugio o un catsitter. */
export function ReportLink({ catId, shelterId, sitterId }: { catId?: string; shelterId?: string; sitterId?: string }) {
  const q = catId ? `cat=${catId}` : sitterId ? `sitter=${sitterId}` : `shelter=${shelterId}`;
  return (
    <Pressable onPress={() => router.push(`/denunciar?${q}`)} style={styles.row} accessibilityLabel="Denunciar publicación">
      <Icon name="flag-outline" size={14} color={colorsTheme.muted} />
      <Text style={styles.text}>{catId ? "Denunciar esta publicación" : sitterId ? "Denunciar este perfil" : "Denunciar este refugio"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14 },
  text: { color: colorsTheme.muted, fontSize: 13, textDecorationLine: "underline" },
});
