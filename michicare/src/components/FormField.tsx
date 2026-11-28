import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { colorsTheme } from "../themes/colors";

type Props = TextInputProps & { label: string; hint?: string };

export function FormField({ label, hint, style, ...input }: Props) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colorsTheme.placeholder} style={[styles.input, style]} {...input} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export const formStyles = StyleSheet.create({
  primaryBtn: {
    marginTop: 6,
    backgroundColor: colorsTheme.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: "#fff", fontWeight: "800" },
  error: { color: colorsTheme.error, fontSize: 13 },
  link: { color: colorsTheme.primary, fontWeight: "700", textAlign: "center" },
});

const styles = StyleSheet.create({
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText },
  hint: { fontSize: 11, color: colorsTheme.muted },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colorsTheme.inputText,
  },
});
