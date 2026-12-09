// Consulta a un catsitter: servicio, fechas, cuántos michis y un mensaje.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../../src/components/Loading";
import { Options } from "../../../src/components/Choice";
import { DateField, todayISO } from "../../../src/components/DateField";
import { ZoneField } from "../../../src/components/ZonePicker";
import { SitterAvatar } from "../../../src/components/Sitter";
import { formStyles } from "../../../src/components/FormField";
import { colorsTheme, fonts, palette } from "../../../src/themes/colors";
import { formatPrice, SITTER_SERVICES, SitterService } from "../../../src/types/cat";
import { useAuth } from "../../../src/lib/auth";
import { createSitterRequest, getCatsitter } from "../../../src/lib/api";
import { useLoad } from "../../../src/lib/useLoad";

export default function ConsultSitter() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, loading: authLoading } = useAuth();
  const { data: sitter, error, loading, reload } = useLoad(() => getCatsitter(id), [id]);
  const [service, setService] = useState<SitterService | null>(null);
  const [start, setStart] = useState(todayISO(1));
  const [end, setEnd] = useState(todayISO(3));
  const [cats, setCats] = useState("1");
  const [zone, setZone] = useState(profile?.city ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (sitter && !service) setService(sitter.services[0]);
  }, [sitter, service]);
  // El perfil puede cargar después del primer render: completamos la zona cuando llega
  useEffect(() => {
    if (profile?.city) setZone((z) => z || profile.city!);
  }, [profile?.city]);

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading && !sitter) return <Loading />;
  if (error && !sitter) return <ErrorView message={error} onRetry={reload} />;
  if (!sitter) return <ErrorView message="Este catsitter no está disponible ahora" />;

  const first = sitter.displayName.split(" ")[0];
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/catsitters/${id}`));

  if (sent)
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", padding: 24, gap: 14 }]}>
        <Text style={styles.bigEmoji}>📨</Text>
        <Text style={[styles.title, { textAlign: "center" }]}>¡Consulta enviada!</Text>
        <Text style={styles.center}>
          Le avisamos a {first}. Cuando te responda te llega un aviso, y si acepta vas a ver su WhatsApp para coordinar
          los detalles y el pago.
        </Text>
        <Pressable style={formStyles.primaryBtn} onPress={() => router.replace("/consultas")}>
          <Text style={formStyles.primaryBtnText}>Ver mis consultas</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/catsitters")} style={{ alignSelf: "center" }}>
          <Text style={styles.link}>Seguir buscando</Text>
        </Pressable>
      </SafeAreaView>
    );

  const submit = async () => {
    const n = Number(cats);
    if (!service) return setErr("Elegí el servicio");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return setErr("Elegí las fechas");
    if (start < todayISO()) return setErr("La fecha de inicio ya pasó");
    if (end < start) return setErr("La fecha de fin tiene que ser después del inicio");
    if ((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000 > 120) return setErr("Como máximo 4 meses por consulta");
    if (!zone.trim()) return setErr("Contanos en qué zona está tu michi");
    if (message.trim().length < 10) return setErr(`Contale a ${first} sobre tu michi (al menos 10 letras)`);
    setErr("");
    setBusy(true);
    try {
      await createSitterRequest(profile.id, { sitterId: sitter.id, service, startDate: start, endDate: end, catsCount: n, zone, message });
      setSent(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const price = service === "alojamiento" ? sitter.priceNight : sitter.priceVisit;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <View style={styles.who}>
          <SitterAvatar uri={sitter.photoUrl} name={sitter.displayName} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Consultar a {first}</Text>
            <Text style={styles.muted}>Todavía no se comparte tu teléfono: solo si {first} acepta.</Text>
          </View>
        </View>

        <Text style={styles.label}>¿Qué necesitás?</Text>
        <View style={{ gap: 8 }}>
          {sitter.services.map((k) => (
            <Pressable
              key={k}
              onPress={() => setService(k)}
              style={[styles.option, service === k && styles.optionOn]}
              accessibilityRole="radio"
              accessibilityState={{ checked: service === k }}
              accessibilityLabel={SITTER_SERVICES[k].label}
            >
              <Text style={styles.optionEmoji}>{SITTER_SERVICES[k].emoji}</Text>
              <Text style={[styles.optionText, service === k && { color: "#fff" }]}>{SITTER_SERVICES[k].label}</Text>
            </Pressable>
          ))}
        </View>
        {price != null ? (
          <Text style={styles.priceHint}>
            Precio de referencia: {formatPrice(price)} {service === "alojamiento" ? "por noche" : "por visita"}
          </Text>
        ) : null}

        <Text style={styles.label}>¿Cuándo?</Text>
        <View style={styles.dates}>
          <DateField label="Desde" value={start} min={todayISO()} onChange={(v) => { setStart(v); if (v > end) setEnd(v); }} />
          <DateField label="Hasta" value={end} min={start} onChange={setEnd} />
        </View>

        <Text style={styles.label}>¿Cuántos michis?</Text>
        <Options<string>
          value={cats}
          options={[
            ["1", "1"],
            ["2", "2"],
            ["3", "3"],
            ["4", "4"],
            ["5", "5+"],
          ]}
          onChange={setCats}
        />
        {Number(cats) > sitter.maxCats ? (
          <Text style={styles.warn}>
            {first} cuida hasta {sitter.maxCats} {sitter.maxCats === 1 ? "michi" : "michis"} por vez: consultale igual.
          </Text>
        ) : null}

        <ZoneField label="¿Dónde está tu michi?" value={zone} onChange={setZone} />

        <Text style={styles.label}>Contale sobre tu michi</Text>
        <TextInput
          style={styles.input}
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={1000}
          placeholder="Ej: Es Luna, tiene 4 años, es mimosa pero tímida con desconocidos. Come balanceado 2 veces por día."
          placeholderTextColor={colorsTheme.placeholder}
          accessibilityLabel="Mensaje"
        />

        {err ? <Text style={formStyles.error}>{err}</Text> : null}
        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={submit} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{busy ? "Enviando…" : "Enviar consulta"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 48, maxWidth: 640, width: "100%", alignSelf: "center" },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  who: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 6 },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 13 },
  center: { color: colorsTheme.text, textAlign: "center", lineHeight: 21 },
  bigEmoji: { fontSize: 52, textAlign: "center" },
  label: { fontSize: 15, fontFamily: fonts.title, color: colorsTheme.text, marginTop: 10 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 14,
    padding: 12,
  },
  optionOn: { backgroundColor: palette.cacao, borderColor: palette.cacao },
  optionEmoji: { fontSize: 20 },
  optionText: { fontWeight: "800", color: colorsTheme.text },
  priceHint: { color: palette.terracotaDark, fontWeight: "700", fontSize: 13 },
  dates: { flexDirection: "row", gap: 10 },
  warn: { color: "#8A5A0B", fontSize: 13 },
  input: {
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 14,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
    color: colorsTheme.inputText,
  },
});
