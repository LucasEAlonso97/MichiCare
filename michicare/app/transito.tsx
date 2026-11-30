// "Ofrecerme como tránsito": la persona cuenta qué puede ofrecer y los refugios verificados le pueden pedir ayuda.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { Icon } from "../src/components/Icon";
import { CheckRow, Options } from "../src/components/Choice";
import { formStyles } from "../src/components/FormField";
import { colorsTheme, fonts, palette } from "../src/themes/colors";
import { useAuth } from "../src/lib/auth";
import { deleteMyFosterHome, FOSTER_DURATION, FosterDuration, FosterHome, getMyFosterHome, saveMyFosterHome } from "../src/lib/api";
import { useLoad } from "../src/lib/useLoad";

const EMPTY: FosterHome = {
  active: true,
  capacity: 1,
  duration: "semanas",
  hasCats: false,
  hasDogs: false,
  hasKids: false,
  kittens: false,
  specialCare: false,
  notes: "",
};

export default function FosterScreen() {
  const { profile, loading: authLoading } = useAuth();
  const userId = profile?.id;
  const { data, error, loading, reload } = useLoad(async () => (userId ? { home: await getMyFosterHome(userId) } : null), [userId]);
  const [form, setForm] = useState<FosterHome>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data?.home) setForm(data.home);
  }, [data?.home]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const existing = data?.home ?? null;
  const set = <K extends keyof FosterHome>(k: K, v: FosterHome[K]) => {
    setMsg("");
    setForm((f) => ({ ...f, [k]: v }));
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const save = async (active = true) => {
    setBusy(true);
    setErr("");
    try {
      await saveMyFosterHome(profile.id, { ...form, active });
      setForm((f) => ({ ...f, active }));
      setMsg(active ? "¡Gracias! Ya figurás como hogar de tránsito 🧡" : "Listo, por ahora no te van a pedir tránsito");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteMyFosterHome(profile.id);
      setForm(EMPTY);
      setMsg("Te diste de baja como hogar de tránsito");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>🏠</Text>
          <Text style={styles.title}>Ofrecerme como tránsito</Text>
          <Text style={styles.heroText}>
            Un tránsito cuida a un michi en su casa hasta que encuentra familia. El refugio sigue a cargo (y suele cubrir
            comida y veterinario). Cuando tengan uno que te encaje, te escriben por acá.
          </Text>
        </View>

        {existing ? (
          <View style={[styles.status, !existing.active && styles.statusPaused]}>
            <Icon name={existing.active ? "home" : "pause-circle-outline"} size={18} color={existing.active ? palette.salviaDark : colorsTheme.muted} />
            <Text style={styles.statusText}>{existing.active ? "Estás disponible" : "En pausa"}</Text>
          </View>
        ) : null}

        <View style={styles.privacy}>
          <Icon name="lock-closed-outline" size={18} color={palette.cacao} />
          <Text style={styles.privacyText}>
            Solo los refugios verificados ven tu nombre, tu zona ({profile.city || "sin completar"}) y estas respuestas. Tu
            teléfono no: si te piden tránsito, te llega un aviso y vos decidís si postularte.
          </Text>
        </View>
        {!profile.city ? (
          <Pressable onPress={() => router.push("/profile")}>
            <Text style={styles.link}>Completá tu zona en tu perfil para que te encuentren ›</Text>
          </Pressable>
        ) : null}

        <Text style={styles.label}>¿Cuántos michis a la vez?</Text>
        <Options<string>
          value={String(Math.min(form.capacity, 3))}
          options={[
            ["1", "1"],
            ["2", "2"],
            ["3", "3 o más"],
          ]}
          onChange={(v) => set("capacity", Number(v))}
        />

        <Text style={styles.label}>¿Por cuánto tiempo?</Text>
        <Options<FosterDuration>
          value={form.duration}
          options={Object.entries(FOSTER_DURATION) as [FosterDuration, string][]}
          onChange={(v) => set("duration", v)}
        />

        <Text style={styles.label}>En tu casa hay…</Text>
        <CheckRow label="🐱 Otros gatos" value={form.hasCats} onChange={(v) => set("hasCats", v)} />
        <CheckRow label="🐶 Perros" value={form.hasDogs} onChange={(v) => set("hasDogs", v)} />
        <CheckRow label="🧒 Niños o niñas" value={form.hasKids} onChange={(v) => set("hasKids", v)} />

        <Text style={styles.label}>Puedo con…</Text>
        <CheckRow
          label="🍼 Bebés"
          hint="Mamadera y cuidados cada pocas horas"
          value={form.kittens}
          onChange={(v) => set("kittens", v)}
        />
        <CheckRow
          label="💊 Cuidados especiales"
          hint="Dar medicación, curaciones o recuperación de una cirugía"
          value={form.specialCare}
          onChange={(v) => set("specialCare", v)}
        />

        <Text style={styles.label}>Algo más (opcional)</Text>
        <TextInput
          style={styles.input}
          value={form.notes}
          onChangeText={(v) => set("notes", v)}
          multiline
          maxLength={500}
          placeholder="Ej: tengo un cuarto libre, trabajo desde casa, ventanas con red"
          placeholderTextColor={colorsTheme.placeholder}
        />

        {err ? <Text style={formStyles.error}>{err}</Text> : null}
        {msg ? <Text style={styles.ok}>{msg}</Text> : null}

        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={() => save(true)} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{existing?.active ? "Guardar cambios" : existing ? "Volver a estar disponible" : "Ofrecerme"}</Text>
        </Pressable>
        {existing ? (
          <View style={styles.secondaryRow}>
            {existing.active ? (
              <Pressable style={styles.secondary} onPress={() => save(false)} disabled={busy}>
                <Text style={styles.secondaryText}>Pausar por ahora</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.secondary} onPress={remove} disabled={busy}>
              <Text style={[styles.secondaryText, { color: colorsTheme.error }]}>Darme de baja</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  hero: { backgroundColor: palette.salviaLight, borderRadius: 22, padding: 18, alignItems: "center", gap: 6, marginTop: 8 },
  heroEmoji: { fontSize: 40 },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text, textAlign: "center" },
  heroText: { color: colorsTheme.text, textAlign: "center", lineHeight: 20 },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "center",
    backgroundColor: palette.salviaLight,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  statusPaused: { backgroundColor: colorsTheme.tabBg },
  statusText: { fontWeight: "800", color: colorsTheme.text },
  privacy: { flexDirection: "row", gap: 10, backgroundColor: palette.mielLight, borderRadius: 14, padding: 12, alignItems: "flex-start" },
  privacyText: { flex: 1, color: colorsTheme.text, fontSize: 13, lineHeight: 19 },
  label: { fontSize: 15, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  input: {
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    padding: 12,
    minHeight: 80,
    textAlignVertical: "top",
    color: colorsTheme.text,
  },
  ok: { color: palette.salviaDark, fontWeight: "800", textAlign: "center" },
  secondaryRow: { flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 4 },
  secondary: { paddingVertical: 10 },
  secondaryText: { color: colorsTheme.tabText, fontWeight: "800" },
});
