import { StyleSheet, Text, View } from "react-native";
import { palette } from "../themes/colors";
import { Icon } from "./Icon";

/** Insignia "Refugio verificado" (aprobado por MichiCare). */
export function VerifiedBadge({ compact, onColor }: { compact?: boolean; onColor?: boolean }) {
  if (compact) return <Icon name="shield-checkmark" size={15} color={onColor ? palette.crema : palette.salviaDark} />;
  return (
    <View style={[styles.badge, onColor && styles.onColor]}>
      <Icon name="shield-checkmark" size={14} color={onColor ? palette.cacao : palette.salviaDark} />
      <Text style={[styles.text, onColor && { color: palette.cacao }]}>Refugio verificado</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: palette.salviaLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  onColor: { backgroundColor: palette.crema },
  text: { color: palette.salviaDark, fontWeight: "800", fontSize: 12 },
});
