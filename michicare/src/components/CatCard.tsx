import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Cat, formatAge, LOOKING_FOR_LABEL } from "../types/cat";
import { colorsTheme } from "../themes/colors";
import { StatusBadge, UrgencyBadge } from "./Badges";

type Props = { cat: Cat; onPress?: () => void };

export function CatCard({ cat, onPress }: Props) {
  const photo = cat.photos[0];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        cat.urgency === "alta" && styles.cardUrgent,
        pressed && { opacity: 0.85 },
      ]}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={styles.photo} />
      ) : (
        <View style={[styles.photo, styles.photoEmpty]}>
          <Text style={{ fontSize: 34 }}>🐱</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>
            {cat.name}
          </Text>
          <UrgencyBadge urgency={cat.urgency} />
        </View>
        <Text style={styles.meta}>
          {cat.sex === "macho" ? "Macho" : "Hembra"} · {formatAge(cat.ageMonths)}
        </Text>
        <Text style={styles.meta}>Busca: {LOOKING_FOR_LABEL[cat.lookingFor]}</Text>
        {cat.shelter ? (
          <Text style={styles.meta} numberOfLines={1}>
            🏠 {cat.shelter.displayName}
            {cat.shelter.city ? ` · ${cat.shelter.city}` : ""}
          </Text>
        ) : null}
        <StatusBadge status={cat.status} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    overflow: "hidden",
  },
  cardUrgent: { borderColor: "#FCA5A5", borderLeftWidth: 4 },
  photo: { width: 100, height: 110 },
  photoEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, padding: 10, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: "800", color: colorsTheme.text },
  meta: { fontSize: 12, color: colorsTheme.muted },
});
