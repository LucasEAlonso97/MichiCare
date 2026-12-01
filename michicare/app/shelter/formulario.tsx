// Formulario propio del refugio: las preguntas que responde quien se postula.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../src/components/Loading";
import { Icon } from "../../src/components/Icon";
import { CheckRow, ChoiceChip, Options } from "../../src/components/Choice";
import { formStyles } from "../../src/components/FormField";
import { colorsTheme, fonts, palette } from "../../src/themes/colors";
import { AdoptionQuestion, MAX_QUESTIONS, QuestionKind, SUGGESTED_QUESTIONS } from "../../src/types/cat";
import { useAuth } from "../../src/lib/auth";
import { getShelter, saveMyQuestions } from "../../src/lib/api";
import { useLoad } from "../../src/lib/useLoad";

const newId = () => `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const FOR_LABEL: [AdoptionQuestion["for"], string][] = [
  ["ambos", "Adopción y tránsito"],
  ["adopcion", "Solo adopción"],
  ["transito", "Solo tránsito"],
];

export default function ShelterForm() {
  const { profile } = useAuth();
  const isOwner = !!profile?.isShelterOwner;
  const { data, error, loading, reload } = useLoad(() => getShelter(profile!.id), [profile?.id]);
  const [qs, setQs] = useState<AdoptionQuestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data) setQs(data.questions);
  }, [data]);

  if (!isOwner) {
    return (
      <SafeAreaView style={[styles.container, { padding: 24, justifyContent: "center", gap: 12 }]}>
        <Text style={styles.center}>El formulario lo arma la cuenta del refugio.</Text>
        <Pressable onPress={() => router.back()} style={{ alignSelf: "center" }}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const update = (id: string, change: Partial<AdoptionQuestion>) => {
    setMsg("");
    setQs((list) => list.map((q) => (q.id === id ? { ...q, ...change } : q)));
  };
  const move = (i: number, d: -1 | 1) => {
    setMsg("");
    setQs((list) => {
      const next = [...list];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  };
  const remove = (id: string) => {
    setMsg("");
    setQs((list) => list.filter((q) => q.id !== id));
  };
  const add = (q: Omit<AdoptionQuestion, "id">) => {
    setMsg("");
    setQs((list) => (list.length >= MAX_QUESTIONS ? list : [...list, { ...q, id: newId() }]));
  };
  const suggestions = SUGGESTED_QUESTIONS.filter((s) => !qs.some((q) => q.text.trim() === s.text));

  const save = async () => {
    if (qs.some((q) => !q.text.trim())) return setErr("Hay una pregunta vacía: escribila o borrala");
    setErr("");
    setBusy(true);
    try {
      await saveMyQuestions(profile!.id, qs);
      setMsg("¡Guardado! Las próximas solicitudes ya van a tener estas preguntas ✓");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/shelter"))}>
          <Text style={styles.link}>‹ Volver</Text>
        </Pressable>
        <Text style={styles.title}>Formulario de adopción</Text>
        <Text style={styles.muted}>
          Las preguntas que responde quien se postula, además de los datos básicos (dónde vive, si tiene otros animales y
          su mensaje). Podés tener hasta {MAX_QUESTIONS}.
        </Text>

        {qs.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.center}>Todavía no armaste tu formulario. Empezá con alguna de las sugerencias de abajo.</Text>
          </View>
        ) : null}

        {qs.map((q, i) => (
          <View key={q.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.number}>{i + 1}</Text>
              <View style={styles.tools}>
                <Pressable disabled={i === 0} onPress={() => move(i, -1)} accessibilityLabel={`Subir pregunta ${i + 1}`} style={[styles.tool, i === 0 && { opacity: 0.3 }]}>
                  <Icon name="arrow-up" size={18} color={colorsTheme.text} />
                </Pressable>
                <Pressable disabled={i === qs.length - 1} onPress={() => move(i, 1)} accessibilityLabel={`Bajar pregunta ${i + 1}`} style={[styles.tool, i === qs.length - 1 && { opacity: 0.3 }]}>
                  <Icon name="arrow-down" size={18} color={colorsTheme.text} />
                </Pressable>
                <Pressable onPress={() => remove(q.id)} accessibilityLabel={`Borrar pregunta ${i + 1}`} style={styles.tool}>
                  <Icon name="trash-outline" size={18} color={colorsTheme.error} />
                </Pressable>
              </View>
            </View>
            <TextInput
              style={styles.input}
              value={q.text}
              onChangeText={(v) => update(q.id, { text: v })}
              maxLength={200}
              multiline
              placeholder="Escribí la pregunta"
              placeholderTextColor={colorsTheme.placeholder}
              accessibilityLabel={`Pregunta ${i + 1}`}
            />
            <Options<QuestionKind>
              value={q.kind}
              options={[
                ["texto", "Respuesta libre"],
                ["si_no", "Sí / No"],
              ]}
              onChange={(v) => update(q.id, { kind: v })}
            />
            <View style={styles.wrap}>
              {FOR_LABEL.map(([k, label]) => (
                <ChoiceChip key={k} label={label} active={q.for === k} onPress={() => update(q.id, { for: k })} />
              ))}
            </View>
            <CheckRow label="Obligatoria" value={q.required} onChange={(v) => update(q.id, { required: v })} />
          </View>
        ))}

        {qs.length < MAX_QUESTIONS ? (
          <Pressable
            style={styles.addBtn}
            onPress={() => add({ text: "", kind: "texto", required: false, for: "ambos" })}
          >
            <Icon name="add" size={20} color={palette.terracotaDark} />
            <Text style={styles.addText}>Agregar una pregunta</Text>
          </Pressable>
        ) : null}

        {suggestions.length && qs.length < MAX_QUESTIONS ? (
          <View style={{ gap: 8, marginTop: 6 }}>
            <Text style={styles.section}>Sugerencias</Text>
            {suggestions.map((s) => (
              <Pressable key={s.text} style={styles.suggestion} onPress={() => add(s)} accessibilityLabel={`Sumar: ${s.text}`}>
                <Icon name="add-circle-outline" size={20} color={palette.salviaDark} />
                <Text style={styles.suggestionText}>{s.text}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {err ? <Text style={formStyles.error}>{err}</Text> : null}
        {msg ? <Text style={styles.ok}>{msg}</Text> : null}
        <Pressable style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]} onPress={save} disabled={busy}>
          <Text style={formStyles.primaryBtnText}>{busy ? "Guardando…" : "Guardar formulario"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 12, paddingBottom: 48 },
  link: { color: colorsTheme.primary, fontWeight: "700" },
  title: { fontSize: 24, fontFamily: fonts.title, color: colorsTheme.text },
  muted: { color: colorsTheme.muted, fontSize: 13, lineHeight: 19 },
  center: { color: colorsTheme.text, textAlign: "center", lineHeight: 20 },
  empty: { alignItems: "center", gap: 8, padding: 16 },
  emptyEmoji: { fontSize: 40 },
  card: { backgroundColor: colorsTheme.card, borderRadius: 18, borderWidth: 1, borderColor: colorsTheme.border, padding: 12, gap: 10 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: palette.terracotaLight,
    color: palette.terracotaDark,
    textAlign: "center",
    lineHeight: 28,
    fontWeight: "900",
    overflow: "hidden",
  },
  tools: { flexDirection: "row", gap: 4 },
  tool: { padding: 6 },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.bg,
    borderRadius: 12,
    padding: 10,
    minHeight: 48,
    color: colorsTheme.inputText,
    textAlignVertical: "top",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: palette.terracota,
    borderRadius: 16,
    paddingVertical: 12,
  },
  addText: { color: palette.terracotaDark, fontWeight: "800" },
  section: { fontSize: 16, fontFamily: fonts.title, color: colorsTheme.text },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: palette.salviaLight,
    borderRadius: 14,
    padding: 12,
  },
  suggestionText: { flex: 1, color: colorsTheme.text, fontWeight: "600" },
  ok: { color: palette.salviaDark, fontWeight: "800", textAlign: "center" },
});
