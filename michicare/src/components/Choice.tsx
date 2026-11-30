// Piezas de formulario: chips para elegir, filas con tilde y selector de opciones.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, IconName } from "./Icon";
import { colorsTheme, palette } from "../themes/colors";

export function ChoiceChip({ label, active, onPress, icon }: { label: string; active: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
    >
      {icon ? <Icon name={icon} size={14} color={active ? palette.crema : colorsTheme.tabText} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function CheckRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[styles.row, value && styles.rowOn]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
    >
      <View style={[styles.box, value && styles.boxOn]}>{value ? <Icon name="checkmark" size={16} color="#fff" /> : null}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowText}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export function Options<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[styles.segment, value === k && styles.segmentActive]} accessibilityState={{ selected: value === k }}>
          <Text style={[styles.segmentText, value === k && styles.segmentTextActive]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: palette.cacao, borderColor: palette.cacao },
  chipText: { fontSize: 13, color: colorsTheme.tabText, fontWeight: "700" },
  chipTextActive: { color: palette.crema },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    padding: 12,
  },
  rowOn: { borderColor: palette.salvia, backgroundColor: palette.salviaLight },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colorsTheme.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colorsTheme.card,
  },
  boxOn: { backgroundColor: palette.salviaDark, borderColor: palette.salviaDark },
  rowText: { color: colorsTheme.text, fontWeight: "700" },
  hint: { color: colorsTheme.muted, fontSize: 12 },
  segmented: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 14, padding: 4 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: "center" },
  segmentActive: { backgroundColor: palette.cacao },
  segmentText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  segmentTextActive: { color: palette.crema },
});
