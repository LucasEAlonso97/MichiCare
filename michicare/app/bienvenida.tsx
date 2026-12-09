import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fonts, colorsTheme, palette } from "../src/themes/colors";

export const WELCOME_KEY = "michicare:welcomeSeen";

const STEPS = [
  {
    emoji: "🏠",
    bg: palette.terracotaLight,
    title: "Los refugios publican",
    body: "Cada michi tiene su ficha con fotos, salud y carácter. Los refugios marcan quién necesita hogar con más urgencia.",
  },
  {
    emoji: "🔥",
    bg: palette.mielLight,
    title: "Primero, los urgentes",
    body: "No es una vidriera: los que más lo necesitan aparecen primero. Y sin filtro por edad, porque los adultos también merecen familia.",
  },
  {
    emoji: "🧡",
    bg: palette.salviaLight,
    title: "Vos te postulás",
    body: "Pedí adoptar o dar tránsito con un formulario corto. Cuando el refugio acepta, ves su contacto para coordinar.",
  },
];

async function finish(to: "/auth/register" | "/auth/login" | "/catsitters") {
  try {
    await AsyncStorage.setItem(WELCOME_KEY, "1");
  } catch {}
  router.replace(to);
}

export default function Welcome() {
  return (
    <ScrollView style={{ backgroundColor: colorsTheme.bg }} contentContainerStyle={styles.container}>
      <View style={styles.logoWrap}>
        <Image source={require("../src/assets/logo.png")} style={{ width: 84, height: 70 }} resizeMode="contain" />
      </View>
      <Text style={styles.title}>Bienvenidx a MichiCare</Text>
      <Text style={styles.subtitle}>Conectamos refugios con personas que quieren adoptar o transitar. 🐾</Text>

      <View style={{ gap: 12, marginTop: 8 }}>
        {STEPS.map((s, i) => (
          <View key={s.title} style={[styles.step, { backgroundColor: s.bg }]}>
            <Text style={styles.stepEmoji}>{s.emoji}</Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.stepTitle}>
                {i + 1}. {s.title}
              </Text>
              <Text style={styles.stepBody}>{s.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable style={styles.sitters} onPress={() => finish("/catsitters")} accessibilityRole="button">
        <Text style={styles.sittersEmoji}>🐱🧳</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.sittersTitle}>¿Buscás catsitter?</Text>
          <Text style={styles.sittersText}>Catsitters verificados y con reseñas, para cuando te vas de viaje.</Text>
        </View>
        <Text style={styles.sittersArrow}>›</Text>
      </Pressable>

      <Pressable style={styles.primary} onPress={() => finish("/auth/register")}>
        <Text style={styles.primaryText}>Crear cuenta</Text>
      </Pressable>
      <Pressable style={{ paddingVertical: 12 }} onPress={() => finish("/auth/login")}>
        <Text style={styles.link}>Ya tengo cuenta</Text>
      </Pressable>
      <Text style={styles.legal}>
        <Text onPress={() => router.push("/terminos")}>Términos</Text> ·{" "}
        <Text onPress={() => router.push("/privacidad")}>Privacidad</Text>
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sitters: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 18,
    padding: 14,
    marginTop: 14,
  },
  sittersEmoji: { fontSize: 28 },
  sittersTitle: { fontWeight: "800", color: colorsTheme.text, fontSize: 15 },
  sittersText: { color: colorsTheme.muted, fontSize: 13, lineHeight: 18 },
  sittersArrow: { fontSize: 26, color: colorsTheme.primary, fontWeight: "800" },
  container: { padding: 20, paddingTop: 40, gap: 10, paddingBottom: 40 },
  logoWrap: {
    alignSelf: "center",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: palette.terracotaLight,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 28, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center", marginTop: 8 },
  subtitle: { fontSize: 15, color: colorsTheme.muted, textAlign: "center", lineHeight: 21 },
  step: { flexDirection: "row", gap: 12, padding: 16, borderRadius: 20, alignItems: "flex-start" },
  stepEmoji: { fontSize: 30 },
  stepTitle: { fontSize: 16, fontWeight: "800", color: colorsTheme.text },
  stepBody: { fontSize: 14, color: colorsTheme.text, lineHeight: 20 },
  primary: { backgroundColor: colorsTheme.primary, borderRadius: 16, paddingVertical: 16, alignItems: "center", marginTop: 14 },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  link: { color: colorsTheme.primary, fontWeight: "700", textAlign: "center" },
  legal: { color: colorsTheme.muted, fontSize: 12, textAlign: "center", textDecorationLine: "underline" },
});
