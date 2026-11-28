import { Platform, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { AuthProvider } from "../src/lib/auth";
import { colorsTheme } from "../src/themes/colors";

export default function RootLayout() {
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
  webOuter: { flex: 1, backgroundColor: colorsTheme.webOuter, alignItems: "center" },
  webInner: {
    flex: 1,
    width: "100%",
    maxWidth: 520,
    backgroundColor: colorsTheme.bg,
    overflow: "hidden",
  },
});
