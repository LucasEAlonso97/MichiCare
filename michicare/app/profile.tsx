import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { FormField, formStyles } from "../src/components/FormField";
import { fonts, colorsTheme } from "../src/themes/colors";
import { useAuth } from "../src/lib/auth";
import { getMyContact, updateMyProfile } from "../src/lib/api";
import { useLoad } from "../src/lib/useLoad";

export default function ProfileScreen() {
  const { profile, loading: authLoading, refreshProfile, signOut, session } = useAuth();
  const { data: contact, error, loading, reload } = useLoad(
    () => (profile ? getMyContact(profile.id) : Promise.resolve(null)),
    [profile?.id]
  );

  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");
  const [needs, setNeeds] = useState("");
  const [alias, setAlias] = useState("");
  const [commitExtras, setCommitExtras] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Cargar valores una sola vez (no pisar lo que la persona está escribiendo al volver a la pantalla)
  useEffect(() => {
    if (!profile || !contact || initialized) return;
    setDisplayName(profile.displayName);
    setCity(profile.city ?? "");
    setDescription(profile.shelterDescription ?? "");
    setNeeds(profile.shelterNeeds ?? "");
    setAlias(profile.donationAlias ?? "");
    setCommitExtras(profile.adoptionCommitments ?? "");
    setPhone(contact.phone);
    setInstagram(contact.instagram);
    setInitialized(true);
  }, [profile, contact, initialized]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading || !initialized) return error ? <ErrorView message={error} onRetry={reload} /> : <Loading />;

  const isShelter = profile.role === "shelter";

  const save = async () => {
    setSaved(false);
    if (!displayName.trim() || !city.trim() || !phone.trim())
      return setFormError("Nombre, zona y teléfono son obligatorios");
    setFormError("");
    setBusy(true);
    try {
      await updateMyProfile(profile.id, {
        displayName,
        city,
        phone,
        instagram: isShelter ? instagram : "",
        shelterDescription: isShelter ? description : undefined,
        shelterNeeds: isShelter ? needs : undefined,
        donationAlias: isShelter ? alias : undefined,
        adoptionCommitments: isShelter ? commitExtras : undefined,
      });
      await refreshProfile();
      setSaved(true);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>‹ Volver</Text>
          </Pressable>
          <Text style={styles.title}>Mi perfil</Text>
          <Text style={styles.muted}>
            {isShelter ? "Cuenta de refugio" : "Cuenta de adoptante / tránsito"} · {session?.user.email}
          </Text>

          <View style={styles.card}>
            <FormField
              label={isShelter ? "Nombre del refugio *" : "Nombre *"}
              value={displayName}
              onChangeText={(v) => {
                setDisplayName(v);
                setSaved(false);
              }}
            />
            <FormField
              label="Ciudad / zona *"
              value={city}
              onChangeText={(v) => {
                setCity(v);
                setSaved(false);
              }}
            />
            {isShelter && (
              <FormField
                label="Sobre el refugio"
                value={description}
                onChangeText={(v) => {
                  setDescription(v);
                  setSaved(false);
                }}
                multiline
                style={{ minHeight: 80, textAlignVertical: "top" }}
                placeholder="Contá quiénes son, cómo trabajan, cómo se los puede ayudar..."
              />
            )}
          </View>

          {isShelter && (
            <>
              <Text style={styles.section}>Cómo ayudar 🧡</Text>
              <Text style={styles.muted}>Se muestra en tu página pública para que la gente sepa cómo darte una mano.</Text>
              <View style={styles.card}>
                <FormField
                  label="¿Qué necesitan hoy?"
                  value={needs}
                  onChangeText={(v) => {
                    setNeeds(v);
                    setSaved(false);
                  }}
                  multiline
                  style={{ minHeight: 80, textAlignVertical: "top" }}
                  placeholder={"Alimento para gatitos\nPiedras sanitarias\nTransporte a la veterinaria"}
                  hint="Una necesidad por línea."
                />
                <FormField
                  label="Alias / CBU para donar"
                  value={alias}
                  onChangeText={(v) => {
                    setAlias(v);
                    setSaved(false);
                  }}
                  autoCapitalize="none"
                  placeholder="patitas.felices.mp"
                />
              </View>
            </>
          )}

          {isShelter && (
            <>
              <Text style={styles.section}>Compromiso de adopción 🤝</Text>
              <Text style={styles.muted}>
                Quien se postula acepta los compromisos básicos de MichiCare (castración, redes, veterinario, no regalarlo,
                fotos de seguimiento). Acá podés sumar los tuyos.
              </Text>
              <View style={styles.card}>
                <FormField
                  label="Compromisos propios del refugio"
                  value={commitExtras}
                  onChangeText={(v) => {
                    setCommitExtras(v);
                    setSaved(false);
                  }}
                  multiline
                  style={{ minHeight: 80, textAlignVertical: "top" }}
                  placeholder={"Firmar el contrato de adopción en persona\nVisita de seguimiento al mes"}
                  hint="Uno por línea."
                />
              </View>
            </>
          )}

          <Text style={styles.section}>Contacto privado</Text>
          <Text style={styles.muted}>
            {isShelter
              ? "Solo lo ven los adoptantes cuyas solicitudes aceptes."
              : "Solo lo ven los refugios a los que les mandes una solicitud."}
          </Text>
          <View style={styles.card}>
            <FormField
              label="Teléfono / WhatsApp *"
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setSaved(false);
              }}
              keyboardType="phone-pad"
            />
            {isShelter && (
              <FormField
                label="Instagram"
                value={instagram}
                onChangeText={(v) => {
                  setInstagram(v);
                  setSaved(false);
                }}
                autoCapitalize="none"
                placeholder="@turefugio"
              />
            )}
          </View>

          {formError ? <Text style={formStyles.error}>{formError}</Text> : null}
          {saved ? <Text style={styles.ok}>✓ Cambios guardados</Text> : null}

          <Pressable
            style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]}
            onPress={save}
            disabled={busy}
          >
            <Text style={formStyles.primaryBtnText}>{busy ? "Guardando..." : "Guardar cambios"}</Text>
          </Pressable>

          <Pressable
            style={{ paddingVertical: 20 }}
            onPress={async () => {
              await signOut();
              router.replace("/auth/login");
            }}
          >
            <Text style={styles.logout}>Cerrar sesión</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 8 },
  section: { fontSize: 15, fontWeight: "800", color: colorsTheme.text, marginTop: 8 },
  muted: { color: colorsTheme.muted, fontSize: 12 },
  card: {
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    gap: 12,
  },
  ok: { color: colorsTheme.success, fontWeight: "700" },
  logout: { color: colorsTheme.error, fontWeight: "700", textAlign: "center" },
});
