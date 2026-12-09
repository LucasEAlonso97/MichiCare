// Campo de fecha: en la web usa el calendario del navegador (en el celu abre el selector nativo).
// Valor en formato AAAA-MM-DD.
import { createElement } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { colorsTheme } from "../themes/colors";

export function todayISO(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const tz = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function DateField({ label, value, onChange, min }: { label: string; value: string; onChange: (v: string) => void; min?: string }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === "web" ? (
        createElement("input", {
          type: "date",
          value,
          min,
          "aria-label": label,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value),
          style: {
            border: `1px solid ${colorsTheme.border}`,
            borderRadius: 12,
            padding: "11px 10px",
            fontSize: 15,
            backgroundColor: colorsTheme.card,
            color: colorsTheme.inputText,
            fontFamily: "inherit",
            width: "100%",
            boxSizing: "border-box",
          },
        })
      ) : (
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder="AAAA-MM-DD"
          placeholderTextColor={colorsTheme.placeholder}
          accessibilityLabel={label}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 12,
    padding: 11,
    backgroundColor: colorsTheme.card,
    color: colorsTheme.inputText,
  },
});
