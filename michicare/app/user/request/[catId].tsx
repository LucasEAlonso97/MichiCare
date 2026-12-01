import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorView, Loading } from "../../../src/components/Loading";
import { PawRain } from "../../../src/components/PawRain";
import { formStyles } from "../../../src/components/FormField";
import { fonts, colorsTheme } from "../../../src/themes/colors";
import { Housing, RequestType } from "../../../src/types/cat";
import { useAuth } from "../../../src/lib/auth";
import { createRequest, getCat, getShelter } from "../../../src/lib/api";
import { buildCommitments } from "../../../src/lib/commitments";
import { useLoad } from "../../../src/lib/useLoad";

export default function NewRequest() {
  const { catId, type: typeParam } = useLocalSearchParams<{ catId: string; type?: string }>();
  const { profile } = useAuth();
  const { data, loading, error, reload } = useLoad(async () => {
    const cat = await getCat(catId);
    const shelter = cat ? await getShelter(cat.shelterId) : null;
    return { cat, shelter };
  }, [catId]);
  const cat = data?.cat ?? null;

  const [type, setType] = useState<RequestType>(typeParam === "transito" ? "transito" : "adopcion");
  const [housing, setHousing] = useState<Housing>("departamento");
  const [hasOtherPets, setHasOtherPets] = useState(false);
  const [message, setMessage] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [sent, setSent] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  if (!cat) return <ErrorView message="Gatito no encontrado" />;

  const canChooseType = cat.lookingFor === "ambos";

  const commitments = buildCommitments(cat, type, data?.shelter?.commitments);
  // Preguntas propias del refugio para este tipo de solicitud
  const questions = (data?.shelter?.questions ?? []).filter((q) => q.for === "ambos" || q.for === type);
  const setAnswer = (id: string, v: string) => setAnswers((prev) => ({ ...prev, [id]: v }));
  const allAccepted = commitments.every((_, i) => accepted.has(i));
  const toggleCommitment = (i: number) =>
    setAccepted((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const submit = async () => {
    const missing = questions.find((q) => q.required && !(answers[q.id] ?? "").trim());
    if (missing) return setFormError(`Falta responder: “${missing.text}”`);
    if (!allAccepted) return setFormError("Para postularte tenés que aceptar todos los compromisos 🧡");
    if (message.trim().length < 10)
      return setFormError("Contale un poco al refugio por qué querés hacerlo (mínimo 10 caracteres)");
    setFormError("");
    setBusy(true);
    try {
      await createRequest(profile!.id, {
        catId: cat.id,
        type,
        housing,
        hasOtherPets,
        message,
        commitments,
        answers: questions
          .map((q) => ({ question: q.text, answer: (answers[q.id] ?? "").trim() }))
          .filter((a) => a.answer),
      });
      setSent(true);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", padding: 24, gap: 14 }]}>
        <PawRain />
        <Text style={styles.title}>¡Solicitud enviada! 🐾</Text>
        <Text style={styles.text}>
          {cat.shelter?.displayName ?? "El refugio"} va a revisar tu solicitud. Cuando la acepte, vas a ver sus
          datos de contacto en “Mis solicitudes”.
        </Text>
        <Pressable style={formStyles.primaryBtn} onPress={() => router.replace("/user/requests")}>
          <Text style={formStyles.primaryBtnText}>Ver mis solicitudes</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/user")}>
          <Text style={formStyles.link}>Volver al listado</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}>
          <Text style={formStyles.link as object}>‹ Volver</Text>
        </Pressable>
        <Text style={styles.title}>Solicitud para {cat.name}</Text>
        <Text style={styles.muted}>
          La recibe {cat.shelter?.displayName ?? "el refugio"}. Va a ver tu nombre, zona y teléfono.
        </Text>

        <Text style={styles.label}>¿Qué querés hacer?</Text>
        <Segmented
          value={type}
          options={
            canChooseType
              ? [
                  ["adopcion", "Adoptar"],
                  ["transito", "Dar tránsito"],
                ]
              : [[type, type === "adopcion" ? "Adoptar" : "Dar tránsito"]]
          }
          onChange={(t) => {
            setType(t);
            setAccepted(new Set());
          }}
        />

        <Text style={styles.label}>¿Dónde vivís?</Text>
        <Segmented
          value={housing}
          options={[
            ["departamento", "Departamento"],
            ["casa", "Casa"],
          ]}
          onChange={setHousing}
        />

        <View style={styles.toggleRow}>
          <Text style={styles.text}>Tengo otros animales</Text>
          <Switch
            value={hasOtherPets}
            onValueChange={setHasOtherPets}
            trackColor={{ true: colorsTheme.primary, false: colorsTheme.border }}
          />
        </View>

        <Text style={styles.label}>Mensaje para el refugio</Text>
        <TextInput
          style={styles.input}
          value={message}
          onChangeText={setMessage}
          multiline
          placeholder="Contá sobre vos, tu casa y por qué querés adoptar o transitar"
          placeholderTextColor={colorsTheme.placeholder}
        />

        {questions.length ? (
          <View style={styles.questions}>
            <Text style={styles.qTitle}>Preguntas de {data?.shelter?.displayName ?? "el refugio"} 📋</Text>
            {questions.map((q) => (
              <View key={q.id} style={{ gap: 6 }}>
                <Text style={styles.qText}>
                  {q.text}
                  {q.required ? <Text style={{ color: colorsTheme.error }}> *</Text> : null}
                </Text>
                {q.kind === "si_no" ? (
                  <View style={styles.yesNo}>
                    {["Sí", "No"].map((v) => (
                      <Pressable
                        key={v}
                        onPress={() => setAnswer(q.id, v)}
                        style={[styles.yesNoBtn, answers[q.id] === v && styles.yesNoOn]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: answers[q.id] === v }}
                        accessibilityLabel={`${q.text}: ${v}`}
                      >
                        <Text style={[styles.yesNoText, answers[q.id] === v && { color: "#fff" }]}>{v}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <TextInput
                    style={[styles.input, { minHeight: 60 }]}
                    value={answers[q.id] ?? ""}
                    onChangeText={(v) => setAnswer(q.id, v)}
                    multiline
                    maxLength={1000}
                    accessibilityLabel={q.text}
                    placeholder="Tu respuesta"
                    placeholderTextColor={colorsTheme.placeholder}
                  />
                )}
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.label}>Mi compromiso con {cat.name} 🤝</Text>
        <View style={styles.commitBox}>
          <Text style={styles.commitIntro}>
            {data?.shelter?.displayName ?? "El refugio"} te pide que leas y aceptes cada punto:
          </Text>
          {commitments.map((c, i) => {
            const on = accepted.has(i);
            return (
              <Pressable
                key={c}
                onPress={() => toggleCommitment(i)}
                style={styles.commitRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.checkbox, on && styles.checkboxOn]}>
                  {on ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
                <Text style={styles.commitText}>{c}</Text>
              </Pressable>
            );
          })}
          <Text style={[styles.commitCount, allAccepted && { color: colorsTheme.success }]}>
            {allAccepted ? "✓ Aceptaste todos los compromisos" : `${accepted.size} de ${commitments.length} aceptados`}
          </Text>
        </View>

        {formError ? <Text style={formStyles.error}>{formError}</Text> : null}

        <Pressable
          style={[formStyles.primaryBtn, busy && formStyles.primaryBtnDisabled]}
          onPress={submit}
          disabled={busy}
        >
          <Text style={formStyles.primaryBtnText}>{busy ? "Enviando..." : "Enviar solicitud"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[styles.segment, value === k && styles.segmentActive]}>
          <Text style={[styles.segmentText, value === k && styles.segmentTextActive]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  questions: { backgroundColor: colorsTheme.card, borderRadius: 16, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 14 },
  qTitle: { fontSize: 15, fontWeight: "800", color: colorsTheme.text },
  qText: { color: colorsTheme.text, fontWeight: "700", lineHeight: 20 },
  yesNo: { flexDirection: "row", gap: 10 },
  yesNoBtn: { flex: 1, borderWidth: 1, borderColor: colorsTheme.border, borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  yesNoOn: { backgroundColor: colorsTheme.primary, borderColor: colorsTheme.primary },
  yesNoText: { fontWeight: "800", color: colorsTheme.text },
  container: { flex: 1, backgroundColor: colorsTheme.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { fontSize: 22, fontFamily: fonts.title, color: colorsTheme.text },
  text: { color: colorsTheme.text, lineHeight: 20 },
  muted: { color: colorsTheme.muted, fontSize: 13 },
  label: { fontSize: 12, fontWeight: "700", color: colorsTheme.tabText, marginTop: 8 },
  segmented: { flexDirection: "row", backgroundColor: colorsTheme.tabBg, borderRadius: 12, padding: 4 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: "center" },
  segmentActive: { backgroundColor: colorsTheme.primary },
  segmentText: { fontWeight: "700", color: colorsTheme.tabText, fontSize: 13 },
  segmentTextActive: { color: "#fff" },
  commitBox: { backgroundColor: colorsTheme.card, borderRadius: 16, borderWidth: 1, borderColor: colorsTheme.border, padding: 14, gap: 10 },
  commitIntro: { color: colorsTheme.muted, fontSize: 13 },
  commitRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colorsTheme.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: colorsTheme.primary },
  checkmark: { color: "#fff", fontWeight: "900", fontSize: 14 },
  commitText: { flex: 1, color: colorsTheme.text, lineHeight: 20 },
  commitCount: { fontSize: 12, fontWeight: "800", color: colorsTheme.muted, textAlign: "right" },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colorsTheme.border,
    backgroundColor: colorsTheme.card,
    borderRadius: 12,
    padding: 12,
    minHeight: 110,
    textAlignVertical: "top",
    color: colorsTheme.inputText,
  },
});
