// El catsitter arma su perfil: foto, presentación, zonas, servicios y precios.
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { ErrorView, Loading } from "../../src/components/Loading";
import { Icon } from "../../src/components/Icon";
import { CheckRow, ChoiceChip, Options } from "../../src/components/Choice";
import { ZonePickerModal } from "../../src/components/ZonePicker";
import { SitterAvatar } from "../../src/components/Sitter";
import { formStyles } from "../../src/components/FormField";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { SITTER_SERVICE_KEYS, SITTER_SERVICES, SitterProfileInput, SitterService } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { getMySitterProfile, saveMySitterProfile } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

const EMPTY: SitterProfileInput = {
  active: true,
  bio: "",
  experience: "",
  photoUrl: null,
  zones: [],
  services: [],
  priceVisit: null,
  priceNight: null,
  priceNotes: "",
  maxCats: 3,
};

const toNumber = (t: string) => {
  const n = parseInt(t.replace(/\D/g, ""), 10);
  return Number.isNaN(n) ? null : n;
};

export default function SitterProfileEditor() {
  const { profile } = useAuth();
  const uid = profile!.id;
  const { data, error, loading, reload } = useLoad(() => getMySitterProfile(uid), [uid]);
  const [form, setForm] = useState<SitterProfileInput>(EMPTY);
  const [newPhoto, setNewPhoto] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data) setForm(data);
    else if (profile?.city && !loading) setForm((f) => (f.zones.length ? f : { ...f, zones: [profile.city!] }));
  }, [data, loading, profile?.city]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const set = <K extends keyof SitterProfileInput>(k: K, v: SitterProfileInput[K]) => {
    setMsg("");
    setForm((f) => ({ ...f, [k]: v }));
  };
  const toggleService = (s: SitterService) =>
    set("services", form.services.includes(s) ? form.services.filter((x) => x !== s) : [...form.services, s]);
  const needsVisitPrice = form.services.some((s) => s !== "alojamiento");
  const needsNightPrice = form.services.includes("alojamiento");

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled) {
      setNewPhoto(res.assets[0].uri);
      setMsg("");
    }
  };

  const save = async () => {
    if (!form.services.length) return setErr("Elegí al menos un servicio");
    if (!form.zones.length) return setErr("Elegí al menos una zona donde trabajás");
    if (form.bio.trim().length < 20) return setErr("Contá un poco más sobre vos (al menos 20 letras): es lo primero que leen");
    setErr("");
    setBusy(true);
    try {
      await saveMySitterProfile(uid, form, newPhoto);
      setNewPhoto(null);
      setMsg(profile?.verified ? "¡Guardado! Tu perfil ya está actualizado ✓" : "¡Guardado! Lo revisamos y te avisamos cuando esté visible ✓");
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
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/catsitter"))}>
          <Text style={styles.link}>‹ Panel</Text>
        </Pressable>
        <Text style={styles.title}>Mi perfil de catsitter</Text>

        <Pressable style={styles.photoRow} onPress={pickPhoto} accessibilityLabel="Elegir foto de perfil">
          {newPhoto ? (
            <Image source={{ uri: newPhoto }} style={styles.photo} />
          ) : (
            <SitterAvatar uri={form.photoUrl} name={profile?.displayName ?? ""} size={84} />
          )}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.photoTitle}>{form.photoUrl || newPhoto ? "Cambiar foto" : "Agregá una foto tuya"}</Text>
            <Text style={styles.muted}>Una foto de tu cara (¡mejor si es con un michi!) genera mucha más confianza.</Text>
          </View>
          <Icon name="camera-outline" size={24} color={palette.terracotaDark} />
        </Pressable>

        <CheckRow
          label="Estoy tomando clientes"
          hint={form.active ? "Aparecés en la búsqueda" : "En pausa: no aparecés en la búsqueda"}
          value={form.active}
          onChange={(v) => set("active", v)}
        />

        <Text style={styles.label}>Sobre vos *</Text>
        <TextInput
          style={[styles.input, { minHeight: 100 }]}
          value={form.bio}
          onChangeText={(v) => set("bio", v)}
          multiline
          maxLength={1000}
          placeholder="Ej: Soy Sol, amo los gatos y tengo dos. Cuido michis hace 5 años; mando fotos y videos en cada visita."
          placeholderTextColor={colorsTheme.placeholder}
          accessibilityLabel="Sobre vos"
        />

        <Text style={styles.label}>Experiencia (opcional)</Text>
        <TextInput
          style={[styles.input, { minHeight: 70 }]}
          value={form.experience}
          onChangeText={(v) => set("experience", v)}
          multiline
          maxLength={600}
          placeholder="Ej: voluntaria en un refugio, curso de primeros auxilios felinos, manejo de gatos diabéticos"
          placeholderTextColor={colorsTheme.placeholder}
        />

        <Text style={styles.label}>Servicios que ofrecés *</Text>
        {SITTER_SERVICE_KEYS.map((s) => (
          <CheckRow
            key={s}
            label={`${SITTER_SERVICES[s].emoji} ${SITTER_SERVICES[s].label}`}
            hint={SITTER_SERVICES[s].hint}
            value={form.services.includes(s)}
            onChange={() => toggleService(s)}
          />
        ))}

        <Text style={styles.label}>¿En qué zonas trabajás? *</Text>
        <Text style={styles.muted}>Podés elegir barrios o una zona entera (como “CABA”).</Text>
        <View style={styles.wrap}>
          {form.zones.map((z) => (
            <ChoiceChip key={z} label={`${z}  ✕`} icon="location" active onPress={() => set("zones", form.zones.filter((x) => x !== z))} />
          ))}
          <ChoiceChip label="Agregar zona" icon="add" active={false} onPress={() => setPicker(true)} />
        </View>
        <ZonePickerModal
          visible={picker}
          regions
          title="Agregar zona"
          onClose={() => setPicker(false)}
          onPick={(z) => !form.zones.includes(z) && set("zones", [...form.zones, z].slice(0, 20))}
        />

        <Text style={styles.label}>Precios</Text>
        <Text style={styles.muted}>Lo arreglás directo con cada cliente: MichiCare no cobra comisión.</Text>
        {needsVisitPrice ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Por visita</Text>
            <Text style={styles.currency}>$</Text>
            <TextInput
              style={[styles.input, styles.priceInput]}
              value={form.priceVisit == null ? "" : String(form.priceVisit)}
              onChangeText={(v) => set("priceVisit", toNumber(v))}
              keyboardType="number-pad"
              placeholder="8000"
              placeholderTextColor={colorsTheme.placeholder}
              accessibilityLabel="Precio por visita"
            />
          </View>
        ) : null}
        {needsNightPrice ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Por noche</Text>
            <Text style={styles.currency}>$</Text>
            <TextInput
              style={[styles.input, styles.priceInput]}
              value={form.priceNight == null ? "" : String(form.priceNight)}
              onChangeText={(v) => set("priceNight", toNumber(v))}
              keyboardType="number-pad"
              placeholder="12000"
              placeholderTextColor={colorsTheme.placeholder}
              accessibilityLabel="Precio por noche"
            />
          </View>
        ) : null}
        <TextInput
          style={styles.input}
          value={form.priceNotes}
          onChangeText={(v) => set("priceNotes", v)}
          maxLength={200}
          placeholder="Notas (ej: 2 visitas por día con descuento, recargo en feriados)"
          placeholderTextColor={colorsTheme.placeholder}
        />

        <Text style={styles.label}>¿Hasta cuántos michis por cuidado?</Text>
        <Options<string>
          value={String(Math.min(form.maxCats, 5))}
          options={[
            ["1", "1"],
            ["2", "2"],
            ["3", "3"],
            ["4", "4"],
            ["5", "5 o más"],
          ]}
          onChange={(v) => set("maxCats", Number(v))}
        />

        {err ? <Text style={formStyles.error}>{err}</Text> : null}
        {msg ? <Text style={styles.ok}>{msg}</Text> : null}
        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={save} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{busy ? "Guardando…" : "Guardar perfil"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 13, lineHeight: 18 },
  label: { fontSize: 15, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 18,
    padding: 12,
  },
  photo: { width: 84, height: 84, borderRadius: 42 },
  photoTitle: { fontWeight: "800", color: colorsTheme.text },
  input: {
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    padding: 12,
    color: colorsTheme.inputText,
    textAlignVertical: "top",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  priceLabel: { width: 80, fontWeight: "700", color: colorsTheme.text },
  currency: { fontWeight: "800", color: colorsTheme.text },
  priceInput: { flex: 1, width: 0 },
  ok: { color: palette.salviaDark, fontWeight: "800", textAlign: "center" },
});
