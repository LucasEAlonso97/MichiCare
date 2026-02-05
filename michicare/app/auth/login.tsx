import { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { authTheme } from "../../src/themes/auth";
import { AppFooter } from "../../src/components/AppFooter";

type UserRole = "user" | "shelter";

export default function Login() {
  const [selectedRole, setSelectedRole] = useState<UserRole>("user");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const primaryLabel = useMemo(
    () => (selectedRole === "user" ? "Ingresar como Usuario" : "Ingresar como Refugio"),
    [selectedRole]
  );

  const handleLogin = () => {
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Por favor completa todos los campos");
      return;
    }

    if (selectedRole === "shelter") router.replace("/shelter");
    else router.replace("/user");
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoWrap}>
          <Text style={styles.logoEmoji}>🐱</Text>
        </View>

        <Text style={styles.title}>MichiCare</Text>
        <Text style={styles.subtitle}>
          Encuentra a tu compañero perfecto o ayuda a los michis a encontrar hogar
        </Text>
      </View>

      {/* Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Iniciar Sesión</Text>
        <Text style={styles.cardDesc}>Selecciona tu tipo de cuenta</Text>

        {/* Tabs */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setSelectedRole("user")}
            style={[styles.tab, selectedRole === "user" && styles.tabActive]}
          >
            <Text style={[styles.tabText, selectedRole === "user" && styles.tabTextActive]}>
              Usuario
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSelectedRole("shelter")}
            style={[styles.tab, selectedRole === "shelter" && styles.tabActive]}
          >
            <Text style={[styles.tabText, selectedRole === "shelter" && styles.tabTextActive]}>
              Refugio
            </Text>
          </Pressable>
        </View>

        {/* Form */}
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>
            {selectedRole === "user" ? "Correo electrónico" : "Correo del refugio"}
          </Text>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={selectedRole === "user" ? "tu@email.com" : "refugio@email.com"}
            placeholderTextColor={authTheme.placeholder}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="********"
            placeholderTextColor={authTheme.placeholder}
            secureTextEntry
            style={styles.input}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable onPress={handleLogin} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
          </Pressable>
        </View>
      </View>

      {/* Footer global */}
      <AppFooter />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
    backgroundColor: authTheme.bg,
  },

  header: { alignItems: "center", paddingTop: 24, paddingBottom: 18, gap: 10 },
  logoWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: authTheme.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  logoEmoji: { fontSize: 44 },
  title: { fontSize: 28, fontWeight: "800", color: authTheme.text },
  subtitle: { textAlign: "center", color: authTheme.muted, maxWidth: 320, lineHeight: 18 },

  card: {
    backgroundColor: authTheme.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: authTheme.border,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: authTheme.text, textAlign: "center" },
  cardDesc: { fontSize: 12, color: authTheme.muted, textAlign: "center", marginTop: 6, marginBottom: 14 },

  tabs: { flexDirection: "row", backgroundColor: authTheme.tabBg, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabActive: { backgroundColor: authTheme.primary },
  tabText: { fontWeight: "700", color: authTheme.tabText },
  tabTextActive: { color: authTheme.card },

  label: { fontSize: 12, fontWeight: "700", color: authTheme.tabText },
  input: {
    borderWidth: 1,
    borderColor: authTheme.border,
    backgroundColor: authTheme.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: authTheme.inputText,
  },

  error: { color: authTheme.error, fontSize: 12 },

  primaryBtn: {
    marginTop: 6,
    backgroundColor: authTheme.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: authTheme.card, fontWeight: "800" },
});
