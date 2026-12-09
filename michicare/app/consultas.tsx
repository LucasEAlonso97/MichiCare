// Mis consultas a catsitters (lado del cliente): estado, WhatsApp al aceptar, cancelar y reseñar.
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../src/components/Loading";
import { ContactLinks } from "../src/components/ContactLinks";
import { Icon } from "../src/components/Icon";
import { colorsTheme, fonts, palette } from "../src/themes/colors";
import { Contact, formatDateRange, SITTER_SERVICES, SITTER_STATUS_LABEL, SitterRequest } from "../src/types/cat";
import { useAuth } from "../src/lib/auth";
import { addSitterReview, listContacts, listMySitterRequests, setSitterRequestStatus } from "../src/lib/api";
import { todayISO } from "../src/components/DateField";
import { useLoad } from "../src/lib/useLoad";

function ReviewBox({ req, onDone }: { req: SitterRequest; onDone: () => void }) {
  const { profile } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async () => {
    if (!rating) return setErr("Elegí de 1 a 5 estrellas");
    setBusy(true);
    setErr("");
    try {
      await addSitterReview(profile!.id, req, rating, comment);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.reviewBox}>
      <Text style={styles.reviewTitle}>¿Cómo te fue con {req.sitterName?.split(" ")[0]}?</Text>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => setRating(i)} hitSlop={6} accessibilityLabel={`${i} estrellas`}>
            <Icon name={rating >= i ? "star" : "star-outline"} size={32} color="#E0A526" />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={styles.input}
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={600}
        placeholder="Contá cómo fue el cuidado (opcional, ayuda mucho a otras personas)"
        placeholderTextColor={colorsTheme.placeholder}
        accessibilityLabel="Comentario de la reseña"
      />
      {err ? <Text style={styles.error}>{err}</Text> : null}
      <Pressable style={[styles.btn, busy && { opacity: 0.6 }]} onPress={send} disabled={busy}>
        <Text style={styles.btnText}>{busy ? "Enviando…" : "Publicar reseña"}</Text>
      </Pressable>
    </View>
  );
}

export default function MySitterRequests() {
  const { profile, loading: authLoading } = useAuth();
  const uid = profile?.id;
  const { data, error, loading, reload, setData } = useLoad(async () => {
    if (!uid) return null;
    const requests = await listMySitterRequests(uid);
    const contacts: Record<string, Contact> = await listContacts(
      requests.filter((r) => r.status === "aceptada").map((r) => r.sitterId)
    ).catch(() => ({}));
    return { requests, contacts };
  }, [uid]);
  const [err, setErr] = useState("");

  if (authLoading) return <Loading />;
  if (!profile) return <Redirect href="/auth/login" />;
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const today = todayISO();
  const cancel = async (r: SitterRequest) => {
    setErr("");
    try {
      await setSitterRequestStatus(r.id, "cancelada");
      setData({ ...data!, requests: data!.requests.map((x) => (x.id === r.id ? { ...x, status: "cancelada" } : x)) });
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={data?.requests ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48, maxWidth: 640, width: "100%", alignSelf: "center" }}
        ListHeaderComponent={
          <View style={{ gap: 8 }}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
              <Text style={styles.link}>‹ Volver</Text>
            </Pressable>
            <Text style={styles.title}>Mis consultas a catsitters</Text>
            {err ? <Text style={styles.error}>{err}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🐱</Text>
            <Text style={styles.center}>Todavía no consultaste a ningún catsitter.</Text>
            <Pressable onPress={() => router.push("/catsitters")}>
              <Text style={styles.link}>Buscar catsitters ›</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item: r }) => {
          const contact = data?.contacts[r.sitterId];
          const canReview = r.status === "aceptada" && r.startDate <= today && !r.reviewed;
          return (
            <View style={styles.card}>
              <View style={styles.top}>
                <Pressable onPress={() => router.push(`/catsitters/${r.sitterId}`)} style={{ flexShrink: 1 }}>
                  <Text style={styles.name}>{r.sitterName ?? "Catsitter"} ›</Text>
                </Pressable>
                <Text
                  style={[
                    styles.badge,
                    r.status === "aceptada" ? styles.badgeOk : r.status === "pendiente" ? styles.badgeWait : styles.badgeOff,
                  ]}
                >
                  {SITTER_STATUS_LABEL[r.status]}
                </Text>
              </View>
              <Text style={styles.line}>
                {SITTER_SERVICES[r.service].emoji} {SITTER_SERVICES[r.service].label} · {formatDateRange(r.startDate, r.endDate)}
              </Text>
              <Text style={styles.line}>
                🐈 {r.catsCount} {r.catsCount === 1 ? "michi" : "michis"}
                {r.zone ? ` · 📍 ${r.zone}` : ""}
              </Text>
              {r.status === "aceptada" ? (
                <>
                  <Text style={styles.ok}>🎉 ¡Aceptó! Escribile para coordinar los detalles y el pago:</Text>
                  {contact ? <ContactLinks contact={contact} /> : null}
                </>
              ) : null}
              {r.status === "rechazada" ? (
                <Pressable onPress={() => router.push("/catsitters")}>
                  <Text style={styles.link}>Esta vez no puede. Buscar otro catsitter ›</Text>
                </Pressable>
              ) : null}
              {canReview ? (
                <ReviewBox
                  req={r}
                  onDone={() =>
                    setData({ ...data!, requests: data!.requests.map((x) => (x.id === r.id ? { ...x, reviewed: true } : x)) })
                  }
                />
              ) : null}
              {r.reviewed ? <Text style={styles.reviewed}>⭐ Ya dejaste tu reseña. ¡Gracias!</Text> : null}
              {r.status === "pendiente" || (r.status === "aceptada" && r.startDate > today) ? (
                <Pressable onPress={() => cancel(r)} style={{ alignSelf: "flex-start" }}>
                  <Text style={styles.cancel}>Cancelar consulta</Text>
                </Pressable>
              ) : null}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text },
  center: { color: colorsTheme.text, textAlign: "center" },
  empty: { alignItems: "center", gap: 10, padding: 24 },
  emptyEmoji: { fontSize: 44 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 6 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { fontWeight: "800", fontSize: 16, color: colorsTheme.text },
  line: { color: colorsTheme.text },
  badge: { fontSize: 12, fontWeight: "800", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" },
  badgeOk: { backgroundColor: palette.salviaLight, color: palette.salviaDark },
  badgeWait: { backgroundColor: palette.mielLight, color: "#8A5A0B" },
  badgeOff: { backgroundColor: colorsTheme.tabBg, color: colorsTheme.muted },
  ok: { color: palette.salviaDark, fontWeight: "800", marginTop: 4 },
  cancel: { color: colorsTheme.error, fontWeight: "700", fontSize: 13, paddingVertical: 4 },
  reviewBox: { backgroundColor: palette.mielLight, borderRadius: 14, padding: 12, gap: 8, marginTop: 6 },
  reviewTitle: { fontWeight: "800", color: colorsTheme.text },
  starsRow: { flexDirection: "row", gap: 6 },
  input: {
    backgroundColor: colorsTheme.card,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    borderRadius: 12,
    padding: 10,
    minHeight: 64,
    textAlignVertical: "top",
    color: colorsTheme.inputText,
  },
  btn: { backgroundColor: palette.cacao, borderRadius: 999, paddingVertical: 10, alignItems: "center" },
  btnText: { color: palette.crema, fontWeight: "800" },
  reviewed: { color: "#8A5A0B", fontWeight: "700", fontSize: 13 },
  error: { color: colorsTheme.error },
});
