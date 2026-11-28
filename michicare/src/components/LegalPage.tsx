import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { colorsTheme, fonts } from "../themes/colors";
import { LegalSection } from "../legal/texts";
import { LEGAL } from "../legal/info";

export function LegalPage({ title, sections, other }: { title: string; sections: LegalSection[]; other: { label: string; href: "/terminos" | "/privacidad" } }) {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.updated}>Última actualización: {LEGAL.actualizado}</Text>
        {sections.map((s, i) => (
          <View key={s.title} style={styles.section}>
            <Text style={styles.h2}>
              {i + 1}. {s.title}
            </Text>
            {s.body.map((p) => (
              <Text key={p.slice(0, 40)} style={styles.p}>
                {p}
              </Text>
            ))}
          </View>
        ))}
        <Pressable onPress={() => router.replace(other.href)} style={{ marginTop: 16 }}>
          <Text style={styles.link}>Ver {other.label} ›</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 20, paddingBottom: 48, gap: 6 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 26, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  updated: { color: colorsTheme.muted, fontSize: 12, marginBottom: 8 },
  section: { gap: 6, marginTop: 12 },
  h2: { fontSize: 17, fontFamily: fonts.title, color: colorsTheme.text },
  p: { color: colorsTheme.text, lineHeight: 22, fontSize: 15 },
});
