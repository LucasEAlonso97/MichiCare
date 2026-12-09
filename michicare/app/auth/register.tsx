import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { ZoneField } from "../../src/components/ZonePicker";
import { FormField, formStyles } from "../../src/components/FormField";
import { homeFor, useAuth } from "../../src/lib/auth";
import { UserRole } from "../../src/types/cat";
import { Captcha, captchaEnabled } from "../../src/components/Captcha";

export default function Register() {
  const { signUp } = useAuth();
  // /auth/register?tipo=catsitter (o refugio) llega con esa opción elegida
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const [role, setRole] = useState<UserRole>(tipo === "catsitter" ? "catsitter" : tipo === "refugio" ? "shelter" : "user");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const isShelter = role === "shelter";
  const isSitter = role === "catsitter";

  const handleRegister = async () => {
    setError("");
    if (!displayName.trim() || !city.trim() || !phone.trim() || !email.trim() || !password)
      return setError("Completá todos los campos obligatorios (*)");
    if (password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres");
    if (!accepted) return setError("Para crear tu cuenta tenés que aceptar los términos y la política de privacidad");
    if (captchaEnabled && !captchaToken) return setError("Esperá un segundito: estamos verificando que no seas un robot 🤖");

    setBusy(true);
    try {
      const res = await signUp({
        role,
        displayName,
        city,
        phone,
        instagram: isShelter || isSitter ? instagram : "",
        email,
        password,
        captchaToken,
      });
      if (res === "confirm_email") setNeedsConfirm(true);
      else router.replace("/");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setCaptchaReset((n) => n + 1); // cada token sirve una vez
    }
  };

  if (needsConfirm) {
    return (
      <View style={[styles.container, { justifyContent: "center", gap: 16 }]}>
        <Text style={styles.title}>¡Casi listo! 📬</Text>
        <Text style={styles.subtitle}>
          Te mandamos un correo a {email.trim()}. Confirmalo y después iniciá sesión.
        </Text>
        <Pressable onPress={() => router.replace("/auth/login")} style={formStyles.primaryBtn}>
          <Text style={formStyles.primaryBtnText}>Ir a iniciar sesión</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Crear cuenta</Text>
        <Text style={styles.subtitle}>¿Cómo vas a usar MichiCare?</Text>

        <View style={styles.tabs}>
          {(
            [
              ["user", "Adoptar o transitar"],
              ["shelter", "Soy refugio"],
              ["catsitter", "Soy catsitter"],
            ] as [UserRole, string][]
          ).map(([r, label]) => (
            <Pressable key={r} onPress={() => setRole(r)} style={[styles.tab, role === r && styles.tabActive]}>
              <Text style={[styles.tabText, role === r && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {isSitter ? (
          <Text style={styles.sitterNote}>
            🐱 Ofrecé tus servicios de cuidado de gatos: vos ponés tu precio y tu zona, y los clientes te consultan por
            acá. MichiCare es gratis y no cobra comisión.
          </Text>
        ) : null}

        <View style={styles.card}>
          <FormField
            label={isShelter ? "Nombre del refugio *" : "Nombre *"}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={isShelter ? "Ej: Refugio Patitas" : "Tu nombre"}
          />
          <ZoneField label="Zona *" value={city} onChange={setCity} />
          <FormField
            label="Teléfono / WhatsApp *"
            value={phone}
            onChangeText={setPhone}
            placeholder="Ej: 11 2345 6789"
            keyboardType="phone-pad"
            hint={
              isShelter
                ? "Solo lo ven los adoptantes cuyas solicitudes aceptes."
                : isSitter
                  ? "Solo lo ven los clientes cuyas consultas aceptes."
                  : "Solo lo ven los refugios a los que les mandes una solicitud."
            }
          />
          {(isShelter || isSitter) && (
            <FormField
              label="Instagram"
              value={instagram}
              onChangeText={setInstagram}
              placeholder={isSitter ? "@tucuenta" : "@turefugio"}
              autoCapitalize="none"
            />
          )}
          <FormField
            label="Correo electrónico *"
            value={email}
            onChangeText={setEmail}
            placeholder={isShelter ? "refugio@email.com" : "tu@email.com"}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <FormField
            label="Contraseña *"
            value={password}
            onChangeText={setPassword}
            placeholder="Mínimo 6 caracteres"
            secureTextEntry
            autoComplete="new-password"
          />

          <Pressable
            onPress={() => setAccepted(!accepted)}
            style={styles.termsRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
          >
            <View style={[styles.checkbox, accepted && styles.checkboxOn]}>
              {accepted ? <Text style={styles.checkmark}>✓</Text> : null}
            </View>
            <Text style={styles.termsText}>
              Soy mayor de 18 años y acepto los{" "}
              <Text style={styles.termsLink} onPress={() => router.push("/terminos")}>
                términos y condiciones
              </Text>{" "}
              y la{" "}
              <Text style={styles.termsLink} onPress={() => router.push("/privacidad")}>
                política de privacidad
              </Text>
              .
            </Text>
          </Pressable>

          <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
          {error ? <Text style={formStyles.error}>{error}</Text> : null}

          <Pressable
            onPress={handleRegister}
            disabled={busy}
            style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]}
          >
            <Text style={formStyles.primaryBtnText}>{busy ? "Creando cuenta..." : "Crear cuenta"}</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/auth/login"))}
          style={{ paddingVertical: 18 }}
        >
          <Text style={formStyles.link}>Ya tengo cuenta</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sitterNote: {
    backgroundColor: "#FFF3D6",
    borderRadius: 14,
    padding: 12,
    color: "#3E2C23",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  container: { flexGrow: 1, padding: 16, paddingTop: 48, backgroundColor: colorsTheme.bg },
  title: { fontSize: 26, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  subtitle: { color: colorsTheme.muted, textAlign: "center", marginTop: 6, marginBottom: 16 },
  tabs: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 10, alignItems: "center" },
  tabActive: { backgroundColor: colorsTheme.primary },
  tabText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13, textAlign: "center" },
  tabTextActive: { color: "#fff" },
  termsRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colorsTheme.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: colorsTheme.primary },
  checkmark: { color: "#fff", fontWeight: "900", fontSize: 13 },
  termsText: { flex: 1, color: colorsTheme.text, fontSize: 13, lineHeight: 19 },
  termsLink: { color: colorsTheme.primary, fontWeight: "800", textDecorationLine: "underline" },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    gap: 12,
  },
});
