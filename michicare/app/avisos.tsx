// Avisos por zona: la persona elige zonas y qué busca, y le avisamos cuando se publica un michi que coincide.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { Icon } from "../src/components/Icon";
import { CheckRow, ChoiceChip, Options } from "../src/components/Choice";
import { formStyles } from "../src/components/FormField";
import { colorsTheme, fonts, palette } from "../src/themes/colors";
import { useAuth } from "../src/lib/auth";
import { CatAlert, deleteMyAlert, getMyAlert, listZones, saveMyAlert } from "../src/lib/api";
import { useLoad } from "../src/lib/useLoad";

const EMPTY: CatAlert = {
  active: true,
  zones: [],
  lookingFor: "ambos",
  needsCats: false,
  needsDogs: false,
  needsKids: false,
  onlyUrgent: false,
};

export default function AlertsScreen() {
  const { profile, loading: authLoading } = useAuth();
  const userId = profile?.id;
  const { data, error, loading, reload } = useLoad(
    async () => (userId ? { alert: await getMyAlert(userId), zones: await listZones() } : null),
    [userId]
  );
  const [form, setForm] = useState<CatAlert>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data?.alert) setForm(data.alert);
  }, [data?.alert]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const existing = data?.alert ?? null;
  // Zonas para elegir: las de los refugios + las que ya tenía elegidas
  const zones = [...new Set([...(data?.zones ?? []), ...form.zones])];
  const set = <K extends keyof CatAlert>(k: K, v: CatAlert[K]) => {
    setMsg("");
    setForm((f) => ({ ...f, [k]: v }));
  };
  const toggleZone = (z: string) => set("zones", form.zones.includes(z) ? form.zones.filter((x) => x !== z) : [...form.zones, z]);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const save = async (active = true) => {
    setBusy(true);
    setErr("");
    try {
      await saveMyAlert(profile.id, { ...form, active });
      setForm((f) => ({ ...f, active }));
      setMsg(active ? "¡Listo! Te vamos a avisar en la campanita 🔔" : "Pausaste los avisos");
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
      await deleteMyAlert(profile.id);
      setForm(EMPTY);
      setMsg("Borraste tus avisos");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const summary =
    (form.zones.length ? form.zones.join(", ") : "cualquier zona") +
    " · " +
    (form.lookingFor === "ambos" ? "adopción o tránsito" : form.lookingFor === "adopcion" ? "adopción" : "tránsito") +
    (form.onlyUrgent ? " · solo urgentes" : "");

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>🔔</Text>
          <Text style={styles.title}>Avisame de michis nuevos</Text>
          <Text style={styles.heroText}>
            Cuando un refugio publique un michi que coincida, te llega un aviso. También si alguno pasa a urgente.
          </Text>
        </View>

        {existing ? (
          <View style={[styles.status, !existing.active && styles.statusPaused]}>
            <Icon name={existing.active ? "notifications" : "notifications-off-outline"} size={18} color={existing.active ? palette.salviaDark : colorsTheme.muted} />
            <Text style={styles.statusText}>{existing.active ? "Avisos activos" : "Avisos en pausa"}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>¿En qué zonas?</Text>
        <Text style={styles.muted}>Si no elegís ninguna, te avisamos de todas.</Text>
        {zones.length ? (
          <View style={styles.wrap}>
            {zones.map((z) => (
              <ChoiceChip key={z} label={z} icon="location-outline" active={form.zones.includes(z)} onPress={() => toggleZone(z)} />
            ))}
          </View>
        ) : (
          <Text style={styles.muted}>Todavía no hay refugios con michis publicados: te avisamos de cualquier zona.</Text>
        )}

        <Text style={styles.label}>¿Qué buscás?</Text>
        <Options
          value={form.lookingFor}
          options={[
            ["ambos", "Cualquiera"],
            ["adopcion", "Adoptar"],
            ["transito", "Transitar"],
          ]}
          onChange={(v) => set("lookingFor", v)}
        />

        <Text style={styles.label}>En tu casa hay…</Text>
        <Text style={styles.muted}>Así solo te avisamos de michis que se lleven bien con ellos.</Text>
        <CheckRow label="🐱 Otros gatos" value={form.needsCats} onChange={(v) => set("needsCats", v)} />
        <CheckRow label="🐶 Perros" value={form.needsDogs} onChange={(v) => set("needsDogs", v)} />
        <CheckRow label="🧒 Niños o niñas" value={form.needsKids} onChange={(v) => set("needsKids", v)} />

        <Text style={styles.label}>Otros</Text>
        <CheckRow
          label="Solo los urgentes"
          hint="Menos avisos: solo cuando un michi necesita casa ya"
          value={form.onlyUrgent}
          onChange={(v) => set("onlyUrgent", v)}
        />

        <View style={styles.preview}>
          <Text style={styles.previewLabel}>Te vamos a avisar de:</Text>
          <Text style={styles.previewText}>{summary}</Text>
        </View>

        {err ? <Text style={formStyles.error}>{err}</Text> : null}
        {msg ? <Text style={styles.ok}>{msg}</Text> : null}

        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={() => save(true)} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{existing?.active ? "Guardar cambios" : "Activar avisos"}</Text>
        </Pressable>
        {existing ? (
          <View style={styles.secondaryRow}>
            {existing.active ? (
              <Pressable style={styles.secondary} onPress={() => save(false)} disabled={busy}>
                <Text style={styles.secondaryText}>Pausar</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.secondary} onPress={remove} disabled={busy}>
              <Text style={[styles.secondaryText, { color: colorsTheme.error }]}>Borrar avisos</Text>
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
  hero: { backgroundColor: palette.mielLight, borderRadius: 22, padding: 18, alignItems: "center", gap: 6, marginTop: 8 },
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
  label: { fontSize: 15, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  muted: { color: colorsTheme.muted, fontSize: 13, marginTop: -6 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  preview: { backgroundColor: colorsTheme.card, borderRadius: 14, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 4, marginTop: 8 },
  previewLabel: { color: colorsTheme.muted, fontSize: 12, fontWeight: "700" },
  previewText: { color: colorsTheme.text, fontWeight: "700" },
  ok: { color: palette.salviaDark, fontWeight: "800", textAlign: "center" },
  secondaryRow: { flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 4 },
  secondary: { paddingVertical: 10 },
  secondaryText: { color: colorsTheme.tabText, fontWeight: "800" },
});
