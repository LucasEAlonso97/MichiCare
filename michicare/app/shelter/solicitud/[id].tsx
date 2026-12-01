// Detalle de una solicitud para el equipo del refugio: respuestas, etapa y notas internas.
// La persona que se postuló no ve ni la etapa ni las notas.
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../../src/components/Loading";
import { RequestStatusBadge } from "../../../src/components/Badges";
import { ContactLinks } from "../../../src/components/ContactLinks";
import { Icon } from "../../../src/components/Icon";
import { colorsTheme, fonts, palette } from "../../../src/themes/colors";
import { REQUEST_STAGE, REQUEST_TYPE_LABEL, RequestStage } from "../../../src/types/cat";
import { useAuth } from "../../../src/lib/auth";
import {
  addRequestNote,
  deleteRequestNote,
  getShelterRequest,
  listContacts,
  listRequestNotes,
  listRequestProgress,
  setRequestStage,
} from "../../../src/lib/api";
import { useLoad } from "../../../src/lib/useLoad";

const STAGES = Object.keys(REQUEST_STAGE) as RequestStage[];

function when(ts: number) {
  const d = new Date(ts);
  return `${d.toLocaleDateString("es-AR", { day: "numeric", month: "short" })} ${d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function RequestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const { data, error, loading, reload, setData } = useLoad(async () => {
    const request = await getShelterRequest(id);
    if (!request) return null;
    const [progress, notes, contacts] = await Promise.all([
      listRequestProgress([id]),
      listRequestNotes(id),
      listContacts([request.userId]),
    ]);
    return { request, stage: progress[id]?.stage ?? "nueva", notes, contact: contacts[request.userId] };
  }, [id]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;
  if (!data) return <ErrorView message="No encontramos esta solicitud" />;

  const r = data.request;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/shelter/requests"));

  const changeStage = async (stage: RequestStage) => {
    const prev = data.stage;
    setData({ ...data, stage }); // optimista
    setErr("");
    try {
      await setRequestStage(r.id, profile!.id, stage);
    } catch (e) {
      setData({ ...data, stage: prev });
      setErr((e as Error).message);
    }
  };

  const saveNote = async () => {
    if (!note.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await addRequestNote(r.id, profile!.id, note);
      setNote("");
      setData({ ...data, notes: await listRequestNotes(r.id) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removeNote = async (noteId: string) => {
    try {
      await deleteRequestNote(noteId);
      setData({ ...data, notes: data.notes.filter((n) => n.id !== noteId) });
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={back}>
          <Text style={styles.link}>‹ Solicitudes</Text>
        </Pressable>

        <Pressable style={styles.catRow} onPress={() => router.push(`/shelter/cat/${r.catId}`)}>
          {r.cat?.photos[0] ? <Image source={{ uri: r.cat.photos[0] }} style={styles.thumb} /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {REQUEST_TYPE_LABEL[r.type]} de {r.cat?.name ?? "—"}
            </Text>
            <Text style={styles.muted}>Llegó el {new Date(r.createdAt).toLocaleDateString("es-AR")}</Text>
          </View>
          <RequestStatusBadge status={r.status} />
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.applicant}>
            👤 {r.applicant?.displayName || "Sin nombre"}
            {r.applicant?.city ? ` · ${r.applicant.city}` : ""}
          </Text>
          <Text style={styles.muted}>
            Vive en {r.housing === "casa" ? "casa" : "departamento"} · {r.hasOtherPets ? "tiene otros animales" : "no tiene otros animales"}
          </Text>
          {r.message ? <Text style={styles.message}>“{r.message}”</Text> : null}
          {data.contact ? <ContactLinks contact={data.contact} /> : null}
        </View>

        {/* Etapa: solo mientras está pendiente */}
        {r.status === "pendiente" ? (
          <View style={styles.card}>
            <Text style={styles.section}>¿En qué etapa está?</Text>
            <Text style={styles.muted}>Lo ve solo tu equipo, para saber quién está en qué.</Text>
            <View style={styles.stages}>
              {STAGES.map((s, i) => {
                const on = data.stage === s;
                const done = STAGES.indexOf(data.stage) > i;
                return (
                  <Pressable
                    key={s}
                    onPress={() => changeStage(s)}
                    style={[styles.stage, done && styles.stageDone, on && styles.stageOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`Etapa: ${REQUEST_STAGE[s].label}`}
                  >
                    <Text style={styles.stageEmoji}>{REQUEST_STAGE[s].emoji}</Text>
                    <Text style={[styles.stageText, on && { color: "#fff" }]} numberOfLines={2}>
                      {REQUEST_STAGE[s].label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>Cuando decidan, aceptala o rechazala desde la lista de solicitudes.</Text>
          </View>
        ) : null}

        {/* Respuestas al formulario */}
        <View style={styles.card}>
          <Text style={styles.section}>Respuestas al formulario 📋</Text>
          {r.answers.length ? (
            r.answers.map((a, i) => (
              <View key={i} style={styles.answer}>
                <Text style={styles.question}>{a.question}</Text>
                <Text style={styles.answerText}>{a.answer}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.muted}>
              {profile?.isShelterOwner ? "Esta solicitud no tiene respuestas. " : "Esta solicitud no tiene respuestas."}
              {profile?.isShelterOwner ? (
                <Text style={styles.linkInline} onPress={() => router.push("/shelter/formulario")}>
                  Armá tu formulario ›
                </Text>
              ) : null}
            </Text>
          )}
          {r.commitments.length ? (
            <Text style={styles.commit}>
              🤝 {r.commitments.length === 1 ? "Aceptó el compromiso" : `Aceptó los ${r.commitments.length} compromisos`} de{" "}
              {r.type === "adopcion" ? "adopción" : "tránsito"}
            </Text>
          ) : null}
        </View>

        {/* Notas internas */}
        <View style={styles.card}>
          <Text style={styles.section}>Notas del equipo 📝</Text>
          <Text style={styles.muted}>Solo las ve tu equipo. La persona que se postuló no.</Text>
          {data.notes.map((n) => (
            <View key={n.id} style={styles.note}>
              <View style={styles.noteTop}>
                <Text style={styles.noteAuthor}>{n.authorName}</Text>
                <Text style={styles.noteWhen}>{when(n.createdAt)}</Text>
                {n.authorId === profile?.id ? (
                  <Pressable onPress={() => removeNote(n.id)} hitSlop={8} accessibilityLabel="Borrar nota">
                    <Icon name="trash-outline" size={15} color={colorsTheme.muted} />
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.noteBody}>{n.body}</Text>
            </View>
          ))}
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={2000}
            placeholder="Ej: hablé por teléfono, muy buena onda. Coordinamos visita el sábado."
            placeholderTextColor={colorsTheme.placeholder}
            accessibilityLabel="Nueva nota"
          />
          <Pressable style={[styles.noteBtn, (!note.trim() || busy) && { opacity: 0.5 }]} disabled={!note.trim() || busy} onPress={saveNote}>
            <Text style={styles.noteBtnText}>{busy ? "Guardando…" : "Agregar nota"}</Text>
          </Pressable>
        </View>
        {err ? <Text style={styles.error}>{err}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  linkInline: { color: colorsTheme.primary, fontWeight: "800" },
  catRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbEmpty: { backgroundColor: colorsTheme.primaryLight },
  title: { fontSize: 20, fontFamily: fonts.title, color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 8 },
  applicant: { fontWeight: "800", color: colorsTheme.text, fontSize: 16 },
  message: { color: colorsTheme.text, fontStyle: "italic", lineHeight: 20 },
  section: { fontSize: 16, fontFamily: fonts.title, color: colorsTheme.text },
  stages: { flexDirection: "row", gap: 6, marginTop: 4 },
  stage: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colorsTheme.border,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  stageDone: { backgroundColor: palette.salviaLight, borderColor: palette.salviaLight },
  stageOn: { backgroundColor: palette.cacao, borderColor: palette.cacao },
  stageEmoji: { fontSize: 18 },
  stageText: { fontSize: 11, fontWeight: "800", color: colorsTheme.text, textAlign: "center" },
  hint: { fontSize: 11, color: colorsTheme.muted },
  answer: { borderTopWidth: 1, borderTopColor: colorsTheme.border, paddingTop: 8, gap: 2 },
  question: { color: colorsTheme.muted, fontWeight: "700", fontSize: 13 },
  answerText: { color: colorsTheme.text, lineHeight: 20 },
  commit: { color: colorsTheme.success, fontWeight: "800", fontSize: 13, marginTop: 4 },
  note: { backgroundColor: palette.mielLight, borderRadius: 12, padding: 10, gap: 4 },
  noteTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  noteAuthor: { fontWeight: "800", color: colorsTheme.text, fontSize: 13 },
  noteWhen: { flex: 1, color: colorsTheme.muted, fontSize: 11 },
  noteBody: { color: colorsTheme.text, lineHeight: 19 },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.bg,
    borderRadius: 12,
    padding: 10,
    minHeight: 64,
    color: colorsTheme.inputText,
    textAlignVertical: "top",
  },
  noteBtn: { backgroundColor: palette.cacao, borderRadius: 999, paddingVertical: 10, alignItems: "center" },
  noteBtnText: { color: palette.crema, fontWeight: "800" },
  error: { color: colorsTheme.error, textAlign: "center" },
});
