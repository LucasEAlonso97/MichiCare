import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { FormField, formStyles } from "../../src/components/FormField";
import { Loading } from "../../src/components/Loading";
import { homeFor, useAuth } from "../../src/lib/auth";

/** Se llega desde el link del mail de "olvidé mi contraseña" (Supabase deja la sesión iniciada). */
export default function NewPassword() {
  const { session, profile, loading, updatePassword } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (loading) return <Loading text="Verificando el link…" />;

  if (!session) {
    return (
      <View style={[styles.container, { justifyContent: "center" }]}>
        <Text style={styles.emoji}>⏰</Text>
        <Text style={styles.title}>El link venció</Text>
        <Text style={[styles.text, { textAlign: "center" }]}>Los links duran poco por seguridad. Pedí uno nuevo.</Text>
        <Pressable style={formStyles.primaryBtn} onPress={() => router.replace("/auth/recuperar")}>
          <Text style={formStyles.primaryBtnText}>Pedir otro link</Text>
        </Pressable>
      </View>
    );
  }

  const save = async () => {
    setError("");
    if (pw.length < 6) return setError("La contraseña debe tener al menos 6 caracteres");
    if (pw !== pw2) return setError("Las contraseñas no coinciden");
    setBusy(true);
    try {
      await updatePassword(pw);
      router.replace(profile ? homeFor(profile.role) : "/");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.emoji}>🔐</Text>
      <Text style={styles.title}>Elegí tu contraseña nueva</Text>
      <View style={styles.card}>
        <FormField label="Contraseña nueva" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" placeholder="Mínimo 6 caracteres" />
        <FormField label="Repetila" value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="new-password" onSubmitEditing={save} />
        {error ? <Text style={formStyles.error}>{error}</Text> : null}
        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={save} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{busy ? "Guardando…" : "Guardar y entrar"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, paddingTop: 48, gap: 12, backgroundColor: colorsTheme.bg },
  emoji: { fontSize: 48, textAlign: "center" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  text: { color: colorsTheme.text, lineHeight: 21 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 16, gap: 12 },
});
