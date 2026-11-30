import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { ErrorView, Loading } from "../../src/components/Loading";
import { PawRain } from "../../src/components/PawRain";
import { fonts, colorsTheme, palette } from "../../src/themes/colors";
import { HEALTH_KIND, HealthKind, HealthRecord } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { addFollowup, addHealth, deleteHealth, getCat, listFollowups, listHealth } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";
import { addMonthsISO, daysUntil, formatAR, parseAR, relativeDays, todayISO } from "../../src/lib/dates";
import { Icon } from "../../src/components/Icon";

const LOGO = require("../../src/assets/logo.png");
const KINDS = Object.keys(HEALTH_KIND) as HealthKind[];
const NEXT_OPTIONS: [number | null, string][] = [
  [null, "Sin próxima"],
  [1, "1 mes"],
  [3, "3 meses"],
  [6, "6 meses"],
  [12, "1 año"],
];

/** Libreta sanitaria + seguimiento post-adopción. La ven el refugio y, si fue adoptado, su familia. */
export default function CareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, loading: authLoading } = useAuth();
  const { data, error, loading, reload } = useLoad(async () => {
    const [cat, health, followups] = await Promise.all([getCat(id), listHealth(id), listFollowups(id)]);
    return { cat, health, followups };
  }, [id]);

  // Formulario de la libreta
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<HealthKind>("vacuna");
  const [title, setTitle] = useState("");
  const [doneText, setDoneText] = useState(formatAR(todayISO()));
  const [nextMonths, setNextMonths] = useState<number | null>(12);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  // Seguimiento
  const [fuUri, setFuUri] = useState<string | null>(null);
  const [fuMsg, setFuMsg] = useState("");
  const [fuBusy, setFuBusy] = useState(false);
  const [fuError, setFuError] = useState("");
  const [celebrate, setCelebrate] = useState(false);

  const upcoming = useMemo(() => {
    const latestByKind = new Map<HealthKind, HealthRecord>();
    for (const h of data?.health ?? []) if (!latestByKind.has(h.kind)) latestByKind.set(h.kind, h);
    return [...latestByKind.values()]
      .filter((h) => h.nextDue)
      .sort((a, b) => a.nextDue!.localeCompare(b.nextDue!));
  }, [data]);

  if (authLoading || loading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;
  const cat = data?.cat;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;

  const isShelter = cat.shelterId === profile.shelterId;
  const isAdopter = cat.status === "adoptado" && cat.adopterId === profile.id;
  if (!isShelter && !isAdopter)
    return <ErrorView message="La libreta solo la ven el refugio y la familia de este michi." />;

  const adopted = cat.status === "adoptado";
  const a = cat.sex === "hembra" ? "a" : "o";
  const daysHome = cat.adoptedAt ? Math.floor((Date.now() - cat.adoptedAt) / 86_400_000) : 0;

  const pickKind = (k: HealthKind) => {
    setKind(k);
    setNextMonths(HEALTH_KIND[k].defaultMonths);
  };

  const saveHealth = async () => {
    const doneOn = parseAR(doneText);
    if (!doneOn) return setFormError("Poné la fecha como DD/MM/AAAA");
    setFormError("");
    setBusy(true);
    try {
      await addHealth({
        catId: cat.id,
        kind,
        title: title || HEALTH_KIND[kind].label,
        doneOn,
        nextDue: nextMonths ? addMonthsISO(doneOn, nextMonths) : null,
        notes,
      });
      setShowForm(false);
      setTitle("");
      setNotes("");
      setDoneText(formatAR(todayISO()));
      await reload();
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pickFollowupPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (!res.canceled) setFuUri(res.assets[0].uri);
  };

  const sendFollowup = async () => {
    if (!fuUri) return;
    setFuBusy(true);
    setFuError("");
    try {
      await addFollowup(profile.id, cat.id, fuUri, fuMsg);
      setFuUri(null);
      setFuMsg("");
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 3000);
      await reload();
    } catch (e) {
      setFuError((e as Error).message);
    } finally {
      setFuBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {celebrate ? <PawRain /> : null}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>

        {/* Encabezado */}
        <View style={styles.hero}>
          {cat.photos[0] ? (
            <Image source={{ uri: cat.photos[0] }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarEmpty]}>
              <Image source={LOGO} style={{ width: 44, height: 37 }} resizeMode="contain" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Cuidado de {cat.name}</Text>
            <Text style={styles.heroSub}>
              {adopted
                ? `🏡 En casa hace ${daysHome === 0 ? "menos de un día" : `${daysHome} ${daysHome === 1 ? "día" : "días"}`}`
                : "Libreta sanitaria"}
            </Text>
          </View>
        </View>

        {/* Próximos */}
        <Text style={styles.section}>Próximos 🔔</Text>
        {upcoming.length ? (
          upcoming.map((h) => {
            const d = daysUntil(h.nextDue!);
            const soon = d <= 14;
            return (
              <View key={h.id} style={[styles.upcoming, soon && styles.upcomingSoon]}>
                <Text style={styles.upIcon}>{HEALTH_KIND[h.kind].icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.upTitle}>{h.title || HEALTH_KIND[h.kind].label}</Text>
                  <Text style={styles.muted}>{formatAR(h.nextDue!)}</Text>
                </View>
                <Text style={[styles.upWhen, d < 0 && { color: colorsTheme.error }]}>
                  {d < 0 ? `vencida ${relativeDays(d)}` : relativeDays(d)}
                </Text>
              </View>
            );
          })
        ) : (
          <Text style={styles.muted}>Nada pendiente. Cuando cargues una vacuna con próxima dosis, aparece acá y te avisamos 🔔.</Text>
        )}

        {/* Libreta */}
        <View style={styles.sectionRow}>
          <Text style={styles.section}>Libreta sanitaria 🩺</Text>
          {!showForm ? (
            <Pressable style={styles.addBtn} onPress={() => setShowForm(true)}>
              <Text style={styles.addBtnText}>+ Agregar</Text>
            </Pressable>
          ) : null}
        </View>

        {showForm ? (
          <View style={styles.form}>
            <View style={styles.chips}>
              {KINDS.map((k) => (
                <Pressable key={k} onPress={() => pickKind(k)} style={[styles.chip, kind === k && styles.chipActive]}>
                  <Text style={[styles.chipText, kind === k && styles.chipTextActive]}>
                    {HEALTH_KIND[k].icon} {HEALTH_KIND[k].label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Detalle</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={HEALTH_KIND[kind].placeholder}
              placeholderTextColor={colorsTheme.placeholder}
            />
            <Text style={styles.label}>Fecha (DD/MM/AAAA)</Text>
            <TextInput style={styles.input} value={doneText} onChangeText={setDoneText} keyboardType="numbers-and-punctuation" />
            <Text style={styles.label}>Próxima dosis / control</Text>
            <View style={styles.chips}>
              {NEXT_OPTIONS.map(([m, label]) => (
                <Pressable key={label} onPress={() => setNextMonths(m)} style={[styles.chip, nextMonths === m && styles.chipActive]}>
                  <Text style={[styles.chipText, nextMonths === m && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {nextMonths && parseAR(doneText) ? (
              <Text style={styles.muted}>Te avisamos 2 semanas antes del {formatAR(addMonthsISO(parseAR(doneText)!, nextMonths))}.</Text>
            ) : null}
            <Text style={styles.label}>Notas</Text>
            <TextInput
              style={[styles.input, { minHeight: 60, textAlignVertical: "top" }]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Veterinaria, lote, peso…"
              placeholderTextColor={colorsTheme.placeholder}
            />
            {formError ? <Text style={styles.error}>{formError}</Text> : null}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Pressable style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => setShowForm(false)}>
                <Text style={styles.secondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable style={[styles.primaryBtn, { flex: 2 }, busy && { opacity: 0.6 }]} onPress={saveHealth} disabled={busy}>
                <Text style={styles.primaryText}>{busy ? "Guardando…" : "Guardar"}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {data!.health.length ? (
          data!.health.map((h) => (
            <View key={h.id} style={styles.record}>
              <Text style={styles.upIcon}>{HEALTH_KIND[h.kind].icon}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.upTitle}>{h.title || HEALTH_KIND[h.kind].label}</Text>
                <Text style={styles.muted}>
                  {formatAR(h.doneOn)}
                  {h.nextDue ? ` · próxima ${formatAR(h.nextDue)}` : ""}
                </Text>
                {h.notes ? <Text style={styles.notes}>{h.notes}</Text> : null}
              </View>
              {confirmDelete === h.id ? (
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text
                    style={styles.danger}
                    onPress={async () => {
                      await deleteHealth(h.id).catch(() => {});
                      setConfirmDelete(null);
                      reload();
                    }}
                  >
                    Borrar
                  </Text>
                  <Text style={styles.muted} onPress={() => setConfirmDelete(null)}>
                    No
                  </Text>
                </View>
              ) : (
                <Text style={styles.muted} onPress={() => setConfirmDelete(h.id)} accessibilityLabel="Borrar registro">
                  ✕
                </Text>
              )}
            </View>
          ))
        ) : !showForm ? (
          <Text style={styles.muted}>Todavía no hay registros. Empezá cargando sus vacunas.</Text>
        ) : null}

        {/* Seguimiento */}
        <Text style={styles.section}>Seguimiento 📸</Text>
        {!adopted ? (
          <Text style={styles.muted}>
            Cuando {cat.name} sea adoptad{a}, acá vas a ver las fotos que mande su familia (les pedimos una a los 7, 30 y 90 días).
          </Text>
        ) : null}

        {isAdopter ? (
          <View style={styles.form}>
            <Text style={styles.upTitle}>¿Cómo está {cat.name}? Contale al refugio 🧡</Text>
            {fuUri ? (
              <Image source={{ uri: fuUri }} style={styles.fuPreview} />
            ) : (
              <Pressable style={styles.pickBtn} onPress={pickFollowupPhoto}>
                <Text style={styles.pickText}>📷 Elegir una foto</Text>
              </Pressable>
            )}
            {fuUri ? (
              <>
                <TextInput
                  style={[styles.input, { minHeight: 60, textAlignVertical: "top" }]}
                  value={fuMsg}
                  onChangeText={setFuMsg}
                  multiline
                  placeholder={`Ej: ¡${cat.name} ya es el rey del sillón!`}
                  placeholderTextColor={colorsTheme.placeholder}
                />
                {fuError ? <Text style={styles.error}>{fuError}</Text> : null}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => setFuUri(null)}>
                    <Text style={styles.secondaryText}>Cambiar</Text>
                  </Pressable>
                  <Pressable style={[styles.primaryBtn, { flex: 2 }, fuBusy && { opacity: 0.6 }]} onPress={sendFollowup} disabled={fuBusy}>
                    <Text style={styles.primaryText}>{fuBusy ? "Subiendo…" : "Enviar al refugio"}</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        {data!.followups.map((f) => (
          <View key={f.id} style={styles.fuCard}>
            <Image source={{ uri: f.photoUrl }} style={styles.fuPhoto} resizeMode="cover" />
            <View style={{ padding: 12, gap: 6 }}>
              {f.message ? <Text style={styles.fuMsg}>“{f.message}”</Text> : null}
              <Text style={styles.muted}>{new Date(f.createdAt).toLocaleDateString("es-AR")}</Text>
              {isShelter ? (
                <Pressable style={styles.storyBtn} onPress={() => router.push(`/story/${cat.id}?followup=${f.id}`)}>
                  <Icon name="logo-instagram" size={17} color={colorsTheme.text} />
                  <Text style={styles.storyText}>Compartir “Así está hoy”</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
        {adopted && !data!.followups.length && isShelter ? (
          <Text style={styles.muted}>Todavía no llegaron fotos. Le vamos a pedir una a su familia a los 7, 30 y 90 días.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  hero: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colorsTheme.accentLight, borderRadius: 22, padding: 14 },
  avatar: { width: 72, height: 72, borderRadius: 36 },
  avatarEmpty: { backgroundColor: palette.crema, alignItems: "center", justifyContent: "center" },
  heroTitle: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text },
  heroSub: { color: palette.salviaDark, fontWeight: "700", marginTop: 2 },
  section: { fontSize: 18, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 12 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  muted: { color: colorsTheme.muted, fontSize: 13 },
  upcoming: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 16,
    padding: 12,
  },
  upcomingSoon: { borderColor: palette.miel, backgroundColor: palette.mielLight },
  upIcon: { fontSize: 24 },
  upTitle: { fontWeight: "800", color: colorsTheme.text },
  upWhen: { fontWeight: "800", color: colorsTheme.primaryDark },
  addBtn: { backgroundColor: colorsTheme.primary, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  addBtnText: { color: "#fff", fontWeight: "800" },
  form: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderColor: colorsTheme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colorsTheme.bg },
  chipActive: { backgroundColor: colorsTheme.primary, borderColor: colorsTheme.primary },
  chipText: { fontSize: 13, fontWeight: "700", color: colorsTheme.tabText },
  chipTextActive: { color: "#fff" },
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.bg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colorsTheme.inputText,
  },
  error: { color: colorsTheme.error },
  danger: { color: colorsTheme.error, fontWeight: "800" },
  primaryBtn: { backgroundColor: colorsTheme.primary, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  primaryText: { color: "#fff", fontWeight: "800" },
  secondaryBtn: { borderWidth: 1, borderColor: colorsTheme.border, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  secondaryText: { color: colorsTheme.tabText, fontWeight: "700" },
  record: { flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 10, borderBottomWidth: 1, borderColor: colorsTheme.border },
  notes: { color: colorsTheme.text, fontSize: 13 },
  pickBtn: { borderWidth: 2, borderStyle: "dashed", borderColor: colorsTheme.primary, borderRadius: 14, paddingVertical: 22, alignItems: "center", backgroundColor: colorsTheme.primaryLight },
  pickText: { color: colorsTheme.primaryDark, fontWeight: "800" },
  fuPreview: { width: "100%", height: 240, borderRadius: 14 },
  fuCard: { backgroundColor: colorsTheme.card, borderRadius: 20, borderWidth: 1, borderColor: colorsTheme.border, overflow: "hidden" },
  fuPhoto: { width: "100%", height: 260 },
  fuMsg: { color: colorsTheme.text, fontSize: 15, fontStyle: "italic" },
  storyBtn: { backgroundColor: palette.miel, borderRadius: 12, paddingVertical: 10, marginTop: 4, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  storyText: { color: colorsTheme.text, fontWeight: "800" },
});
