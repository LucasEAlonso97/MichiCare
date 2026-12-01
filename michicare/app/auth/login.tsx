import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { AppFooter } from "../../src/components/AppFooter";
import { FormField, formStyles } from "../../src/components/FormField";
import { homeFor, useAuth } from "../../src/lib/auth";
import { Captcha, captchaEnabled } from "../../src/components/Captcha";

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const handleLogin = async () => {
    setError("");
    if (!email.trim() || !password) return setError("Por favor completá todos los campos");
    if (captchaEnabled && !captchaToken) return setError("Esperá un segundito: estamos verificando que no seas un robot 🤖");
    setBusy(true);
    try {
      await signIn(email, password, captchaToken);
      router.replace("/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setCaptchaReset((n) => n + 1); // cada token sirve una vez
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.logoWrap}>
            <Image source={require("../../src/assets/logo.png")} style={styles.logoImg} resizeMode="contain" />
          </View>
          <Text style={styles.title}>MichiCare</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Iniciar sesión</Text>
          <Text style={styles.cardDesc}>Refugios y adoptantes entran por acá</Text>

          <View style={{ gap: 12 }}>
            <FormField
              label="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              placeholder="tu@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <FormField
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              placeholder="********"
              secureTextEntry
              autoComplete="password"
              onSubmitEditing={handleLogin}
            />

            <Pressable onPress={() => router.push("/auth/recuperar")} style={{ alignSelf: "flex-end" }}>
              <Text style={styles.forgot}>¿Olvidaste tu contraseña?</Text>
            </Pressable>

            <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
            {error ? <Text style={formStyles.error}>{error}</Text> : null}

            <Pressable
              onPress={handleLogin}
              disabled={busy}
              style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]}
            >
              <Text style={formStyles.primaryBtnText}>{busy ? "Ingresando..." : "Ingresar"}</Text>
            </Pressable>
          </View>
        </View>

        <Pressable onPress={() => router.push("/auth/register")} style={styles.registerBtn}>
          <Text style={styles.registerText}>
            ¿No tenés cuenta? <Text style={{ fontWeight: "800" }}>Registrate</Text>
          </Text>
        </Pressable>

        <AppFooter />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
    backgroundColor: colorsTheme.bg,
  },
  header: { alignItems: "center", paddingTop: 24, paddingBottom: 18, gap: 10 },
  logoWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colorsTheme.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoImg: { width: 84, height: 70 },
  title: { fontSize: 28, fontFamily: fonts.title, color: colorsTheme.text },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colorsTheme.border,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: colorsTheme.text, textAlign: "center" },
  cardDesc: { fontSize: 12, color: colorsTheme.muted, textAlign: "center", marginTop: 6, marginBottom: 14 },
  forgot: { color: colorsTheme.primary, fontWeight: "700", fontSize: 13 },
  registerBtn: { paddingVertical: 18, alignItems: "center" },
  registerText: { color: colorsTheme.primary },
});
