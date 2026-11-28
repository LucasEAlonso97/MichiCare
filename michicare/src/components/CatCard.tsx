import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Cat, formatAge, LOOKING_FOR_LABEL } from "../types/cat";
import { colorsTheme, palette } from "../themes/colors";
import { StatusBadge, UrgencyBadge } from "./Badges";

type Props = { cat: Cat; onPress?: () => void; showStatus?: boolean };

/** Rasgos lindos para mostrar como chips (en tarjeta e historia). */
export function catTraits(cat: Cat, max = 4): string[] {
  const t: string[] = [];
  const o = cat.sex === "hembra" ? "a" : "o";
  if (cat.goodWithKids) t.push("🧒 Ama a los chicos");
  if (cat.goodWithCats) t.push("🐱 Sociable con gatos");
  if (cat.goodWithDogs) t.push("🐶 Convive con perros");
  if (cat.vaccinated) t.push(`💉 Vacunad${o}`);
  if (cat.neutered) t.push(`✂️ Castrad${o}`);
  if (cat.dewormed) t.push(`🌿 Desparasitad${o}`);
  return t.slice(0, max);
}

const LOGO = require("../assets/logo.png");

export function CatCard({ cat, onPress, showStatus }: Props) {
  const photo = cat.photos[0];
  const traits = catTraits(cat, 3);
  const isFemale = cat.sex === "hembra";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
    >
      <View style={styles.photoWrap}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}>
            <Image source={LOGO} style={{ width: 96, height: 80, opacity: 0.85 }} resizeMode="contain" />
          </View>
        )}
        <View style={styles.overlayTop}>
          <UrgencyBadge urgency={cat.urgency} />
          {showStatus ? <StatusBadge status={cat.status} /> : null}
        </View>
        {cat.photos.length > 1 ? (
          <View style={styles.photoCount}>
            <Text style={styles.photoCountText}>📸 {cat.photos.length}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {cat.name}
          </Text>
          <Text style={[styles.sex, { color: isFemale ? palette.terracota : palette.salviaDark }]}>
            {isFemale ? "♀" : "♂"}
          </Text>
        </View>
        <Text style={styles.meta}>
          {formatAge(cat.ageMonths)} · Busca {LOOKING_FOR_LABEL[cat.lookingFor].toLowerCase()}
        </Text>

        {traits.length ? (
          <View style={styles.traits}>
            {traits.map((t) => (
              <View key={t} style={styles.trait}>
                <Text style={styles.traitText}>{t}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {cat.shelter ? (
          <Text style={styles.shelter} numberOfLines={1}>
            🏠 {cat.shelter.displayName}
            {cat.shelter.city ? ` · ${cat.shelter.city}` : ""}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    overflow: "hidden",
  },
  photoWrap: { position: "relative" },
  photo: { width: "100%", height: 210 },
  photoEmpty: { backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  overlayTop: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  photoCount: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "rgba(61,44,41,0.65)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  photoCountText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  body: { padding: 14, gap: 6 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: 22, fontWeight: "800", color: colorsTheme.text, letterSpacing: -0.3 },
  sex: { fontSize: 20, fontWeight: "800" },
  meta: { fontSize: 13, color: colorsTheme.muted },
  traits: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  trait: { backgroundColor: colorsTheme.accentLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  traitText: { fontSize: 12, color: palette.salviaDark, fontWeight: "600" },
  shelter: { fontSize: 12, color: colorsTheme.muted, marginTop: 2 },
});
