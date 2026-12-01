import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { fonts, colorsTheme, palette } from "../../src/themes/colors";
import { FormField, formStyles } from "../../src/components/FormField";
import { useAuth } from "../../src/lib/auth";
import { Captcha, captchaEnabled } from "../../src/components/Captcha";

export default function ForgotPassword() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const send = async () => {
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Escribí el email con el que te registraste");
    if (captchaEnabled && !captchaToken) return setError("Esperá un segundito: estamos verificando que no seas un robot 🤖");
    setBusy(true);
    try {
      await sendPasswordReset(email, captchaToken);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setCaptchaReset((n) => n + 1); // cada token sirve una vez
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/auth/login"))}>
        <Text style={formStyles.link as object}>‹ Volver</Text>
      </Pressable>
      <Text style={styles.emoji}>🔑</Text>
      <Text style={styles.title}>Recuperar contraseña</Text>

      {sent ? (
        <View style={styles.card}>
          <Text style={styles.okTitle}>📬 ¡Listo! Revisá tu mail</Text>
          <Text style={styles.text}>
            Si {email.trim()} tiene una cuenta en MichiCare, te llega un link para elegir una contraseña nueva. Puede
            tardar unos minutos: fijate también en spam.
          </Text>
          <Pressable style={formStyles.primaryBtn} onPress={() => router.replace("/auth/login")}>
            <Text style={formStyles.primaryBtnText}>Volver a iniciar sesión</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.text}>Escribí tu email y te mandamos un link para elegir una contraseña nueva.</Text>
          <FormField
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            placeholder="tu@email.com"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            onSubmitEditing={send}
          />
          <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
          {error ? <Text style={formStyles.error}>{error}</Text> : null}
          <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={send} disabled={busy}>
            <Text style={formStyles.primaryBtnText}>{busy ? "Enviando…" : "Mandarme el link"}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, paddingTop: 32, gap: 12, backgroundColor: colorsTheme.bg },
  emoji: { fontSize: 48, textAlign: "center", marginTop: 12 },
  title: { fontSize: 26, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  card: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 16, gap: 12 },
  text: { color: colorsTheme.text, lineHeight: 21 },
  okTitle: { fontSize: 18, fontFamily: fonts.title, color: palette.salviaDark },
});
