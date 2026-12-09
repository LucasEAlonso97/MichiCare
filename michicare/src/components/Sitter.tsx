// Piezas para mostrar catsitters: estrellas, foto/avatar y tarjeta del buscador.
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "./Icon";
import { colorsTheme, fonts, palette } from "../themes/colors";
import { Catsitter, formatPrice, SITTER_SERVICES } from "../types/cat";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 1 }} accessibilityLabel={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon
          key={i}
          name={value >= i ? "star" : value >= i - 0.5 ? "star-half" : "star-outline"}
          size={size}
          color="#E0A526"
        />
      ))}
    </View>
  );
}

/** "★ 4.8 (12)" o "Nuevo" */
export function RatingLine({ rating, reviews }: { rating: number | null; reviews: number }) {
  if (!reviews || rating == null)
    return (
      <View style={styles.newBadge}>
        <Text style={styles.newText}>✨ Nuevo en MichiCare</Text>
      </View>
    );
  return (
    <View style={styles.ratingRow}>
      <Stars value={rating} />
      <Text style={styles.ratingText}>
        {rating.toFixed(1)} · {reviews} {reviews === 1 ? "reseña" : "reseñas"}
      </Text>
    </View>
  );
}

export function SitterAvatar({ uri, name, size = 64 }: { uri: string | null; name: string; size?: number }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityLabel={`Foto de ${name}`} />;
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.42 }]}>{(name || "?").slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

/** "Desde $ 8.000 la visita" */
export function priceSummary(s: Pick<Catsitter, "priceVisit" | "priceNight" | "services">): string {
  const parts: string[] = [];
  if (s.priceVisit != null && s.services.some((x) => x !== "alojamiento")) parts.push(`${formatPrice(s.priceVisit)} la visita`);
  if (s.priceNight != null && s.services.includes("alojamiento")) parts.push(`${formatPrice(s.priceNight)} la noche`);
  return parts.length ? parts.join(" · ") : "Consultá el precio";
}

export function SitterCard({ sitter, onPress }: { sitter: Catsitter; onPress: () => void }) {
  const zones = sitter.zones.slice(0, 3).map((z) => z.split(",")[0]);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
      accessibilityRole="button"
      accessibilityLabel={`Ver perfil de ${sitter.displayName}`}
    >
      <View style={styles.top}>
        <SitterAvatar uri={sitter.photoUrl} name={sitter.displayName} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {sitter.displayName}
            </Text>
            <Icon name="shield-checkmark" size={16} color={palette.salviaDark} />
          </View>
          <RatingLine rating={sitter.rating} reviews={sitter.reviews} />
          <Text style={styles.zones} numberOfLines={1}>
            📍 {zones.join(", ")}
            {sitter.zones.length > 3 ? ` y ${sitter.zones.length - 3} más` : ""}
          </Text>
        </View>
      </View>
      <View style={styles.services}>
        {sitter.services.map((s) => (
          <Text key={s} style={styles.service}>
            {SITTER_SERVICES[s].emoji} {SITTER_SERVICES[s].label}
          </Text>
        ))}
      </View>
      {sitter.bio ? (
        <Text style={styles.bio} numberOfLines={2}>
          {sitter.bio}
        </Text>
      ) : null}
      <View style={styles.bottom}>
        <Text style={styles.price}>{priceSummary(sitter)}</Text>
        <Text style={styles.more}>Ver perfil ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    padding: 14,
    gap: 10,
    shadowColor: "#3E2C23",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  top: { flexDirection: "row", gap: 12, alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontFamily: fonts.title, fontSize: 18, color: colorsTheme.text, flexShrink: 1 },
  zones: { color: colorsTheme.muted, fontSize: 12 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingText: { color: colorsTheme.text, fontSize: 12, fontWeight: "700" },
  newBadge: { alignSelf: "flex-start", backgroundColor: palette.mielLight, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  newText: { fontSize: 11, fontWeight: "800", color: "#8A5A0B" },
  avatar: { backgroundColor: palette.terracotaLight, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.title, color: palette.terracotaDark },
  services: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  service: {
    backgroundColor: palette.salviaLight,
    color: colorsTheme.text,
    fontSize: 12,
    fontWeight: "700",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  bio: { color: colorsTheme.text, lineHeight: 19 },
  bottom: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: colorsTheme.border, paddingTop: 10 },
  price: { fontWeight: "800", color: palette.terracotaDark, flexShrink: 1 },
  more: { color: colorsTheme.primary, fontWeight: "800" },
});
