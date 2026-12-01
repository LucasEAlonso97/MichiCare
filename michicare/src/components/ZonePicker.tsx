// Selector de zona con buscador: barrios de CABA, partidos del GBA, interior y provincias.
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { colorsTheme, fonts, palette } from "../themes/colors";
import { REGIONS, searchZones } from "../lib/zones";

type Row =
  | { type: "header"; key: string; label: string; region?: string }
  | { type: "zone"; key: string; label: string; sub?: string; value: string };

/** Lista + buscador. `regions`: se puede elegir una región entera ("Toda CABA"), para los avisos. */
export function ZonePickerModal({
  visible,
  onClose,
  onPick,
  regions = false,
  title = "Elegí tu zona",
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (value: string) => void;
  regions?: boolean;
  title?: string;
}) {
  const [q, setQ] = useState("");

  const rows = useMemo<Row[]>(() => {
    if (q.trim()) {
      const found = searchZones(q, regions).map<Row>((z) => ({
        type: "zone",
        key: z.value,
        label: z.isRegion && REGIONS.find((r) => r.name === z.region)!.zones.length ? `Toda la zona: ${z.zone}` : z.zone,
        sub: z.isRegion ? undefined : z.region,
        value: z.value,
      }));
      return found;
    }
    const list: Row[] = [];
    let restHeader = false;
    for (const r of REGIONS) {
      if (r.zones.length) {
        list.push({ type: "header", key: `h-${r.name}`, label: r.name, region: regions ? r.name : undefined });
        r.zones.forEach((z) => list.push({ type: "zone", key: `${z}, ${r.name}`, label: z, value: `${z}, ${r.name}` }));
      } else {
        if (!restHeader) list.push({ type: "header", key: "h-resto", label: "Resto del país" });
        restHeader = true;
        list.push({ type: "zone", key: r.name, label: r.name, value: r.name });
      }
    }
    return list;
  }, [q, regions]);

  const pick = (v: string) => {
    onPick(v);
    setQ("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modal}>
        <View style={styles.top}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} accessibilityLabel="Cerrar" hitSlop={10}>
            <Icon name="close" size={26} color={colorsTheme.text} />
          </Pressable>
        </View>
        <View style={styles.search}>
          <Icon name="search" size={18} color={colorsTheme.muted} />
          <TextInput
            style={styles.searchInput}
            value={q}
            onChangeText={setQ}
            placeholder="Buscá tu barrio, partido o provincia"
            placeholderTextColor={colorsTheme.placeholder}
            autoFocus
            accessibilityLabel="Buscar zona"
          />
        </View>
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Text style={styles.empty}>No encontramos “{q}”. Probá con el partido o la provincia.</Text>}
          renderItem={({ item }) =>
            item.type === "header" ? (
              <View style={styles.header}>
                <Text style={styles.headerText}>{item.label}</Text>
                {item.region ? (
                  <Pressable onPress={() => pick(item.region!)} style={styles.regionBtn}>
                    <Text style={styles.regionBtnText}>Toda la zona</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <Pressable style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.terracotaLight }]} onPress={() => pick(item.value)}>
                <Text style={styles.rowText}>{item.label}</Text>
                {item.sub ? <Text style={styles.rowSub}>{item.sub}</Text> : null}
              </Pressable>
            )
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

/** Campo de formulario que abre el selector. */
export function ZoneField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.field} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${value || "sin elegir"}`}>
        <Icon name="location-outline" size={18} color={value ? palette.terracotaDark : colorsTheme.muted} />
        <Text style={[styles.fieldText, !value && { color: colorsTheme.placeholder }]} numberOfLines={1}>
          {value || "Elegí tu barrio, partido o provincia"}
        </Text>
        <Icon name="chevron-down" size={18} color={colorsTheme.muted} />
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <ZonePickerModal visible={open} onClose={() => setOpen(false)} onPick={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, backgroundColor: colorsTheme.bg, paddingHorizontal: 16, maxWidth: 520, width: "100%", alignSelf: "center" },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14 },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  // outlineWidth: en la web saca el recuadro de foco del navegador (la caja ya marca dónde se escribe)
  searchInput: { flex: 1, width: 0, paddingVertical: 12, color: colorsTheme.inputText, outlineWidth: 0 } as object,
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 18, paddingBottom: 6 },
  headerText: { fontFamily: fonts.title, fontSize: 16, color: palette.terracotaDark },
  regionBtn: { backgroundColor: palette.cacao, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  regionBtnText: { color: palette.crema, fontWeight: "800", fontSize: 12 },
  row: { paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colorsTheme.border, flexDirection: "row", justifyContent: "space-between", borderRadius: 8 },
  rowText: { color: colorsTheme.text, fontWeight: "600", fontSize: 15 },
  rowSub: { color: colorsTheme.muted, fontSize: 13 },
  empty: { color: colorsTheme.muted, textAlign: "center", marginTop: 24 },
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText },
  hint: { fontSize: 11, color: colorsTheme.muted },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  fieldText: { flex: 1, color: colorsTheme.inputText },
});
