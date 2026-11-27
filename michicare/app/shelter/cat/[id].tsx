import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCats } from "../../../src/store/CatsContext";
import { UrgencyBadge } from "../../../src/components/Badges";
import { colorsTheme, statusColors } from "../../../src/themes/colors";
import { CatStatus, formatAge, LOOKING_FOR_LABEL, STATUS_LABEL } from "../../../src/types/cat";

export default function CatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCat, updateCat, removeCat } = useCats();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const cat = getCat(id);

  if (!cat) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.name}>Gatito no encontrado</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Volver</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const yesNo = (v: boolean) => (v ? "Sí" : "No");

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>‹ Volver</Text>
          </Pressable>
          <Pressable onPress={() => router.push(`/shelter/cat/edit/${cat.id}`)}>
            <Text style={styles.link}>Editar</Text>
          </Pressable>
        </View>

        {cat.photos.length ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {cat.photos.map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.photo} />
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.photo, styles.photoEmpty]}>
            <Text style={{ fontSize: 64 }}>🐱</Text>
          </View>
        )}

        <View style={styles.content}>
          <View style={styles.row}>
            <Text style={styles.name}>{cat.name}</Text>
            <UrgencyBadge urgency={cat.urgency} />
          </View>
          <Text style={styles.meta}>
            {cat.sex === "macho" ? "Macho" : "Hembra"} · {formatAge(cat.ageMonths)} · Busca{" "}
            {LOOKING_FOR_LABEL[cat.lookingFor].toLowerCase()}
          </Text>

          {/* Cambio rápido de estado */}
          <Text style={styles.section}>Estado</Text>
          <View style={styles.statusRow}>
            {(Object.keys(STATUS_LABEL) as CatStatus[]).map((s) => {
              const active = cat.status === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => updateCat(cat.id, { status: s })}
                  style={[
                    styles.statusChip,
                    { borderColor: statusColors[s].fg },
                    active && { backgroundColor: statusColors[s].bg },
                  ]}
                >
                  <Text style={[styles.statusChipText, { color: statusColors[s].fg }]}>
                    {active ? "● " : ""}
                    {STATUS_LABEL[s]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {cat.description ? (
            <>
              <Text style={styles.section}>Historia</Text>
              <Text style={styles.text}>{cat.description}</Text>
            </>
          ) : null}

          <Text style={styles.section}>Salud</Text>
          <Field label="Castrado/a" value={yesNo(cat.neutered)} />
          <Field label="Vacunado/a" value={yesNo(cat.vaccinated)} />
          <Field label="Desparasitado/a" value={yesNo(cat.dewormed)} />
          {cat.healthNotes ? <Text style={styles.text}>{cat.healthNotes}</Text> : null}

          <Text style={styles.section}>Convivencia</Text>
          <Field label="Con gatos" value={yesNo(cat.goodWithCats)} />
          <Field label="Con perros" value={yesNo(cat.goodWithDogs)} />
          <Field label="Con niños" value={yesNo(cat.goodWithKids)} />

          <View style={{ marginTop: 28 }}>
            {confirmDelete ? (
              <View style={styles.confirmBox}>
                <Text style={styles.text}>¿Eliminar a {cat.name}? No se puede deshacer.</Text>
                <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
                  <Pressable
                    onPress={() => {
                      removeCat(cat.id);
                      router.back();
                    }}
                  >
                    <Text style={styles.danger}>Sí, eliminar</Text>
                  </Pressable>
                  <Pressable onPress={() => setConfirmDelete(false)}>
                    <Text style={styles.link}>Cancelar</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setConfirmDelete(true)}>
                <Text style={styles.danger}>Eliminar gatito</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  topBar: { flexDirection: "row", justifyContent: "space-between", padding: 16 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  danger: { color: colorsTheme.error, fontWeight: "700" },
  photo: { width: 400, maxWidth: "100%", height: 280 },
  photoEmpty: { width: "100%", backgroundColor: colorsTheme.primaryLight, alignItems: "center", justifyContent: "center" },
  content: { padding: 16, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 26, fontWeight: "800", color: colorsTheme.text },
  meta: { color: colorsTheme.muted },
  section: { fontSize: 15, fontWeight: "800", color: colorsTheme.text, marginTop: 16 },
  text: { color: colorsTheme.text, lineHeight: 20 },
  statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statusChipText: { fontSize: 12, fontWeight: "700" },
  field: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderColor: colorsTheme.border },
  fieldLabel: { color: colorsTheme.muted },
  fieldValue: { color: colorsTheme.text, fontWeight: "600" },
  confirmBox: { backgroundColor: "#FEF2F2", borderRadius: 12, padding: 12 },
});
