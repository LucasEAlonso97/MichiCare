import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colorsTheme } from "../themes/colors";

export function Loading({ text }: { text?: string }) {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colorsTheme.primary} size="large" />
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.error}>{message}</Text>
      {onRetry ? (
        <Text style={styles.retry} onPress={onRetry}>
          Reintentar
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12, backgroundColor: colorsTheme.bg },
  text: { color: colorsTheme.muted },
  error: { color: colorsTheme.error, textAlign: "center" },
  retry: { color: colorsTheme.primary, fontWeight: "700" },
});
