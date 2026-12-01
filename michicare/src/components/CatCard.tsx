import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Cat, formatAge, LOOKING_FOR_LABEL, personalityLabel } from "../types/cat";
import { fonts, colorsTheme, palette } from "../themes/colors";
import { StatusBadge, UrgencyBadge } from "./Badges";
import { FavoriteButton } from "./FavoriteButton";
import { Icon } from "./Icon";

type Props = {
  cat: Cat;
  onPress?: () => void;
  showStatus?: boolean;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  /** Solo para el refugio: visitas de la semana y cuántos la guardaron. */
  stats?: { views7d: number; favorites: number };
};

/** Rasgos lindos para mostrar como chips (en tarjeta e historia). */
export function catTraits(cat: Cat, max = 4): string[] {
  const t: string[] = [];
  const o = cat.sex === "hembra" ? "a" : "o";
  // Primero el carácter (lo que más dice de cada michi), después convivencia y salud
  (cat.personality ?? []).slice(0, 2).forEach((p) => t.push(personalityLabel(p, cat.sex)));
  if (cat.goodWithKids) t.push("🧒 Ama a los chicos");
  if (cat.goodWithCats) t.push("🐱 Sociable con gatos");
  if (cat.goodWithDogs) t.push("🐶 Convive con perros");
  if (cat.vaccinated) t.push(`💉 Vacunad${o}`);
  if (cat.neutered) t.push(`✂️ Castrad${o}`);
  if (cat.dewormed) t.push(`🌿 Desparasitad${o}`);
  if (cat.fivFelv === "negativo") t.push("🩺 FIV/FeLV negativo");
  return t.slice(0, max);
}

const LOGO = require("../assets/logo.png");

export function waitingDays(cat: Cat): number {
  if (cat.status === "adoptado") return 0;
  return Math.floor((Date.now() - cat.createdAt) / 86_400_000);
}

function waitingLabel(days: number): string {
  if (days < 60) return `${days} días`;
  const m = Math.floor(days / 30);
  return `${m} meses`;
}

export function CatCard({ cat, onPress, showStatus, favorite, onToggleFavorite, stats }: Props) {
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
        {onToggleFavorite ? (
          <View style={styles.favWrap}>
            <FavoriteButton active={!!favorite} onPress={onToggleFavorite} />
          </View>
        ) : null}
        {cat.photos.length > 1 ? (
          <View style={styles.photoCount}>
            <Icon name="images-outline" size={13} color="#fff" />
            <Text style={styles.photoCountText}>{cat.photos.length}</Text>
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
        {waitingDays(cat) >= 7 ? (
          <View style={styles.shelterRow}>
            <Icon name="hourglass-outline" size={13} color={palette.terracotaDark} />
            <Text style={styles.waiting}>Esperando hogar hace {waitingLabel(waitingDays(cat))}</Text>
          </View>
        ) : null}

        {traits.length ? (
          <View style={styles.traits}>
            {traits.map((t) => (
              <View key={t} style={styles.trait}>
                <Text style={styles.traitText}>{t}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {stats ? (
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Icon name="eye-outline" size={14} color={colorsTheme.tabText} />
              <Text style={styles.statText}>
                {stats.views7d} {stats.views7d === 1 ? "visita" : "visitas"} esta semana
              </Text>
            </View>
            <View style={styles.stat}>
              <Icon name="heart" size={13} color={palette.terracota} />
              <Text style={styles.statText}>{stats.favorites}</Text>
            </View>
          </View>
        ) : null}
        {cat.shelter ? (
          <View style={styles.shelterRow}>
            <Icon name="home-outline" size={13} color={colorsTheme.muted} />
            <Text style={styles.shelter} numberOfLines={1}>
              {cat.shelter.displayName}
              {cat.shelter.city ? ` · ${cat.shelter.city}` : ""}
            </Text>
          </View>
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
  favWrap: { position: "absolute", bottom: 10, left: 10 },
  photoCount: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "rgba(61,44,41,0.65)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  photoCountText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  statsRow: { flexDirection: "row", gap: 12, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderColor: colorsTheme.border },
  stat: { flexDirection: "row", alignItems: "center", gap: 4 },
  statText: { fontSize: 12, color: colorsTheme.tabText, fontWeight: "700" },
  shelterRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  body: { padding: 14, gap: 6 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, letterSpacing: -0.3 },
  sex: { fontSize: 20, fontFamily: fonts.title },
  meta: { fontSize: 13, color: colorsTheme.muted },
  waiting: { fontSize: 12, color: palette.terracotaDark, fontWeight: "700" },
  traits: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  trait: { backgroundColor: colorsTheme.accentLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  traitText: { fontSize: 12, color: palette.salviaDark, fontWeight: "600" },
  shelter: { fontSize: 12, color: colorsTheme.muted, flexShrink: 1 },
});
