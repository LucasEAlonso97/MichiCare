import { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorBoundaryProps, Stack } from "expo-router";
import { useFonts } from "expo-font";
import {
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from "@expo-google-fonts/fredoka";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthProvider } from "../src/lib/auth";
import { colorsTheme, fonts } from "../src/themes/colors";
import { initErrorReporting, reportError } from "../src/lib/errors";

initErrorReporting();

/** Si una pantalla se rompe, en vez de pantalla en blanco mostramos esto (y avisamos a Sentry). */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportError(error, "pantalla"), [error]);
  return (
    <View style={styles.errorWrap}>
      <Text style={styles.errorEmoji}>🙀</Text>
      <Text style={styles.errorTitle}>Uy, algo se rompió</Text>
      <Text style={styles.errorText}>Ya nos llegó el aviso. Probá de nuevo; si sigue pasando, volvé en un rato.</Text>
      <Pressable style={styles.errorButton} onPress={retry}>
        <Text style={styles.errorButtonText}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  // Si las fuentes tardan, la app igual arranca con la letra del sistema.
  useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, ...Ionicons.font });

  return (
    <AuthProvider>
      {Platform.OS === "web" ? (
        // En la web la app se ve con ancho de celular, centrada, también en la compu.
        <View style={styles.webOuter}>
          <View style={styles.webInner}>
            <Stack screenOptions={{ headerShown: false }} />
          </View>
        </View>
      ) : (
        <Stack screenOptions={{ headerShown: false }} />
      )}
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  errorWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12, backgroundColor: colorsTheme.bg },
  errorEmoji: { fontSize: 56 },
  errorTitle: { fontFamily: fonts.title, fontSize: 24, color: colorsTheme.text, textAlign: "center" },
  errorText: { color: colorsTheme.muted, textAlign: "center", lineHeight: 20 },
  errorButton: { marginTop: 8, backgroundColor: colorsTheme.primary, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 999 },
  errorButtonText: { color: "#fff", fontWeight: "800" },
  webOuter: { flex: 1, backgroundColor: colorsTheme.webOuter, alignItems: "center" },
  webInner: {
    flex: 1,
    width: "100%",
    maxWidth: 520,
    backgroundColor: colorsTheme.bg,
    overflow: "hidden",
  },
});
