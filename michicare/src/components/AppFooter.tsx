import { View, Text, StyleSheet } from "react-native";
import { colorsTheme } from "../themes/colors";

type Props = {
  text?: string;
};

export function AppFooter({ text = "Ayudando a michis a encontrar hogar desde 2026" }: Props) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { marginTop: 12, alignItems: "center" },
  footerText: { fontSize: 11, color: colorsTheme.muted },
});
