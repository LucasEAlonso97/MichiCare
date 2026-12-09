import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Loading } from "../src/components/Loading";
import { Icon } from "../src/components/Icon";
import { formStyles } from "../src/components/FormField";
import { colorsTheme, fonts } from "../src/themes/colors";
import { REPORT_REASON, ReportReason } from "../src/types/cat";
import { useAuth } from "../src/lib/auth";
import { reportContent } from "../src/lib/api";

const REASONS = Object.keys(REPORT_REASON) as ReportReason[];

export default function ReportScreen() {
  const { cat, shelter, sitter } = useLocalSearchParams<{ cat?: string; shelter?: string; sitter?: string }>();
  const { profile, loading } = useAuth();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  if (loading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const send = async () => {
    if (!reason) return setError("Elegí un motivo");
    if (reason === "otro" && details.trim().length < 10) return setError("Contanos un poco más qué pasa");
    setError("");
    setBusy(true);
    try {
      // Un catsitter se denuncia como perfil (columna shelter_id = perfil denunciado)
      await reportContent({ catId: cat, shelterId: cat ? undefined : (sitter ?? shelter) }, reason, details);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", padding: 24, gap: 14 }]}>
        <Text style={styles.bigEmoji}>🙏</Text>
        <Text style={styles.title}>Gracias por avisar</Text>
        <Text style={styles.text}>
          Vamos a revisar la publicación. Si no cumple las reglas de MichiCare, la sacamos. Tu denuncia es anónima para
          el refugio.
        </Text>
        <Pressable style={formStyles.primaryBtn} onPress={back}>
          <Text style={formStyles.primaryBtnText}>Volver</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <View style={styles.titleRow}>
          <Icon name="flag" size={22} color={colorsTheme.error} />
          <Text style={styles.title}>{cat ? "Denunciar publicación" : sitter ? "Denunciar catsitter" : "Denunciar refugio"}</Text>
        </View>
        <Text style={styles.muted}>Tu denuncia es anónima para el refugio. La revisa el equipo de MichiCare.</Text>

        <Text style={styles.label}>¿Qué pasa?</Text>
        {REASONS.map((r) => (
          <Pressable key={r} onPress={() => setReason(r)} style={[styles.option, reason === r && styles.optionOn]}>
            <View style={[styles.radio, reason === r && styles.radioOn]}>{reason === r ? <View style={styles.radioDot} /> : null}</View>
            <Text style={styles.optionText}>{REPORT_REASON[r]}</Text>
          </Pressable>
        ))}

        <Text style={styles.label}>Detalles {reason === "otro" ? "*" : "(opcional)"}</Text>
        <TextInput
          style={styles.input}
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={1000}
          placeholder="Contanos lo que viste (por ejemplo: me pidieron $20.000 por el gatito)"
          placeholderTextColor={colorsTheme.placeholder}
        />

        {error ? <Text style={formStyles.error}>{error}</Text> : null}
        <Pressable style={[styles.sendBtn, busy && { opacity: 0.6 }]} onPress={send} disabled={busy}>
          <Text style={styles.sendText}>{busy ? "Enviando…" : "Enviar denuncia"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  bigEmoji: { fontSize: 48, textAlign: "center" },
  text: { color: colorsTheme.text, lineHeight: 21, textAlign: "center" },
  muted: { color: colorsTheme.muted, fontSize: 13 },
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText, marginTop: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    padding: 14,
  },
  optionOn: { borderColor: colorsTheme.error, backgroundColor: colorsTheme.errorBg },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colorsTheme.border, alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: colorsTheme.error },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colorsTheme.error },
  optionText: { flex: 1, color: colorsTheme.text, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
    color: colorsTheme.inputText,
  },
  sendBtn: { backgroundColor: colorsTheme.error, borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 8 },
  sendText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
