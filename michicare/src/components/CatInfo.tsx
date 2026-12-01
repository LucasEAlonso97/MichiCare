import { router } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Cat, FIV_FELV, formatAge, LOOKING_FOR_LABEL, personalityLabel } from "../types/cat";
import { fonts, colorsTheme, palette } from "../themes/colors";
import { StatusBadge, UrgencyBadge } from "./Badges";
import { Icon } from "./Icon";
import { VerifiedBadge } from "./VerifiedBadge";

/** Fotos + ficha completa del gatito. Se usa en la vista del refugio y del adoptante. */
export function CatPhotos({ photos }: { photos: string[] }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 600);
  if (!photos.length) {
    return (
      <View style={[styles.photoEmpty, { height: 260 }]}>
        <Text style={{ fontSize: 64 }}>🐱</Text>
      </View>
    );
  }
  return (
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={photos.length > 1}>
      {photos.map((uri) => (
        <Image key={uri} source={{ uri }} style={{ width: w, height: 300 }} resizeMode="cover" />
      ))}
    </ScrollView>
  );
}

export function CatHeader({ cat, showStatus }: { cat: Cat; showStatus?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <Text style={styles.name}>{cat.name}</Text>
        <UrgencyBadge urgency={cat.urgency} />
      </View>
      <Text style={styles.meta}>
        {cat.sex === "macho" ? "Macho" : "Hembra"} · {formatAge(cat.ageMonths)} · Busca{" "}
        {LOOKING_FOR_LABEL[cat.lookingFor].toLowerCase()}
      </Text>
      {cat.shelter ? (
        <Text style={styles.shelterLink} onPress={() => router.push(`/refugio/${cat.shelter!.id}`)}>
          <Icon name="home-outline" size={14} color={colorsTheme.primary} /> {cat.shelter.displayName}
          {cat.shelter.city ? ` · ${cat.shelter.city}` : ""}
          {cat.shelter.verified ? "  " : ""}
          {cat.shelter.verified ? <VerifiedBadge compact /> : null} ›
        </Text>
      ) : null}
      {showStatus ? <StatusBadge status={cat.status} /> : null}
    </View>
  );
}

export function CatDetails({ cat }: { cat: Cat }) {
  const yesNo = (v: boolean) => (v ? "Sí" : "No");
  return (
    <View style={{ gap: 6 }}>
      {cat.personality.length ? (
        <View style={styles.tags}>
          {cat.personality.map((p) => (
            <Text key={p} style={styles.tag}>
              {personalityLabel(p, cat.sex)}
            </Text>
          ))}
        </View>
      ) : null}

      {cat.description ? (
        <>
          <Text style={styles.section}>Historia</Text>
          <Text style={styles.text}>{cat.description}</Text>
        </>
      ) : null}
      {cat.color ? <Field label="Color" value={cat.color} /> : null}

      {cat.specialNeeds ? (
        <View style={styles.special}>
          <Text style={styles.specialTitle}>💛 Necesidades especiales</Text>
          <Text style={styles.text}>{cat.specialNeeds}</Text>
        </View>
      ) : null}

      <Text style={styles.section}>Salud</Text>
      <Field label="Castrado/a" value={yesNo(cat.neutered)} />
      <Field label="Vacunado/a" value={yesNo(cat.vaccinated)} />
      <Field label="Desparasitado/a" value={yesNo(cat.dewormed)} />
      <Field label="Test de FIV / FeLV" value={FIV_FELV[cat.fivFelv]} />
      {cat.healthNotes ? <Text style={styles.text}>{cat.healthNotes}</Text> : null}

      <Text style={styles.section}>Convivencia</Text>
      <Field label="Con gatos" value={yesNo(cat.goodWithCats)} />
      <Field label="Con perros" value={yesNo(cat.goodWithDogs)} />
      <Field label="Con niños" value={yesNo(cat.goodWithKids)} />
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

export const catInfoStyles = StyleSheet.create({
  section: { fontSize: 15, fontWeight: "800", color: colorsTheme.text, marginTop: 16 },
});

const styles = StyleSheet.create({
  photoEmpty: { width: "100%", backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 26, fontFamily: fonts.title, color: colorsTheme.text },
  meta: { color: colorsTheme.muted },
  shelterLink: { color: colorsTheme.primary, fontWeight: "700" },
  section: catInfoStyles.section,
  text: { color: colorsTheme.text, lineHeight: 20 },
  field: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderColor: colorsTheme.border },
  fieldLabel: { color: colorsTheme.muted },
  fieldValue: { color: colorsTheme.text, fontWeight: "600", flexShrink: 1, textAlign: "right" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  tag: {
    backgroundColor: palette.mielLight,
    color: colorsTheme.text,
    fontWeight: "700",
    fontSize: 13,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    overflow: "hidden",
  },
  special: { backgroundColor: palette.salviaLight, borderRadius: 14, padding: 12, gap: 4, marginTop: 10 },
  specialTitle: { fontWeight: "800", color: palette.salviaDark },
});
