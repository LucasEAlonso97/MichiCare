import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { fonts, colorsTheme } from "../../src/themes/colors";
import { FormField, formStyles } from "../../src/components/FormField";
import { homeFor, useAuth } from "../../src/lib/auth";
import { UserRole } from "../../src/types/cat";

export default function Register() {
  const { signUp } = useAuth();
  const [role, setRole] = useState<UserRole>("user");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const isShelter = role === "shelter";

  const handleRegister = async () => {
    setError("");
    if (!displayName.trim() || !city.trim() || !phone.trim() || !email.trim() || !password)
      return setError("Completá todos los campos obligatorios (*)");
    if (password.length < 6) return setError("La contraseña debe tener al menos 6 caracteres");

    setBusy(true);
    try {
      const res = await signUp({
        role,
        displayName,
        city,
        phone,
        instagram: isShelter ? instagram : "",
        email,
        password,
      });
      if (res === "confirm_email") setNeedsConfirm(true);
      else router.replace(homeFor(res.role));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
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
              ["user", "Quiero adoptar / transitar"],
              ["shelter", "Soy un refugio"],
            ] as [UserRole, string][]
          ).map(([r, label]) => (
            <Pressable key={r} onPress={() => setRole(r)} style={[styles.tab, role === r && styles.tabActive]}>
              <Text style={[styles.tabText, role === r && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.card}>
          <FormField
            label={isShelter ? "Nombre del refugio *" : "Nombre *"}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={isShelter ? "Ej: Refugio Patitas" : "Tu nombre"}
          />
          <FormField
            label="Ciudad / zona *"
            value={city}
            onChangeText={setCity}
            placeholder="Ej: Palermo, CABA"
          />
          <FormField
            label="Teléfono / WhatsApp *"
            value={phone}
            onChangeText={setPhone}
            placeholder="Ej: 11 2345 6789"
            keyboardType="phone-pad"
            hint={
              isShelter
                ? "Solo lo ven los adoptantes cuyas solicitudes aceptes."
                : "Solo lo ven los refugios a los que les mandes una solicitud."
            }
          />
          {isShelter && (
            <FormField
              label="Instagram"
              value={instagram}
              onChangeText={setInstagram}
              placeholder="@turefugio"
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
  container: { flexGrow: 1, padding: 16, paddingTop: 48, backgroundColor: colorsTheme.bg },
  title: { fontSize: 26, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  subtitle: { color: colorsTheme.muted, textAlign: "center", marginTop: 6, marginBottom: 16 },
  tabs: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 10, alignItems: "center" },
  tabActive: { backgroundColor: colorsTheme.primary },
  tabText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13, textAlign: "center" },
  tabTextActive: { color: "#fff" },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    gap: 12,
  },
});
