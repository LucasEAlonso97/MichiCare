import { Pressable, StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { colorsTheme } from "../themes/colors";
import { Icon } from "./Icon";

/** Link discreto para denunciar un michi o un refugio. */
export function ReportLink({ catId, shelterId }: { catId?: string; shelterId?: string }) {
  const q = catId ? `cat=${catId}` : `shelter=${shelterId}`;
  return (
    <Pressable onPress={() => router.push(`/denunciar?${q}`)} style={styles.row} accessibilityLabel="Denunciar publicación">
      <Icon name="flag-outline" size={14} color={colorsTheme.muted} />
      <Text style={styles.text}>{catId ? "Denunciar esta publicación" : "Denunciar este refugio"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14 },
  text: { color: colorsTheme.muted, fontSize: 13, textDecorationLine: "underline" },
});
